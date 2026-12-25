<?php
/**
 * Request-scoped Buy Now cart for classic WooCommerce checkout.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/**
 * Keep the regular cart in WooCommerce's session. Only the in-memory cart
 * changes for this request, including during shipping and order creation.
 */
function dg_begin_buy_now_cart(): void {
	$cart    = WC()->cart;
	$session = WC()->session;
	$regular = array();
	foreach ( array( 'cart', 'cart_totals', 'applied_coupons', 'coupon_discount_totals', 'coupon_discount_tax_totals', 'removed_cart_contents' ) as $key ) {
		$regular[ $key ] = $session->get( $key );
	}

	// WooCommerce writes totals on every calculation, even in checkout AJAX.
	$restore = static function () use ( $regular, $session ): void {
		foreach ( $regular as $key => $value ) {
			$session->set( $key, $value );
		}
	};
	add_filter( 'woocommerce_persistent_cart_enabled', '__return_false' );
	add_action( 'woocommerce_cart_updated', $restore, 1 );
	add_action( 'woocommerce_cart_emptied', $restore, 11 );
	add_filter( 'dg_regular_cart_count', static fn() => count( (array) $regular['cart'] ) );

	$cart->set_cart_contents( array() );
	$cart->set_applied_coupons( array() );
	$cart->set_removed_cart_contents( array() );
}

/**
 * The checkout form carries the intent through WC AJAX and non-JS submits.
 * Never fall back to charging the regular cart for an expired intent.
 */
function dg_load_buy_now_checkout(): void {
	if ( ! dg_is_woocommerce_active() || ! WC()->session || ! WC()->cart ) {
		return;
	}

	$ajax = sanitize_key( $_GET['wc-ajax'] ?? '' );
	$form = $_POST;
	if ( 'update_order_review' === $ajax && is_string( $_POST['post_data'] ?? null ) ) {
		parse_str( wp_unslash( $_POST['post_data'] ), $form );
	}
	if ( 'wp_loaded' === current_action() ) {
		if ( ! in_array( $ajax, array( 'checkout', 'update_order_review' ), true ) && ! isset( $_POST['woocommerce-process-checkout-nonce'] ) ) {
			return;
		}
		$token = $form['dg_buy_now'] ?? '';
	} else {
		if ( $ajax || ! is_checkout() || is_wc_endpoint_url() || isset( $_POST['woocommerce-process-checkout-nonce'] ) ) {
			return;
		}
		$token = $_GET['dg_buy_now'] ?? '';
	}
	if ( '' === $token ) {
		return;
	}

	$intent = WC()->session->get( 'dg_buy_now' );
	$line   = $intent['line'] ?? array();
	$product = $line ? wc_get_product( $line['variation_id'] ?: $line['product_id'] ) : false;
	dg_begin_buy_now_cart();
	if ( ! $product || $token !== $intent['token'] || ! $product->is_purchasable() || wc_get_cart_item_data_hash( $product ) !== $line['data_hash'] ) {
		wc_add_notice( __( 'This checkout has expired. Please start Buy Now again.', 'dragon-glow' ), 'error' );
		return;
	}

	$line['data'] = $product;
	WC()->cart->set_cart_contents( array( $line['key'] => $line ) );
	add_filter( 'dg_buy_now_checkout_token', static fn() => $token );
	WC()->cart->calculate_totals();
	add_action( 'woocommerce_cart_emptied', static function (): void {
		WC()->session->set( 'dg_buy_now', null );
	}, 12 );
}
add_action( 'wp_loaded', 'dg_load_buy_now_checkout', 15 );
add_action( 'wp', 'dg_load_buy_now_checkout', 1 );

/** Mark the order for gateways that return via the receipt page. */
function dg_store_buy_now_meta_in_order_item( $item, $cart_item_key, $values ): void {
	if ( ! empty( $values['dg_is_buy_now'] ) ) {
		$item->add_meta_data( '_dg_is_buy_now', 'yes', true );
	}
}
add_action( 'woocommerce_checkout_create_order_line_item', 'dg_store_buy_now_meta_in_order_item', 10, 3 );

/**
 * Preserve unselected lines only when a gateway actually empties the cart.
 * A failed payment must leave the entire selection available for retry.
 */
function dg_preserve_regular_items_after_order_created( int $order_id ): void {
	$session = WC()->session;
	if ( apply_filters( 'dg_buy_now_checkout_token', '' ) ) {
		$session->set( 'dg_buy_now_order', $order_id );
		return;
	}
	if ( ! dg_has_active_selection() ) {
		return;
	}
	$remaining = array_diff_key( WC()->cart->get_cart(), array_flip( dg_get_session_selection_keys() ) );
	if ( ! $remaining ) {
		return;
	}
	add_action( 'woocommerce_cart_emptied', static function () use ( $remaining ): void {
		WC()->cart->set_cart_contents( $remaining );
		WC()->cart->calculate_totals();
		( new WC_Cart_Session( WC()->cart ) )->persistent_cart_update();
	}, 20 );
}
add_action( 'woocommerce_checkout_order_processed', 'dg_preserve_regular_items_after_order_created', 50 );

/**
 * The classic order-received shortcode empties the cart again, even on
 * reload. Protect the current contents, not a stale snapshot of the order.
 */
function dg_protect_cart_on_receipt(): void {
	if ( ! dg_is_woocommerce_active() || ! is_order_received_page() || ! WC()->cart || ! WC()->session ) {
		return;
	}
	$order_id = absint( get_query_var( 'order-received' ) );
	if ( $order_id && $order_id === (int) WC()->session->get( 'dg_buy_now_order' ) ) {
		WC()->session->set( 'dg_buy_now', null );
		WC()->session->set( 'dg_buy_now_order', null );
	}
	$cart = WC()->cart;
	if ( $cart->is_empty() ) {
		return;
	}
	$items   = $cart->get_cart();
	$coupons = $cart->get_applied_coupons();
	add_action( 'woocommerce_cart_emptied', static function ( $persistent = false ) use ( $cart, $items, $coupons ): void {
		if ( ! $persistent ) {
			$cart->set_cart_contents( $items );
			$cart->set_applied_coupons( $coupons );
			$cart->calculate_totals();
		}
	}, 20 );
}
// After WooCommerce checks whether the cart still matches the paid order.
add_action( 'template_redirect', 'dg_protect_cart_on_receipt', 21 );

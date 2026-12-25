<?php
/**
 * Dragon Glow — WooCommerce Checkout Handler
 *
 * Handles Buy Now for WooCommerce products.
 * Adds products to the WC cart and returns the checkout URL.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

class DG_WooCommerce_Checkout_Handler {

	/**
	 * Attempt to add a WooCommerce product to the cart and return the checkout URL.
	 *
	 * @param int         $product_id Numeric WC product ID.
	 * @param int         $quantity  Number of items.
	 * @param string      $size      Selected size/variation value (optional).
	 * @return array{success: bool, redirect?: string, message?: string}
	 */
	public function handle( int $product_id, int $quantity = 1, string $size = '' ): array {
		if ( ! dg_is_woocommerce_active() ) {
			return array(
				'success'  => false,
				'message'  => __( 'WooCommerce is not active.', 'dragon-glow' ),
			);
		}

		$product = wc_get_product( $product_id );

		if ( ! $product ) {
			return array(
				'success' => false,
				'message' => __( 'Product not found.', 'dragon-glow' ),
			);
		}

		return $this->add_to_cart_and_redirect( $product, $quantity, $size );
	}

	/**
	 * Core cart-add + redirect logic.
	 *
	 * Variable products require a size selection; simple products do not.
	 * When a size is provided for a variable product the matching variation is resolved
	 * via dg_wc_find_variation_by_size().  When no size is selected for a variable
	 * product the user is sent back to the product page.
	 *
	 * Validate the line in a temporary cart and store it separately from the regular cart.
	 *
	 * @param WC_Product $product Product object (simple or variable).
	 * @param int        $quantity
	 * @param string     $size
	 * @return array{success: bool, redirect?: string, message?: string}
	 */
	private function add_to_cart_and_redirect( WC_Product $product, int $quantity, string $size ): array {
		$product_id     = $product->get_id();
		$product_type   = $product->get_type();
		$cart_item_data = array( 'dg_is_buy_now' => true );

		// Variable products require a size selection.
		if ( 'variable' === $product_type ) {
			if ( empty( $size ) ) {
				return array(
					'success'  => false,
					'message'  => __( 'Please select a size before purchasing.', 'dragon-glow' ),
					'redirect' => get_permalink( $product_id ),
				);
			}

			$variation_id = dg_wc_find_variation_by_size( $product, $size );

			if ( ! $variation_id ) {
				return array(
					'success'  => false,
					'message'  => __( 'The selected size is not available. Please choose a different size.', 'dragon-glow' ),
					'redirect' => get_permalink( $product_id ),
				);
			}

		} else {
			$variation_id = 0;
			// Simple products have no variation to carry the size, so store it as
			// cart item data (displayed by dg_display_cart_item_size()).
			$selected_size  = $this->resolve_selected_size( $product, $size );
			if ( '' !== $selected_size ) {
				$cart_item_data['dg_selected_size'] = $selected_size;
			}

		}

		dg_begin_buy_now_cart();
		$cart  = WC()->cart;
		$added = $cart->add_to_cart( $product_id, $quantity, $variation_id, array(), $cart_item_data );
		if ( $added ) {
			$token = wp_generate_uuid4();
			$line  = $cart->get_cart()[ $added ];
			unset( $line['data'] );
			WC()->session->set( 'dg_buy_now', array( 'token' => $token, 'line' => $line ) );
			WC()->session->set_customer_session_cookie( true );
			dg_clear_session_selection();

			return array(
				'success'  => true,
				'redirect' => add_query_arg( 'dg_buy_now', $token, wc_get_checkout_url() ),
			);
		}

		return array(
			'success' => false,
			'message' => __( 'Could not add to cart. Please try again.', 'dragon-glow' ),
		);
	}

	/**
	 * Match a client-supplied size label against the product's `pa_size` options.
	 *
	 * The size comes from the browser, so it is only accepted when it matches
	 * one of the sizes the product actually offers (case-insensitive).
	 *
	 * @param WC_Product $product Product object.
	 * @param string     $size    Size label sent by the client.
	 * @return string Canonical size label, or '' when empty/unknown.
	 */
	private function resolve_selected_size( WC_Product $product, string $size ): string {
		if ( '' === $size ) {
			return '';
		}

		$options = array_filter( array_map( 'trim', preg_split( '/[|,]/', $product->get_attribute( 'pa_size' ) ) ) );

		foreach ( $options as $option ) {
			if ( 0 === strcasecmp( $option, $size ) ) {
				return $option;
			}
		}

		return '';
	}

}

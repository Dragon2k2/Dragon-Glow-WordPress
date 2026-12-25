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
	 * Buy Now behavior: marks the new item as "Buy Now" so checkout filters can hide other items.
	 *
	 * @param WC_Product $product Product object (simple or variable).
	 * @param int        $quantity
	 * @param string     $size
	 * @return array{success: bool, redirect?: string, message?: string}
	 */
	private function add_to_cart_and_redirect( WC_Product $product, int $quantity, string $size ): array {
		$product_id   = $product->get_id();
		$product_type = $product->get_type();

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

			// Mark as Buy Now item — checkout will filter to show ONLY this item.
			$added = WC()->cart->add_to_cart(
				$product_id,
				$quantity,
				$variation_id,
				array(),
				array( 'dg_is_buy_now' => true )
			);
		} else {
			// Mark as Buy Now item — checkout will filter to show ONLY this item.
			// Simple products have no variation to carry the size, so store it as
			// cart item data (displayed by dg_display_cart_item_size()).
			$cart_item_data = array( 'dg_is_buy_now' => true );
			$selected_size  = $this->resolve_selected_size( $product, $size );
			if ( '' !== $selected_size ) {
				$cart_item_data['dg_selected_size'] = $selected_size;
			}

			$added = WC()->cart->add_to_cart( $product_id, $quantity, 0, array(), $cart_item_data );
		}

		if ( $added ) {
			// A new Buy Now replaces the previous checkout intent, not the cart.
			// Keep other lines intact, but do not let their old flags select them.
			foreach ( WC()->cart->get_cart() as $key => $item ) {
				if ( $key !== $added && ! empty( $item['dg_is_buy_now'] ) ) {
					unset( WC()->cart->cart_contents[ $key ]['dg_is_buy_now'] );
				}
			}

			// A merged line retains its original key but may have lost its Buy Now
			// flag on a previous cart visit. Reapply it before recalculating totals.
			WC()->cart->cart_contents[ $added ]['dg_is_buy_now'] = true;
			dg_clear_session_selection();
			if ( (int) WC()->cart->cart_contents[ $added ]['quantity'] !== $quantity ) {
				WC()->cart->set_quantity( $added, $quantity );
			} else {
				WC()->cart->set_session();
			}

			return array(
				'success'  => true,
				'redirect' => wc_get_checkout_url(),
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

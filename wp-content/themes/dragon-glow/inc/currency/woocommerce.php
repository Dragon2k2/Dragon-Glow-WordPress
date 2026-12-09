<?php
/**
 * Dragon Glow — WooCommerce currency integration; stored prices remain untouched.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/** Product getters receive raw base amounts on every read, preventing compounding. */
function dg_currency_product_price( $price, $product ) {
	if ( '' === $price || ! is_numeric( $price ) || 1.0 === dg_currency_context()['rate'] ) {
		return $price;
	}
	// Establish the payable unit price before quantities, discounts and taxes are calculated.
	return (string) round( dg_currency_convert( (float) $price ), wc_get_price_decimals(), PHP_ROUND_HALF_UP );
}
foreach ( array( 'price', 'regular_price', 'sale_price' ) as $dg_currency_property ) {
	add_filter( 'woocommerce_product_get_' . $dg_currency_property, 'dg_currency_product_price', 90, 2 );
	add_filter( 'woocommerce_product_variation_get_' . $dg_currency_property, 'dg_currency_product_price', 90, 2 );
	add_filter( 'woocommerce_variation_prices_' . $dg_currency_property, 'dg_currency_product_price', 90, 2 );
}
unset( $dg_currency_property );

/** Variable-product price caches must never leak across currencies or rate updates. */
function dg_currency_variation_hash( array $hash ): array {
	$hash['dg_currency'] = dg_currency_context();
	$hash['dg_currency_precision'] = wc_get_price_decimals();
	$hash['dg_currency_unit_rounding'] = 1;
	return $hash;
}
add_filter( 'woocommerce_get_variation_prices_hash', 'dg_currency_variation_hash', 20 );

/** Fixed-value coupons convert; percentages are dimensionless. */
function dg_currency_coupon_amount( $amount, $coupon ) {
	return 'percent' === $coupon->get_discount_type() ? $amount : dg_currency_convert( (float) $amount );
}
add_filter( 'woocommerce_coupon_get_amount', 'dg_currency_coupon_amount', 20, 2 );
add_filter( 'woocommerce_coupon_get_minimum_amount', 'dg_currency_product_price', 20, 2 );
add_filter( 'woocommerce_coupon_get_maximum_amount', 'dg_currency_product_price', 20, 2 );

/** Calculate shipping in base currency, then convert final costs and shipping taxes.
 * Shipping methods using percentages receive base-valued package contents below.
 */
function dg_currency_shipping_rates( array $rates ): array {
	foreach ( $rates as $rate ) {
		$rate->set_cost( dg_currency_convert( (float) $rate->get_cost() ) );
		$taxes = $rate->get_taxes();
		foreach ( $taxes as $key => $tax ) {
			$taxes[ $key ] = dg_currency_convert( (float) $tax );
		}
		$rate->set_taxes( $taxes );
	}
	return $rates;
}
add_filter( 'woocommerce_package_rates', 'dg_currency_shipping_rates', 90 );

/** Isolate cached shipping quotes after language/rate changes. */
function dg_currency_shipping_packages( array $packages ): array {
	foreach ( $packages as &$package ) {
		$package['dg_currency'] = dg_currency_context();
		// Flat-rate percentage formulas operate on the same base as configured costs.
		if ( isset( $package['contents_cost'] ) ) {
			$package['contents_cost'] = dg_currency_to_base( (float) $package['contents_cost'] );
		}
		foreach ( $package['contents'] ?? array() as $key => $item ) {
			foreach ( array( 'line_total', 'line_subtotal', 'line_tax', 'line_subtotal_tax' ) as $field ) {
				if ( isset( $item[ $field ] ) ) {
					$package['contents'][ $key ][ $field ] = dg_currency_to_base( (float) $item[ $field ] );
				}
			}
		}
	}
	unset( $package );
	return $packages;
}
add_filter( 'woocommerce_cart_shipping_packages', 'dg_currency_shipping_packages', 20 );

/** Convert shipping minimums while keeping percentage-based cost formulas correct. */
function dg_currency_shipping_option( $value, string $key, $method ) {
	return 'min_amount' === $key && is_numeric( $value ) ? (string) dg_currency_convert( (float) $value ) : $value;
}
add_filter( 'woocommerce_shipping_free_shipping_instance_option', 'dg_currency_shipping_option', 20, 3 );
add_filter( 'woocommerce_shipping_free_shipping_option', 'dg_currency_shipping_option', 20, 3 );

/** Core catalog lookup tables also store base amounts (WC_Query price filter). */
function dg_currency_price_query( array $clauses ): array {
	if ( 1.0 === dg_currency_context()['rate'] || empty( $clauses['where'] ) ) {
		return $clauses;
	}
	global $wpdb;
	// Match only the numeric price-range clause emitted by WC_Query, not user SQL.
	$clauses['where'] = preg_replace_callback(
		'/AND NOT \(([0-9.eE+\-]+)<wc_product_meta_lookup\.min_price OR ([0-9.eE+\-]+)>wc_product_meta_lookup\.max_price \)/',
		static function ( array $match ) use ( $wpdb ): string {
			return $wpdb->prepare( 'AND NOT (%f<wc_product_meta_lookup.min_price OR %f>wc_product_meta_lookup.max_price )', dg_currency_to_base( (float) $match[1] ), dg_currency_to_base( (float) $match[2] ) );
		},
		$clauses['where']
	);
	return $clauses;
}
add_filter( 'posts_clauses', 'dg_currency_price_query', 30 );

/** Recalculate session totals whenever either the currency or reference rate changes. */
function dg_currency_cart_loaded( $cart ): void {
	if ( ! WC()->session ) {
		return;
	}
	$context = dg_currency_context();
	$signature = $context['currency'] . ':' . $context['rate'] . ':' . wc_get_price_decimals() . ':unit-rounding-1';
	if ( WC()->session->get( 'dg_currency_signature' ) !== $signature ) {
		WC()->session->set( 'dg_currency_signature', $signature );
		WC()->session->set( 'cart_totals', null );
		$cart->calculate_totals();
	}
}
add_action( 'woocommerce_cart_loaded_from_session', 'dg_currency_cart_loaded', 30 );

/** Associate the conversion evidence with the order before it is first persisted. */
function dg_currency_create_order( $order, $data ): void {
	$context = dg_currency_context();
	$order->set_currency( $context['currency'] );
	$order->update_meta_data( '_dg_currency_base', $context['base'] );
	$order->update_meta_data( '_dg_currency_rate', $context['rate'] );
	$order->update_meta_data( '_dg_currency_rate_date', $context['date'] );
	$order->update_meta_data( '_dg_currency_provider', 'ECB' );
}
add_action( 'woocommerce_checkout_create_order', 'dg_currency_create_order', 20, 2 );


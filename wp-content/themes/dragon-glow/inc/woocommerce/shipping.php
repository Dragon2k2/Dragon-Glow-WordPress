<?php
/**
 * Dragon Glow — Standard shipping for qualifying orders.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/** Include order-wide eligibility in each package's WooCommerce session cache key. */
function dg_shipping_discount_packages( array $packages ): array {
	if ( ! isset( WC()->cart ) || 'USD' !== dg_currency_base() ) {
		return $packages;
	}

	// Checkout isolation and coupons have already adjusted the pre-tax merchandise total.
	$minimum = round( dg_currency_convert( 75.0 ), wc_get_price_decimals() );
	if ( (float) WC()->cart->get_cart_contents_total() >= $minimum ) {
		foreach ( $packages as $key => $package ) {
			$packages[ $key ]['dg_free_standard_shipping'] = true;
		}
	}
	return $packages;
}
add_filter( 'woocommerce_cart_shipping_packages', 'dg_shipping_discount_packages', 30 );

/** Prefer the zone's free method; otherwise waive only the standard flat rate. */
function dg_free_standard_shipping_rates( array $rates, array $package ): array {
	if ( empty( $package['dg_free_standard_shipping'] ) ) {
		return $rates;
	}

	foreach ( $rates as $key => $rate ) {
		if ( 'free_shipping' === $rate->get_method_id() && 0.0 === (float) $rate->get_cost() ) {
			return array( $key => $rate ) + $rates;
		}
	}

	// Never create delivery coverage or waive pickup, express or third-party quotes.
	foreach ( $rates as $key => $rate ) {
		if ( 'flat_rate' !== $rate->get_method_id() ) {
			continue;
		}
		// Stores with custom titles can identify standard delivery by instance ID instead.
		$labels = array( 'flat rate', 'standard', 'standard shipping', 'standard delivery', 'versandpauschale', 'standardversand' );
		$standard = in_array( strtolower( trim( $rate->get_label() ) ), $labels, true );
		if ( ! apply_filters( 'dg_is_standard_flat_rate', $standard, $rate, $package ) ) {
			continue;
		}
		$rate->set_cost( 0 );
		$rate->set_taxes( array() );
		return array( $key => $rate ) + $rates;
	}
	return $rates;
}
add_filter( 'woocommerce_package_rates', 'dg_free_standard_shipping_rates', 100, 2 );

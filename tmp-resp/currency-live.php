<?php
/** Disposable Playground endpoint: never deploy this file. */
require '/wordpress/wp-load.php';
set_transient( 'dg_currency_ecb_rates', array( 'date' => gmdate( 'Y-m-d' ), 'rates' => array( 'EUR' => 1.0, 'USD' => 1.25 ) ), 86400 );
header( 'Content-Type: application/json' );
if ( isset( $_GET['tax_verify'] ) ) {
	require __DIR__ . '/checkout-tax-live.php';
	exit;
}
try {
	if ( ! WC()->cart ) { wc_load_cart(); }
	WC()->cart->empty_cart();
	WC()->customer->set_billing_country( 'US' );
	WC()->customer->set_shipping_country( 'US' );
	WC()->customer->set_shipping_state( 'CA' );
	WC()->customer->set_shipping_postcode( '90210' );
	$id = (int) get_option( 'dg_currency_verify_product' );
	$p = wc_get_product( $id );
	WC()->cart->add_to_cart( $id, 2 );
	WC()->cart->apply_coupon( 'currency-fixed' );
	WC()->cart->calculate_totals();
	$first = WC()->cart->get_total( 'edit' );
	WC()->cart->calculate_totals();
	$second = WC()->cart->get_total( 'edit' );
	$context = dg_currency_context();
	$order = new WC_Order();
	dg_currency_create_order( $order, array() );
	$flat = new WC_Shipping_Flat_Rate( 77 );
	$flat->instance_settings['cost'] = '10 + [fee percent="5"]';
	$flat->tax_status = 'none';
	$packages = WC()->cart->get_shipping_packages();
	$package = reset( $packages );
	$flat->calculate_shipping( $package );
	$rates = dg_currency_shipping_rates( $flat->rates );
	$variable_id = (int) get_option( 'dg_currency_verify_variable' );
	if ( ! $variable_id ) {
		$variable = new WC_Product_Variable();
		$variable->set_name( 'Variable currency verification' );
		$variable->set_status( 'publish' );
		$variable_id = $variable->save();
		foreach ( array( 50, 100 ) as $base_price ) {
			$variation = new WC_Product_Variation();
			$variation->set_parent_id( $variable_id );
			$variation->set_regular_price( $base_price );
			$variation->save();
		}
		WC_Product_Variable::sync( $variable_id );
		update_option( 'dg_currency_verify_variable', $variable_id );
	}
	$variable = wc_get_product( $variable_id );
	$historic = new WC_Order();
	$historic->set_currency( 'USD' );
	$historic->set_total( 100 );
	$historic->save();
	$historic_summary = dg_build_payment_summary( $historic );
	$historic->delete( true );
	echo wp_json_encode( array(
		'context' => $context,
		'currency' => get_woocommerce_currency(),
		'variablePrices' => $variable->get_variation_prices()['price'],
		'historicUSD' => $historic_summary['total'],
		'raw' => $p->get_price( 'edit' ),
		'price' => $p->get_price(),
		'html' => $p->get_price_html(),
		'first' => $first,
		'second' => $second,
		'discount' => WC()->cart->get_discount_total(),
		'orderCurrency' => $order->get_currency(),
		'orderRate' => $order->get_meta( '_dg_currency_rate' ),
		'flatRate' => array_map( fn( $rate ) => $rate->get_cost(), $rates ),
	) );
} catch ( Throwable $error ) {
	http_response_code( 500 );
	echo wp_json_encode( array( 'error' => $error->getMessage(), 'trace' => $error->getTraceAsString() ) );
}

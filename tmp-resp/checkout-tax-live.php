<?php
/** Local Playground tax fixture. Never deploy to the storefront. */
defined( 'WOOCOMMERCE_CHECKOUT' ) || define( 'WOOCOMMERCE_CHECKOUT', true );
update_option( 'woocommerce_calc_taxes', isset( $_GET['disabled'] ) ? 'no' : 'yes' );
update_option( 'woocommerce_tax_based_on', 'shipping' );
update_option( 'woocommerce_prices_include_tax', isset( $_GET['inclusive'] ) ? 'yes' : 'no' );
update_option( 'woocommerce_tax_display_cart', isset( $_GET['inclusive'] ) ? 'incl' : 'excl' );
update_option( 'woocommerce_tax_total_display', isset( $_GET['itemized'] ) ? 'itemized' : 'single' );
WC_Cache_Helper::invalidate_cache_group( 'taxes' );
$rate_id = WC_Tax::_insert_tax_rate( array( 'tax_rate_country' => 'US', 'tax_rate_state' => 'CA', 'tax_rate' => '10.0000', 'tax_rate_name' => 'Fixture VAT', 'tax_rate_priority' => 1, 'tax_rate_compound' => 0, 'tax_rate_shipping' => 1, 'tax_rate_order' => 0, 'tax_rate_class' => '' ) );
try {
 if ( ! WC()->cart ) { wc_load_cart(); }
 WC()->cart->empty_cart();
 WC()->customer->set_billing_country( 'US' );
 WC()->customer->set_billing_state( 'CA' );
 WC()->customer->set_shipping_country( 'US' );
 WC()->customer->set_shipping_state( 'CA' );
 WC()->customer->set_shipping_postcode( '90210' );
 WC()->customer->set_is_vat_exempt( false );
 $product = wc_get_product( get_option( 'dg_currency_verify_product' ) );
 $product->set_tax_status( 'taxable' );
 $product->set_virtual( true );
 $product->save();
 $key = WC()->cart->add_to_cart( $product->get_id(), 1 );
 if ( isset( $_GET['mode'] ) ) {
  $other = new WC_Product_Simple();
  $other->set_name( 'Excluded tax fixture' );
  $other->set_regular_price( '50' );
  $other->set_virtual( true );
  $other->save();
  WC()->cart->add_to_cart( $other->get_id(), 1 );
  if ( 'selection' === $_GET['mode'] ) {
   WC()->session->set( 'dg_checkout_selection', array( $key ) );
  } else {
   WC()->cart->cart_contents[ $key ]['dg_is_buy_now'] = true;
  }
 }
 WC()->cart->calculate_totals();
 ob_start();
 wc_get_template( 'checkout/review-order.php' );
 $html = ob_get_clean();
 echo wp_json_encode( array( 'currency' => get_woocommerce_currency(), 'subtotal' => WC()->cart->get_subtotal(), 'tax' => WC()->cart->get_total_tax(), 'total' => WC()->cart->get_total( 'edit' ), 'html' => $html ) );
} finally {
 WC_Tax::_delete_tax_rate( $rate_id );
 update_option( 'woocommerce_calc_taxes', 'no' );
 update_option( 'woocommerce_prices_include_tax', 'no' );
 update_option( 'woocommerce_tax_display_cart', 'excl' );
 WC_Cache_Helper::invalidate_cache_group( 'taxes' );
}

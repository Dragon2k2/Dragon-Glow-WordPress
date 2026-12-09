<?php
/** Currency integration regression checks using WordPress/WooCommerce boundary stubs. */
define( 'ABSPATH', __DIR__ );
define( 'HOUR_IN_SECONDS', 3600 );
define( 'DAY_IN_SECONDS', 86400 );
$GLOBALS['dg_test_options'] = array( 'woocommerce_currency' => 'USD' );
$GLOBALS['dg_test_transients'] = array();
function add_filter( ...$args ) {}
function add_action( ...$args ) {}
function apply_filters( $hook, $value, ...$args ) { return $value; }
function get_option( $key, $default = false ) { return $GLOBALS['dg_test_options'][$key] ?? $default; }
function update_option( $key, $value, ...$args ) { $GLOBALS['dg_test_options'][$key] = $value; }
function get_transient( $key ) { return $GLOBALS['dg_test_transients'][$key] ?? false; }
function set_transient( $key, $value, ...$args ) { $GLOBALS['dg_test_transients'][$key] = $value; }
function delete_transient( $key ) { unset( $GLOBALS['dg_test_transients'][$key] ); }
function dg_language() { return $GLOBALS['dg_test_language'] ?? 'de'; }
function dg_language_is_frontend() { return ! ( $GLOBALS['dg_test_admin'] ?? false ); }
function wp_remote_get( ...$args ) { return $GLOBALS['dg_test_response'] ?? array( 'body' => '', 'response' => array( 'code' => 503 ) ); }
function is_wp_error( $value ) { return false; }
function wp_remote_retrieve_response_code( $response ) { return $response['response']['code']; }
function wp_remote_retrieve_body( $response ) { return $response['body']; }
function wp_doing_ajax() { return false; }
function wc_get_price_decimals() { return 2; }
function wc_format_decimal( $value, $dp = false ) { return (string) $value; }
function wc_get_order( $id ) { return null; }
function get_query_var( $key ) { return ''; }
function is_wc_endpoint_url( ...$args ) { return false; }
function WC() { return $GLOBALS['dg_test_wc'] ?? (object) array( 'session' => null, 'cart' => null ); }
function check( $condition, $message ) { if ( ! $condition ) { throw new RuntimeException( $message ); } echo "PASS: $message\n"; }
$theme = dirname( __DIR__ ) . '/wp-content/themes/dragon-glow/';
check( file_exists( $theme . 'inc/currency.php' ), 'Currency module exists' );
require $theme . 'inc/currency.php';
$xml = '<?xml version="1.0"?><gesmes:Envelope xmlns:gesmes="http://www.gesmes.org/xml/2002-08-01" xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref"><Cube><Cube time="' . gmdate( 'Y-m-d' ) . '"><Cube currency="USD" rate="1.25"/><Cube currency="GBP" rate="0.85"/></Cube></Cube></gesmes:Envelope>';
$GLOBALS['dg_test_response'] = array( 'body' => $xml, 'response' => array( 'code' => 200 ) );
$rates = dg_currency_refresh_rates();
check( abs( $rates['rates']['USD'] - 1.25 ) < 0.000001, 'ECB rates parsed with namespaces' );
check( $rates['rates']['EUR'] === 1.0, 'ECB anchor EUR is one' );
check( dg_currency_context()['currency'] === 'EUR', 'German uses EUR' );
check( abs( dg_currency_convert( 100 ) - 80 ) < 0.000001, '100 USD converts to 80 EUR at fixture rate' );
check( abs( dg_currency_to_base( 80 ) - 100 ) < 0.000001, 'Price filter reverses to base currency' );
check( dg_currency_product_price( '', null ) === '', 'Empty product prices preserved' );
check( (float) dg_currency_product_price( '0', null ) === 0.0, 'Excluded checkout items stay zero' );
check( abs( (float) dg_currency_product_price( '100', null ) - 80 ) < 0.000001, 'Product getter converts base value' );
check( abs( (float) dg_currency_product_price( '100', null ) - 80 ) < 0.000001, 'Repeated product reads do not compound conversion' );
check( dg_currency_coupon_amount( 10, new class { function get_discount_type() { return 'percent'; } } ) === 10, 'Percentage coupon unchanged' );
check( abs( dg_currency_coupon_amount( 10, new class { function get_discount_type() { return 'fixed_cart'; } } ) - 8 ) < 0.000001, 'Fixed coupon converts' );
$GLOBALS['dg_test_transients']['dg_currency_ecb_rates'] = array( 'date' => gmdate( 'Y-m-d' ), 'rates' => array( 'EUR' => 1.0, 'USD' => 1 / 0.923616883717 ) );
$unit_a = (float) dg_currency_product_price( '32', null );
$unit_b = (float) dg_currency_product_price( '44', null );
check( abs( $unit_a - 29.56 ) < 0.000001 && abs( $unit_b - 40.64 ) < 0.000001, 'Converted unit prices are rounded before cart arithmetic' );
check( abs( $unit_a + $unit_b - 70.20 ) < 0.000001, 'Cart subtotal equals displayed EUR unit prices' );
check( $unit_a + $unit_b >= dg_currency_convert( 75.0 ), 'EUR checkout preserves eligibility above the 75 USD shipping threshold' );
check( dg_currency_convert( 74.0 ) < dg_currency_convert( 75.0 ), 'Below-threshold EUR checkout does not receive a free shipping label' );
$GLOBALS['dg_test_transients']['dg_currency_ecb_rates'] = $rates;
$implicit = dg_currency_price_args( array( 'currency' => '' ) );
check( $implicit['currency'] === 'EUR', 'Implicit storefront price currency matches converted EUR amounts' );
$format = dg_currency_price_args( array( 'currency' => 'EUR' ) );
check( $format['decimal_separator'] === ',' && $format['thousand_separator'] === '.' && $format['price_format'] === '%2$s&nbsp;%1$s', 'German money separators and trailing symbol' );
$usd = dg_currency_price_args( array( 'currency' => 'USD' ) );
check( $usd['currency'] === 'USD', 'Explicit historic order currency preserved' );
$GLOBALS['dg_test_language'] = 'en';
check( dg_currency_context()['currency'] === 'USD' && dg_currency_convert( 100 ) === 100.0, 'English retains base currency' );
$GLOBALS['dg_test_language'] = 'de';
$GLOBALS['dg_test_admin'] = true;
check( dg_currency_context()['currency'] === 'USD', 'Admin keeps base currency' );
$GLOBALS['dg_test_admin'] = false;
$GLOBALS['dg_test_response'] = array( 'body' => 'broken', 'response' => array( 'code' => 503 ) );
check( dg_currency_refresh_rates() === false, 'ECB outage rejects invalid response' );
check( dg_currency_context()['currency'] === 'EUR', 'Last valid rates survive provider outage' );
$GLOBALS['dg_test_transients'] = array();
$GLOBALS['dg_test_options']['dg_currency_ecb_rates'] = array();
check( dg_currency_context()['currency'] === 'USD', 'No valid rates means base currency, never fabricated exchange rate' );
$GLOBALS['dg_test_transients']['dg_currency_ecb_rates'] = $rates;
$shipping = new class {
	public $cost = 25.0;
	public $taxes = array( 1 => 2.5 );
	function get_cost() { return $this->cost; }
	function set_cost( $cost ) { $this->cost = $cost; }
	function get_taxes() { return $this->taxes; }
	function set_taxes( $taxes ) { $this->taxes = $taxes; }
};
$converted = dg_currency_shipping_rates( array( $shipping ) );
check( abs( $shipping->cost - 20 ) < 0.000001 && abs( $shipping->taxes[1] - 2 ) < 0.000001, 'Shipping costs and taxes convert together' );
$packages = dg_currency_shipping_packages( array( array( 'contents_cost' => 80, 'contents' => array( 'a' => array( 'line_total' => 80 ) ) ) ) );
check( abs( $packages[0]['contents_cost'] - 100 ) < 0.000001 && abs( $packages[0]['contents']['a']['line_total'] - 100 ) < 0.000001, 'Percentage shipping formulas receive base-valued package contents' );
check( dg_currency_shipping_option( 75, 'min_amount', null ) === '60', 'Free shipping minimum converts' );
$order = new class {
	public $currency;
	public $meta = array();
	function set_currency( $currency ) { $this->currency = $currency; }
	function update_meta_data( $key, $value ) { $this->meta[$key] = $value; }
};
dg_currency_create_order( $order, array() );
check( $order->currency === 'EUR' && $order->meta['_dg_currency_rate'] === 0.8, 'New orders persist EUR and the applied conversion evidence' );
echo "ALL CURRENCY CHECKS PASSED\n";

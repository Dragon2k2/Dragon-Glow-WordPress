<?php
/** Focused cart label verification with WooCommerce HTML fixtures. */
define( 'ABSPATH', __DIR__ );
class WC_Product {}
function add_filter( ...$args ) {}
function add_action( ...$args ) {}
function WC() { return $GLOBALS['wc_fixture']; }
$GLOBALS['wc_fixture'] = (object) array( 'cart' => new class {
 public string $html = '';
 public function get_product_subtotal( $product, $quantity ) { return $this->html; }
} );
require __DIR__ . '/../wp-content/themes/dragon-glow/inc/woocommerce/cart.php';
$price = '<span class="woocommerce-Price-amount amount"><bdi><span class="woocommerce-Price-currencySymbol">$</span>32.00</bdi></span>';
foreach ( array( '(ex. tax)', '(incl. tax)', '(exkl. MwSt.)' ) as $label ) {
 WC()->cart->html = $price . ' <small class="tax_label">' . $label . '</small>';
 $summary_before = WC()->cart->html;
 if ( dg_cart_line_subtotal_html( new WC_Product(), 2 ) !== $price ) { throw new RuntimeException( 'Line label was not removed' ); }
 if ( WC()->cart->html !== $summary_before ) { throw new RuntimeException( 'Summary source changed' ); }
}
WC()->cart->html = $price . '<small class="other">Keep me</small>';
if ( dg_cart_line_subtotal_html( new WC_Product(), 1 ) !== WC()->cart->html ) { throw new RuntimeException( 'Unrelated markup changed' ); }
echo "PASS: EN/DE line tax labels removed; amount markup and summary source preserved; unrelated small tags preserved.\n";

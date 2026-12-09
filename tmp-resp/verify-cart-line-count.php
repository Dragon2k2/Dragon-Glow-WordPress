<?php
/** Verify badge counts cart lines independently of product quantities. */
define( 'ABSPATH', true );
$active = true;
$cart = new class {
    public array $lines = array( 'blush' => array( 'quantity' => 12 ), 'cream' => array( 'quantity' => 7 ) );
    public function get_cart(): array { return $this->lines; }
    public function get_cart_contents_count(): int { return array_sum( array_column( $this->lines, 'quantity' ) ); }
};
$wc = (object) array( 'cart' => $cart );
function dg_is_woocommerce_active(): bool { return $GLOBALS['active']; }
function WC(): object { return $GLOBALS['wc']; }
require __DIR__ . '/../wp-content/themes/dragon-glow/inc/cart/identifiers.php';
function verify_count( int $expected, string $scenario ): void {
    $actual = dg_get_cart_item_count();
    if ( $actual !== $expected ) {
        throw new RuntimeException( "$scenario: expected $expected, got $actual" );
    }
    echo "PASS $scenario\n";
}
verify_count( 2, 'two products with nineteen units' );
$cart->lines['blush']['quantity'] = 50;
verify_count( 2, 'quantity increase preserves badge' );
$cart->lines['cream']['quantity'] = 1;
verify_count( 2, 'quantity decrease preserves badge' );
$cart->lines['variation'] = array( 'quantity' => 3 );
verify_count( 3, 'new variation line increments badge' );
unset( $cart->lines['blush'] );
verify_count( 2, 'removal decrements badge' );
$cart->lines = array();
verify_count( 0, 'empty cart' );
$active = false;
verify_count( 0, 'WooCommerce inactive' );
$active = true;
$wc->cart = null;
verify_count( 0, 'cart unavailable' );

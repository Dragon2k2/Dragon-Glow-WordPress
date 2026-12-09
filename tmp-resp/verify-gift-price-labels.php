<?php
/** Verify gift denomination labels without booting WordPress. */
define( 'ABSPATH', __DIR__ );
function dg_language(): string { return $GLOBALS['test_language'] ?? 'en'; }
function dg_currency_format( float $amount, bool $convert = false ): string {
    if ( isset( $GLOBALS['test_formatted'] ) ) { return $GLOBALS['test_formatted']; }
    return '$' . number_format( $amount, 2, '.', ',' );
}
require __DIR__ . '/../wp-content/themes/dragon-glow/template-parts/gift-cards/data-config.php';
function check_label( string $actual, string $expected ): void {
    if ( $actual !== $expected ) { throw new RuntimeException( "$actual !== $expected" ); }
}
foreach ( array( 50, 100, 250, 500 ) as $amount ) {
    check_label( dg_gift_cards_format_price( $amount, true ), '$' . $amount );
    check_label( dg_gift_cards_format_price( $amount ), '$' . $amount . '.00' );
}
$GLOBALS['test_language'] = 'de';
foreach ( array( '50,00 €' => '50 €', '46,37 €' => '46,37 €', '1.000,00 €' => '1.000 €' ) as $input => $expected ) {
    $GLOBALS['test_formatted'] = $input;
    check_label( dg_gift_cards_format_price( 50, true ), $expected );
}
echo "PASS: whole denominations, original submit formatting, fractional conversion and German separators.\n";

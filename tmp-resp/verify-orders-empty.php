<?php
// Exercise the actual WooCommerce empty-orders override and shared partial.
define( 'ABSPATH', __DIR__ );
function do_action( $hook, ...$args ) { echo '<!-- ' . $hook . ' -->'; if ( 'woocommerce_before_account_orders' === $hook ) { echo '<div class="woocommerce-info">Confirm email address</div>'; } }
function esc_html_e( $text, ...$args ) { echo htmlspecialchars( $text ); }
function esc_url( $url ) { return htmlspecialchars( $url, ENT_QUOTES ); }
function wc_get_page_permalink( $page ) { return 'https://example.test/shop/'; }
function apply_filters( $hook, $value ) { return $value . '?source=orders'; }
function get_template_part( $slug, $name = null, $args = array() ) { require __DIR__ . '/../wp-content/themes/dragon-glow/' . $slug . '.php'; }
$has_orders = false;
ob_start();
require __DIR__ . '/../wp-content/themes/dragon-glow/woocommerce/myaccount/orders.php';
$html = ob_get_clean();
foreach ( array( 'No orders yet', 'Discover the collection', 'dg-account-empty__shop', 'Confirm email address', 'woocommerce_after_account_orders', 'https://example.test/shop/?source=orders' ) as $text ) {
    if ( ! str_contains( $html, $text ) ) { throw new RuntimeException( 'Missing: ' . $text ); }
}
if ( substr_count( $html, 'class="dg-account-empty"' ) !== 1 || str_contains( $html, 'Browse products' ) ) { throw new RuntimeException( 'Duplicate/legacy empty state' ); }
file_put_contents( __DIR__ . '/orders-empty-render.html', $html );
echo "PASS: shared empty state, filtered shop URL, email notice and before/after hooks retained.\n";

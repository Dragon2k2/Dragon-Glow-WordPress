<?php
// Render the real guest header and verify the return URL across all four auth links.
define( 'ABSPATH', __DIR__ );
define( 'DG_VERSION', 'test' );
define( 'DG_URI', 'https://example.test/theme' );
function add_filter( ...$args ) {}
function add_action( ...$args ) {}
function home_url( $path = '' ) { return 'https://example.test' . $path; }
function add_query_arg( $key, $value = null, $url = '' ) {
    if ( null === $key ) { return '/'; }
    return $url . '?' . $key . '=' . $value;
}
function untrailingslashit( $s ) { return rtrim( $s, '/' ); }
function dg_login_url() { return home_url( '/login/' ); }
function dg_register_url() { return home_url( '/register/' ); }
function get_option( ...$args ) { return 0; }
function wp_validate_redirect( $url, $fallback ) { return parse_url( $url, PHP_URL_HOST ) === 'example.test' ? $url : $fallback; }
function wp_unslash( $s ) { return $s; }
function is_user_logged_in() { return false; }
function dg_is_woocommerce_active() { return false; }
function dg_get_wishlist_count() { return 0; }
function dg_get_cart_item_count() { return 0; }
function get_page_by_path( $path ) { return null; }
function get_permalink( $page ) { return ''; }
function has_nav_menu( $name ) { return true; }
function esc_url( $s ) { return htmlspecialchars( $s, ENT_QUOTES ); }
function esc_attr( $s ) { return htmlspecialchars( $s, ENT_QUOTES ); }
function esc_html_e( $s, ...$args ) { echo $s; }
function esc_attr_e( $s, ...$args ) { echo $s; }
function esc_attr__( $s, ...$args ) { return $s; }
function bloginfo( ...$args ) {}
function wp_nav_menu( ...$args ) {}
function get_theme_mod( $key, $default = '' ) { return $default; }
function has_custom_logo() { return false; }
function get_template_directory_uri() { return DG_URI; }
require __DIR__ . '/../wp-content/themes/dragon-glow/inc/woocommerce/account/routing.php';
ob_start();
require __DIR__ . '/../wp-content/themes/dragon-glow/template-parts/global/header-nav.php';
$html = ob_get_clean();
preg_match_all( '/href="([^"]+)"\s+class="dg-(?:nav|mobile-menu)__?[^\"]*auth[^\"]*"/', $html, $unused );
preg_match_all( '/href="([^"]+)"\s+class="(?:dg-nav-auth-btn|dg-mobile-menu__auth-btn)\s/', $html, $links );
if ( count( $links[1] ) !== 4 ) { throw new RuntimeException( 'Expected four guest auth links, got ' . count( $links[1] ) ); }
foreach ( $links[1] as $link ) {
    parse_str( parse_url( html_entity_decode( $link ), PHP_URL_QUERY ) ?? '', $query );
    if ( ( $query['redirect_to'] ?? '' ) !== home_url( '/' ) ) { throw new RuntimeException( 'Missing Home return URL: ' . $link ); }
    $_REQUEST = $query;
    if ( dg_login_redirect_to_previous_page( home_url( '/my-account/' ), null ) !== home_url( '/' ) ) { throw new RuntimeException( 'Login did not return Home' ); }
}
$_REQUEST = array( 'redirect_to' => 'https://evil.test/' );
if ( dg_account_safe_redirect_target() !== home_url( '/my-account/' ) ) { throw new RuntimeException( 'Unsafe redirect accepted' ); }
echo "PASS: four real header links preserve Home; login filter returns Home; external URL rejected.\n";

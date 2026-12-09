<?php
/** Standalone checks for language resolution, routing and exact translations. */
define( 'ABSPATH', __DIR__ );
define( 'DG_DIR', dirname( __DIR__ ) . '/wp-content/themes/dragon-glow' );
function add_filter( ...$args ) {}
function add_action( ...$args ) {}
function is_admin() { return $GLOBALS['admin'] ?? false; }
function wp_doing_ajax() { return false; }
function home_url( $path = '/' ) { return 'https://example.test' . $path; }
function wp_parse_url( $url, $component = -1 ) { return parse_url( $url, $component ); }
function wp_unslash( $text ) { return stripslashes( $text ); }
function sanitize_text_field( $text ) { return strip_tags( $text ); }
function add_query_arg( $key, $value, $url ) {
    $parts = parse_url( $url ); $query = []; parse_str( $parts['query'] ?? '', $query ); $query[$key] = $value;
    return ($parts['scheme'] ?? 'https') . '://' . ($parts['host'] ?? 'example.test') . ($parts['path'] ?? '/') . '?' . http_build_query($query) . (isset($parts['fragment']) ? '#' . $parts['fragment'] : '');
}
function get_post_meta( $id, $key, $single ) { return $GLOBALS['meta'][$id][$key] ?? ''; }
require DG_DIR . '/inc/language.php';
function check( $value, $message ) { if (!$value) { throw new RuntimeException($message); } echo "PASS: $message\n"; }
$_GET = []; $_COOKIE = [];
check(dg_language() === 'en', 'English default');
$_COOKIE['dg_language'] = 'de';
check(dg_language() === 'de', 'German preference');
$_GET['dg_lang'] = 'en';
check(dg_language() === 'en', 'Explicit English overrides cookie');
$_GET['dg_lang'] = ['de'];
check(dg_language() === 'en', 'Array input rejected');
$_GET['dg_lang'] = 'de';
check(dg_language_locale('en_US') === 'de_DE', 'German locale');
check(dg_translate_german('Account') === 'Mein Konto', 'German display string');
check(dg_translate_german('Dragon Glow') === 'Dragon Glow', 'Brand preserved');
check(dg_translate_german('<p>Account</p>') === '<p>Account</p>', 'No HTML substring replacement');
check(dg_language_url('https://outside.test/cart/') === 'https://outside.test/cart/', 'External URL preserved');
check(dg_language_url('mailto:test@example.test') === 'mailto:test@example.test', 'Mail link preserved');
check(dg_language_url('https://example.test/wp-admin/') === 'https://example.test/wp-admin/', 'Dashboard URL preserved');
check(str_contains(dg_language_url('https://example.test/cart/'), 'dg_lang=de'), 'Internal language URL');
$_SERVER['REQUEST_URI'] = '/shop/?add-to-cart=1&_wpnonce=abc&orderby=price';
$_GET += ['add-to-cart'=>'1', '_wpnonce'=>'abc', 'orderby'=>'price'];
$url = dg_language_switch_url();
check(str_contains($url, 'dg_lang=en') && str_contains($url,'orderby=price') && !str_contains($url,'nonce') && !str_contains($url,'add-to-cart'), 'Switch preserves sorting and strips actions');
$GLOBALS['meta'][12]['_dg_de_content'] = '<p>Deutsche Beschreibung</p>';
check(dg_language_post_field('English',12,'content') === '<p>Deutsche Beschreibung</p>', 'German product/page content');
$GLOBALS['admin'] = true;
check(dg_language_locale('fr_FR') === 'fr_FR' && dg_translate_german('Account') === 'Account', 'Dashboard unaffected');
$catalog = dg_german_catalog();
foreach ($catalog as $source => $target) {
    preg_match_all('/%(?:\d+\$)?[sd]/', $source, $a);
    preg_match_all('/%(?:\d+\$)?[sd]/', $target, $b);
    check($a[0] === $b[0], 'Placeholders: ' . $source);
}
echo 'ALL PASS: ' . count($catalog) . " catalog entries\n";

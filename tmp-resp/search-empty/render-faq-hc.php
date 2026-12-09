<?php
/**
 * Render the FAQ and Help Center empty-state cards through the real theme
 * templates using a minimal WordPress stub, so the harness reflects the theme
 * instead of hand-written markup.
 *
 * Usage: php render-faq-hc.php | Out-File -Encoding utf8 faq-hc-pages.json
 */

define( 'ABSPATH', __DIR__ );
$theme = 'C:/du-an-html/Dragon-Glow-WordPress-main/wp-content/themes/dragon-glow';

/* ── WordPress stubs ─────────────────────────────────────────────── */
function __( $t, $d = null ) { return $t; }
function esc_html__( $t, $d = null ) { return $t; }
function esc_attr__( $t, $d = null ) { return $t; }
function esc_html_e( $t, $d = null ) { echo $t; }
function esc_attr_e( $t, $d = null ) { echo $t; }
function _e( $t, $d = null ) { echo $t; }
function esc_html( $t ) { return htmlspecialchars( (string) $t, ENT_QUOTES, 'UTF-8' ); }
function esc_attr( $t ) { return htmlspecialchars( (string) $t, ENT_QUOTES, 'UTF-8' ); }
function esc_url( $t ) {
	$t = str_replace( '&amp;', '&', (string) $t );
	$t = str_replace( '&', '&#038;', $t );
	$t = str_replace( "'", '&#039;', $t );
	return str_replace( '"', '&quot;', $t );
}
function home_url( $p = '' ) { return 'https://example.test' . $p; }
function get_permalink( $id = 0 ) { return 'https://example.test/contact/'; }
function get_page_by_path( $p ) { return null; }
function sanitize_email( $e ) { $e = trim( (string) $e ); return filter_var( $e, FILTER_VALIDATE_EMAIL ) ? $e : ''; }
function sanitize_key( $k ) { return strtolower( preg_replace( '/[^a-zA-Z0-9_\-]/', '', (string) $k ) ); }
function sanitize_text_field( $t ) { return trim( (string) $t ); }
function wp_parse_args( $args, $defaults ) { return array_merge( $defaults, (array) $args ); }
function wp_json_encode( $v ) { return json_encode( $v ); }
function add_filter( ...$a ) {}
function add_action( ...$a ) {}
function apply_filters( $tag, $value ) { return $value; }
function wp_kses( $html, $allowed ) { return $html; }
function wp_kses_post( $html ) { return $html; }
function get_transient( $k ) { return false; }
function set_transient( $k, $v, $t = 0 ) { return true; }
function wp_cache_get( $k, $group = '' ) { return false; }
function wp_cache_set( $k, $v, $group = '', $ttl = 0 ) { return true; }
define( 'MINUTE_IN_SECONDS', 60 );
define( 'HOUR_IN_SECONDS', 3600 );
define( 'DAY_IN_SECONDS', 86400 );
function locate_template( $slug ) {
	global $theme;
	$p = $theme . '/' . ltrim( $slug, '/' );
	return file_exists( $p ) ? $p : '';
}

require $theme . '/inc/helpers/ui-components.php';
require $theme . '/inc/helpers/utilities.php';

function dg_render_part( string $rel, array $vars = array() ) {
	global $theme;
	extract( $vars );
	ob_start();
	include $theme . '/template-parts/' . $rel;
	return ob_get_clean();
}

require_once $theme . '/template-parts/faq/data-faq.php';
require_once $theme . '/template-parts/help-center/data-help-center.php';

$out = array(
	// Whole accordion block (card lives at its end), no group wrapper needed:
	// the JS only looks the card up by id.
	'faq' => dg_render_part( 'faq/accordion.php' ),
	// The HC card is rendered after its section's </section>.
	'hc'  => dg_render_part( 'help-center/section-sustainability.php' ),
);

echo json_encode( $out, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES );

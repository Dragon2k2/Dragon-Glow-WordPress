<?php
/**
 * Render the empty-state card of all six pages and dump it as JSON, so the
 * copy can be compared across pages. Uses the real data functions and the real
 * helper — nothing is hand-written here.
 *
 * Usage: php render-all-cards.php
 */

define( 'ABSPATH', __DIR__ );
$theme   = 'C:/du-an-html/Dragon-Glow-WordPress-main/wp-content/themes/dragon-glow';
$langDir = $theme . '/languages';

/* ── WordPress stubs ─────────────────────────────────────────────── */
$GLOBALS['dg_lang'] = getenv( 'DG_LANG' ) ?: 'en';

function __( $t, $d = null ) {
	global $langDir, $dg_lang_catalog;
	if ( 'en' === $GLOBALS['dg_lang'] ) {
		return $t;
	}
	if ( ! isset( $dg_lang_catalog ) ) {
		$dg_lang_catalog = array();
		foreach ( glob( $langDir . '/*.php' ) as $file ) {
			$loaded          = include $file;
			$dg_lang_catalog = array_merge( $dg_lang_catalog, (array) $loaded );
		}
	}
	return $dg_lang_catalog[ $t ] ?? $t;
}
function esc_html__( $t, $d = null ) { return __( $t, $d ); }
function esc_attr__( $t, $d = null ) { return __( $t, $d ); }
function esc_html_e( $t, $d = null ) { echo __( $t, $d ); }
function esc_attr_e( $t, $d = null ) { echo __( $t, $d ); }
function _e( $t, $d = null ) { echo __( $t, $d ); }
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

foreach ( array(
	'terms-of-service/data-terms-of-service.php',
	'cookie-policy/data-cookie-policy.php',
	'privacy-policy/data-privacy-policy.php',
	'accessibility-statement/data-accessibility-statement.php',
	'faq/data-faq.php',
	'help-center/data-help-center.php',
) as $rel ) {
	require_once $theme . '/template-parts/' . $rel;
}

/* Each page: the data function and the id its markup uses. */
$pages = array(
	'terms'         => array( 'dg_terms_of_service_search_empty_data', 'dg-terms-search-empty' ),
	'cookie'        => array( 'dg_cookie_policy_search_empty_data', 'dg-cookie-search-empty' ),
	'privacy'       => array( 'dg_privacy_policy_search_empty_data', 'dg-privacy-search-empty' ),
	'accessibility' => array( 'dg_accessibility_search_empty_data', 'dg-a11y-search-empty' ),
	'faq'           => array( 'dg_faq_search_empty_data', 'dg-faq-empty' ),
	'help-center'   => array( 'dg_hc_search_empty_data', 'dg-hc-empty' ),
);

$out = array();
foreach ( $pages as $key => $spec ) {
	list( $fn, $id ) = $spec;
	if ( ! function_exists( $fn ) ) {
		$out[ $key ] = array( 'error' => 'missing function ' . $fn );
		continue;
	}
	$d = $fn();
	$out[ $key ] = array(
		'id'           => $id,
		'text'         => $d['text'] ?? null,
		'action_label' => $d['action_label'] ?? null,
		'action_url'   => $d['action_url'] ?? null,
		'subject'      => $d['action_subject'] ?? null,
		'markup'       => dg_render_search_empty(
			array(
				'id'             => $id,
				'text'           => $d['text'] ?? '',
				'action_label'   => $d['action_label'] ?? '',
				'action_url'     => $d['action_url'] ?? '',
				'action_new_tab' => true,
			)
		),
	);
}

echo json_encode( $out, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );

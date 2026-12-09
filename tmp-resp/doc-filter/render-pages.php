<?php
/**
 * Render the four legal pages' search markup through the real theme templates
 * using a minimal WordPress stub, so the result can be loaded in a browser
 * without booting WordPress.
 *
 * Usage: php render-pages.php > pages.json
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
	// Mimic WordPress esc_url(): it normalises `&amp;` back to `&` and then
	// re-encodes every bare `&` as the numeric entity `&#038;`. Asserting
	// against this (instead of htmlspecialchars' `&amp;`) is what proves the
	// real theme output is parseable by the browser.
	$t = str_replace( '&amp;', '&', (string) $t );
	$t = str_replace( '&', '&#038;', $t );
	$t = str_replace( "'", '&#039;', $t );
	return str_replace( '"', '&quot;', $t );
}
function home_url( $p = '' ) { return 'https://example.test' . $p; }
function sanitize_email( $e ) { $e = trim( (string) $e ); return filter_var( $e, FILTER_VALIDATE_EMAIL ) ? $e : ''; }
function sanitize_key( $k ) { return strtolower( preg_replace( '/[^a-zA-Z0-9_\-]/', '', (string) $k ) ); }
function wp_parse_args( $args, $defaults ) { return array_merge( $defaults, (array) $args ); }
function add_filter( ...$a ) {}
function add_action( ...$a ) {}
function apply_filters( $tag, $value ) { return $value; }
function wp_kses( $html, $allowed ) { return $html; }
function locate_template( $slug ) {
	global $theme;
	$p = $theme . '/' . ltrim( $slug, '/' );
	return file_exists( $p ) ? $p : '';
}

require $theme . '/inc/helpers/ui-components.php';

/* Admin-side helper the data layer calls: build the Gmail compose URL. */
require $theme . '/inc/helpers/utilities.php';

/* ── Load the four data files ────────────────────────────────────── */
require $theme . '/template-parts/terms-of-service/data-terms-of-service.php';
require $theme . '/template-parts/cookie-policy/data-cookie-policy.php';
require $theme . '/template-parts/privacy-policy/data-privacy-policy.php';
require $theme . '/template-parts/accessibility-statement/data-accessibility-statement.php';

/* ── Render helpers ──────────────────────────────────────────────── */
function dg_render_part( string $rel, array $vars = array() ) {
	global $theme;
	extract( $vars );
	ob_start();
	include $theme . '/template-parts/' . $rel;
	return ob_get_clean();
}

$out = array();

/* Terms of Service */
$sections = dg_terms_of_service_sections_data();
$items    = '';
foreach ( $sections as $s ) {
	$items .= dg_render_part( 'terms-of-service/section-section.php', array(
		'id' => $s['id'], 'num' => $s['num'], 'title' => $s['title'],
		'body' => $s['body'] ?? '',
	) );
}
$out['terms'] = array(
	'main_class' => 'dg-terms',
	'hero'       => dg_render_part( 'terms-of-service/section-hero.php' ),
	'toc'        => dg_render_part( 'terms-of-service/section-toc.php' ),
	'items'      => $items,
	'count'      => count( $sections ),
);

/* Cookie Policy */
$sections = dg_cookie_policy_sections_data();
$items    = '';
foreach ( $sections as $s ) {
	$items .= dg_render_part( 'cookie-policy/section-section.php', array( 'args' => $s ) );
}
$out['cookie'] = array(
	'main_class' => 'dg-cookie',
	'hero'       => dg_render_part( 'cookie-policy/section-hero.php' ),
	'toc'        => dg_render_part( 'cookie-policy/section-toc.php' ),
	'items'      => $items,
	'count'      => count( $sections ),
);

/* Privacy Policy */
$sections = dg_privacy_policy_sections_data();
$items    = '';
foreach ( $sections as $s ) {
	$items .= dg_render_part( 'privacy-policy/section-section.php', $s );
}
$out['privacy'] = array(
	'main_class' => 'dg-privacy',
	'hero'       => dg_render_part( 'privacy-policy/section-hero.php' ),
	'toc'        => dg_render_part( 'privacy-policy/section-toc.php' ),
	'items'      => $items,
	'count'      => count( $sections ),
);

/* Accessibility Statement */
$map = array(
	'section-conformance.php', 'section-measures.php', 'section-assessment.php',
	'section-feedback.php', 'section-technical.php', 'section-limitations.php',
	'section-evaluation.php', 'section-third-party.php', 'section-enforcement.php',
	'section-revision-history.php',
);
$items = '';
foreach ( $map as $file ) {
	$items .= dg_render_part( 'accessibility-statement/' . $file );
}
/* Accessibility Statement — the TOC lives inline in the page template (sticky
   dropdown + desktop sidebar), so pull that block out of the source instead of
   duplicating ~45 lines of markup in this harness. */
$tpl = file_get_contents( $theme . '/page-templates/template-accessibility-statement.php' );
$toc_start = strpos( $tpl, '<!-- Mobile: Sticky Table of Contents' );
$toc_end   = strpos( $tpl, '<!-- Main Content -->' );
if ( false === $toc_start || false === $toc_end || $toc_end <= $toc_start ) {
	fwrite( STDERR, "a11y TOC markers not found\n" );
	exit( 1 );
}
ob_start();
eval( '?>' . substr( $tpl, $toc_start, $toc_end - $toc_start ) );
$toc = ob_get_clean();

$out['a11y'] = array(
	'main_class' => 'dg-accessibility',
	'hero'       => dg_render_part( 'accessibility-statement/section-hero.php' ),
	'toc'        => $toc,
	'items'      => $items,
	'count'      => count( $map ),
);

echo json_encode( $out, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES );

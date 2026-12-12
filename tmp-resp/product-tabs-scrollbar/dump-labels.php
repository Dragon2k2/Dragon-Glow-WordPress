<?php
/**
 * Emit the exact markup the theme now prints for the review count, as JSON, so
 * the Playwright harness can inject it into the live page and measure the real
 * CSS from disk.
 *
 * Usage: php tmp-resp/product-tabs-scrollbar/dump-labels.php
 */

define( 'ABSPATH', __DIR__ );
$GLOBALS['dg_lang_stub'] = 'en';

function number_format_i18n( $number, $decimals = 0 ) {
	return 'de' === $GLOBALS['dg_lang_stub']
		? number_format( (float) $number, (int) $decimals, ',', '.' )
		: number_format( (float) $number, (int) $decimals, '.', ',' );
}
function __( $text, $domain = '' ) {
	return $text;
}
function _n( $single, $plural, $number, $domain = '' ) {
	$source = 1.0 === (float) $number ? $single : $plural;
	$de     = array(
		'%s verified review'  => '%s verifizierte Bewertung',
		'%s verified reviews' => '%s verifizierte Bewertungen',
	);
	return 'de' === $GLOBALS['dg_lang_stub'] && isset( $de[ $source ] ) ? $de[ $source ] : $source;
}
function esc_html( $text ) {
	return htmlspecialchars( (string) $text, ENT_QUOTES, 'UTF-8' );
}
function esc_attr( $t ) {
	return esc_html( $t );
}
function esc_attr__( $t, $d = '' ) {
	return esc_html( $t );
}
function get_theme_mod( $k, $d = null ) {
	return $d;
}
function add_filter() {}
function add_action() {}
function apply_filters( $h, $v ) {
	return $v;
}

require_once __DIR__ . '/../../wp-content/themes/dragon-glow/inc/helpers/utilities.php';
require_once __DIR__ . '/../../wp-content/themes/dragon-glow/inc/helpers/ui-components.php';

$de_catalog = array(
	'Reviews (%s)' => 'Bewertungen (%s)',
);

$out = array();
foreach ( array( 'en', 'de' ) as $lang ) {
	$GLOBALS['dg_lang_stub'] = $lang;
	$count                   = 2431908;
	$variants                = dg_get_review_count_variants( $count );

	// Header: "(<count> verified reviews)"
	$header_label = 'Reviews';
	$tab_label    = 'de' === $lang && isset( $de_catalog['Reviews (%s)'] ) ? 'Bewertungen' : 'Reviews';

	$out[ $lang ] = array(
		'header' => dg_render_verified_review_count( $count ),
		'tab'    => sprintf(
			esc_html( 'de' === $lang ? $de_catalog['Reviews (%s)'] : 'Reviews (%s)' ),
			dg_render_count_variants( $variants['full'], $variants['short'] )
		),
		'full'   => $variants['full'],
		'short'  => $variants['short'],
	);
}

echo json_encode( $out, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES );

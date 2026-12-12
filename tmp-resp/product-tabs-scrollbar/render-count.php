<?php
/**
 * Render the real helper output with WordPress stubbed out.
 *
 * Verifies the exact HTML that the theme now prints for the review count, and
 * the mock values the new generator produces across the real product ID range.
 *
 * Usage: php tmp-resp/product-tabs-scrollbar/render-count.php
 */

// ── Minimal WordPress stubs ────────────────────────────────────────────────
define( 'ABSPATH', __DIR__ );

$GLOBALS['dg_lang_stub'] = 'en';

function number_format_i18n( $number, $decimals = 0 ) {
	$out = number_format( (float) $number, (int) $decimals, '.', ',' );
	// German uses the inverse separators.
	if ( 'de' === $GLOBALS['dg_lang_stub'] ) {
		$out = number_format( (float) $number, (int) $decimals, ',', '.' );
	}
	return $out;
}
function __( $text, $domain = '' ) {
	$de = array(
		'%sM' => '%sM',
	);
	if ( 'de' === $GLOBALS['dg_lang_stub'] && isset( $de[ $text ] ) ) {
		return $de[ $text ];
	}
	return $text;
}
function _n( $single, $plural, $number, $domain = '' ) {
	$source = 1.0 === (float) $number ? $single : $plural;
	$de     = array(
		'%s verified review'  => '%s verifizierte Bewertung',
		'%s verified reviews' => '%s verifizierte Bewertungen',
	);
	if ( 'de' === $GLOBALS['dg_lang_stub'] && isset( $de[ $source ] ) ) {
		return $de[ $source ];
	}
	return $source;
}
function esc_html( $text ) {
	return htmlspecialchars( (string) $text, ENT_QUOTES, 'UTF-8' );
}
function esc_attr( $text ) {
	return esc_html( $text );
}
function esc_attr__( $text, $domain = '' ) {
	return esc_html( $text );
}
function get_theme_mod( $key, $default = null ) {
	return $default;
}
function add_filter() {}
function add_action() {}
function apply_filters( $hook, $value ) {
	return $value;
}

// ── Load the real helpers ──────────────────────────────────────────────────
require_once __DIR__ . '/../../wp-content/themes/dragon-glow/inc/helpers/utilities.php';
require_once __DIR__ . '/../../wp-content/themes/dragon-glow/inc/helpers/ui-components.php';

// ── 1. Deterministic mock values ───────────────────────────────────────────
echo "== mock review counts (new generator) ==\n";
$ids = array( 1, 17, 48, 99, 123, 456, 777, 1024, 2500, 4321, 9999 );
foreach ( $ids as $id ) {
	printf( "  id %-5d -> %s\n", $id, number_format( dg_get_mock_review_count( $id ) ) );
}

// Determinism + range assertions.
foreach ( $ids as $id ) {
	$a = dg_get_mock_review_count( $id );
	$b = dg_get_mock_review_count( $id );
	if ( $a !== $b ) {
		echo "  FAIL not deterministic for id $id\n";
	}
	if ( $a < 1200000 || $a > 9799999 ) {
		echo "  FAIL out of range for id $id: $a\n";
	}
}

// ── 2. Exact rendered HTML ─────────────────────────────────────────────────
echo "\n== rendered verified count ==\n";
foreach ( array( 'en', 'de' ) as $lang ) {
	$GLOBALS['dg_lang_stub'] = $lang;
	echo "  [$lang] 2431908: " . dg_render_verified_review_count( 2431908 ) . "\n";
	echo "  [$lang]     2048: " . dg_render_verified_review_count( 2048 ) . "\n";
}

echo "\n== rendered tab-count variants ==\n";
foreach ( array( 'en', 'de' ) as $lang ) {
	$GLOBALS['dg_lang_stub'] = $lang;
	$v                     = dg_get_review_count_variants( 2431908 );
	printf( "  [%s] full=%s short=%s\n", $lang, $v['full'], $v['short'] );

	// Compose the tab label exactly as product-tabs.php does.
	$tab = sprintf( 'Reviews (%s)', dg_render_count_variants( $v['full'], $v['short'] ) );
	echo "       tab: $tab\n";
}

echo "\nDone.\n";

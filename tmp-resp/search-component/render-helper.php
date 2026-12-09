<?php
// Renders dg_render_search_field() with a WP stub so the markup can be read
// without booting WordPress.
define( 'ABSPATH', __DIR__ );

function __( $t, $d = null ) { return $t; }
function esc_attr( $t ) { return htmlspecialchars( (string) $t, ENT_QUOTES, 'UTF-8' ); }
function esc_html( $t ) { return htmlspecialchars( (string) $t, ENT_QUOTES, 'UTF-8' ); }
function sanitize_key( $k ) { return strtolower( preg_replace( '/[^a-zA-Z0-9_\-]/', '', (string) $k ) ); }
function wp_parse_args( $args, $defaults ) { return array_merge( $defaults, (array) $args ); }
function add_filter( ...$args ) {}
function add_action( ...$args ) {}

require dirname( __DIR__, 2 ) . '/wp-content/themes/dragon-glow/inc/helpers/ui-components.php';

// Only the search helpers are needed; the file's other functions reference
// WP APIs that are not stubbed, but they are never called.
echo "── 1. minimal (id only) ─────────────────────────────\n";
echo dg_render_search_field( array( 'id' => 'dg-x-search' ) ), "\n\n";

echo "── 2. full (data hook + wrapper class) ──────────────\n";
echo dg_render_search_field(
	array(
		'id'          => 'dg-x-search',
		'placeholder' => 'Search orders',
		'aria_label'  => 'Search the help center',
		'class'       => 'is-test',
		'attributes'  => array( 'data-sr' => true, 'data-kind' => 'primary' ),
	)
), "\n\n";

echo "── 3. no id → empty string ──────────────────────────\n";
var_dump( dg_render_search_field( array() ) );

echo "\n── 4. escaping ──────────────────────────────────────\n";
echo dg_render_search_field(
	array( 'id' => 'dg-x"><script>', 'placeholder' => 'a " b < c' )
), "\n";

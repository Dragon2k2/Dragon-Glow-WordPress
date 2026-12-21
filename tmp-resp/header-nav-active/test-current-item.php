<?php
/**
 * Verify the drawer active-item resolution against synthetic menu data.
 *
 * Loads the REAL filters from inc/helpers/ui-components.php (no ported copy),
 * with WordPress functions stubbed. Run: php test-current-item.php
 */

// ---- WordPress stubs -------------------------------------------------------
define( 'ABSPATH', __DIR__ . '/' );

$GLOBALS['dg_filters'] = array();
function add_filter( $hook, $cb, $prio = 10, $args = 1 ) { $GLOBALS['dg_filters'][ $hook ][] = $cb; }
function add_action( $hook, $cb, $prio = 10, $args = 1 ) {}
function apply_filters( $hook, $value ) { return $value; }
function wp_parse_url( $url, $component = -1 ) { return parse_url( $url, $component ); }
function home_url( $path = '/' ) { return 'https://example.test' . $path; }
function untrailingslashit( $v ) { return rtrim( $v, '/' ); }
function esc_attr( $v ) { return htmlspecialchars( (string) $v, ENT_QUOTES ); }
function esc_html( $v ) { return htmlspecialchars( (string) $v, ENT_QUOTES ); }
function esc_url( $v ) { return $v; }
function esc_attr__( $v, $d = '' ) { return $v; }
function esc_html__( $v, $d = '' ) { return $v; }
function __( $v, $d = '' ) { return $v; }
function is_admin() { return false; }
function wp_doing_ajax() { return false; }
function is_user_logged_in() { return false; }
function get_permalink( $p = null ) { return 'https://example.test/wishlist/'; }
function get_page_by_path( $p ) { return null; }

require_once __DIR__ . '/../../wp-content/themes/dragon-glow/inc/helpers/ui-components.php';
// `dg_primary_menu_is_current_scope()` lives next to the drawer guard in the
// same helper; tests below exercise the real filters, not a re-implementation.

// ---- Harness ---------------------------------------------------------------
define( 'DRAWER_CLASS', 'dg-mobile-menu__list flex flex-col px-margin-mobile py-4 gap-4 border-t border-outline-variant/20' );
define( 'DESKTOP_CLASS', 'flex gap-6 items-center' );

$pass = 0;
$fail = 0;

function check( string $label, bool $ok, string $detail = '' ): void {
	global $pass, $fail;
	if ( $ok ) {
		$pass++;
		echo "  PASS  {$label}\n";
	} else {
		$fail++;
		echo "  FAIL  {$label}" . ( '' !== $detail ? "  -> {$detail}" : '' ) . "\n";
	}
}

function args( string $menu_class, string $location = 'primary' ): object {
	return (object) array( 'theme_location' => $location, 'menu_class' => $menu_class );
}

function item( string $url, string $object = 'custom', string $type = 'custom' ): object {
	return (object) array( 'url' => $url, 'object' => $object, 'type' => $type );
}

function base_classes(): array { return array( 'menu-item', 'menu-item-type-custom', 'menu-item-object-custom', 'menu-item-13' ); }

/** Reset the request context, then apply both real filters to one item. */
function resolve( string $request, object $item, object $args, array $classes = null ): array {
	$GLOBALS['wp'] = (object) array( 'request' => $request );
	$classes = dg_nav_menu_current_classes( $classes ?? base_classes(), $item, $args, 0 );
	$attrs   = dg_nav_menu_current_link_attributes( array(), $item, $args, 0 );
	return array( $classes, $attrs );
}

// ---- One request path per process (statics are per-request in PHP) ---------
$request = $argv[1] ?? '';

$items = array(
	'home'      => item( 'https://example.test/?dg_lang=en' ),
	'shop'      => item( 'https://example.test/shop/?dg_lang=en' ),
	'our-story' => item( 'https://example.test/our-story/?dg_lang=en' ),
	'contact'   => item( 'https://example.test/contact/?dg_lang=en' ),
);

echo "REQUEST: '" . ( '' === $request ? '(front page)' : $request ) . "'\n";

$expected = '' === $request
	? 'home'
	: ( preg_match( '~^(shop|our-story)(/page/\d+)?$~', $request, $m ) ? $m[1] : $request );

foreach ( $items as $slug => $menu_item ) {
	list( $classes, $attrs ) = resolve( $request, $menu_item, args( DRAWER_CLASS ) );
	$is_current = in_array( 'current-menu-item', $classes, true );
	$has_aria   = 'page' === ( $attrs['aria-current'] ?? '' );

	if ( $slug === $expected ) {
		check( "drawer: {$slug} is current-menu-item", $is_current );
		check( "drawer: {$slug} has aria-current=page", $has_aria );
	} else {
		check( "drawer: {$slug} is NOT current", ! $is_current );
		check( "drawer: {$slug} has no aria-current", ! isset( $attrs['aria-current'] ) );
	}
}

// Desktop shares the same `primary` location — it MUST resolve the same item.
// The request-path guard covers both the desktop nav and the drawer; only the
// drawer gets the extra decorations (icons, injected account/wishlist/cart).
$desktop_hits = 0;
foreach ( $items as $slug => $menu_item ) {
	list( $classes, $attrs ) = resolve( $request, $menu_item, args( DESKTOP_CLASS ) );
	$is_current = in_array( 'current-menu-item', $classes, true );
	$has_aria   = 'page' === ( $attrs['aria-current'] ?? '' );

	if ( $slug === $expected ) {
		check( "desktop: {$slug} is current-menu-item", $is_current );
		check( "desktop: {$slug} has aria-current=page", $has_aria );
		$desktop_hits++;
	} else {
		check( "desktop: {$slug} is NOT current", ! $is_current );
		check( "desktop: {$slug} has no aria-current", ! $has_aria );
	}
}
check( 'desktop menu: exactly one active item', 1 === $desktop_hits, "hits={$desktop_hits}" );

// Items resolved by core (object !== custom) must be left alone.
list( $classes, $attrs ) = resolve( $request, item( 'https://example.test/contact/', 'page', 'post_type' ), args( DRAWER_CLASS ) );
check( 'post_type item untouched', ! in_array( 'current-menu-item', $classes, true ) && ! isset( $attrs['aria-current'] ) );

// Core already marked it -> no duplicate class, no attribute override.
list( $classes, $attrs ) = resolve( $request, $items['contact'], args( DRAWER_CLASS ), array_merge( base_classes(), array( 'current-menu-item' ) ) );
check( 'no duplicate current-menu-item', 1 === count( array_keys( $classes, 'current-menu-item', true ) ) );

// A different theme location must not be touched (e.g. footer menu).
list( $classes, $attrs ) = resolve( $request, $items['contact'], args( DRAWER_CLASS, 'footer' ) );
check( 'other theme_location untouched', ! in_array( 'current-menu-item', $classes, true ) && ! isset( $attrs['aria-current'] ) );

// Depth 1 (submenu) must not be touched.
$GLOBALS['wp'] = (object) array( 'request' => $request );
$deep_drawer = dg_nav_menu_current_classes( base_classes(), $items['contact'], args( DRAWER_CLASS ), 1 );
check( 'depth 1 drawer untouched', ! in_array( 'current-menu-item', $deep_drawer, true ) );

$deep_desktop = dg_nav_menu_current_classes( base_classes(), $items['contact'], args( DESKTOP_CLASS ), 1 );
check( 'depth 1 desktop untouched', ! in_array( 'current-menu-item', $deep_desktop, true ) );

echo "\n---- " . ( 0 === $fail ? "ALL PASS ({$pass})" : "{$fail} FAILED / {$pass} passed" ) . " ----\n";
exit( 0 === $fail ? 0 : 1 );

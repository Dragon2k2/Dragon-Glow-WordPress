<?php
/**
 * Render the real drawer <ul> for a given request path.
 *
 * Runs the actual wp_nav_menu() filters from the theme with WordPress stubs,
 * so the markup tested in the browser is the markup the theme produces —
 * not a hand-written copy. Usage: php render-drawer.php <path>
 */

define( 'ABSPATH', __DIR__ . '/' );

$GLOBALS['dg_filters'] = array();
function add_filter( $hook, $cb, $prio = 10, $args = 1 ) { $GLOBALS['dg_filters'][ $hook ][ $prio ][] = $cb; }
function add_action( $hook, $cb, $prio = 10, $args = 1 ) {}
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

$GLOBALS['wp']       = (object) array( 'request' => $argv[1] ?? '' );
$menu_class          = 'dg-mobile-menu__list flex flex-col px-margin-mobile py-4 gap-4 border-t border-outline-variant/20';
$link_before         = '<span class="dg-mobile-menu__label font-body text-body-md text-on-surface">';

$items = array(
	array( 'title' => 'Home', 'url' => 'https://example.test/?dg_lang=en', 'slug' => 'home' ),
	array( 'title' => 'Shop', 'url' => 'https://example.test/shop/?dg_lang=en', 'slug' => 'shop' ),
	array( 'title' => 'Our Story', 'url' => 'https://example.test/our-story/?dg_lang=en', 'slug' => 'our-story' ),
	array( 'title' => 'Contact', 'url' => 'https://example.test/contact/?dg_lang=en', 'slug' => 'contact' ),
);

$args = (object) array(
	'theme_location' => 'primary',
	'menu_class'     => $menu_class,
	'item_spacing'   => 'discard',
);

/** Emit one <li> exactly like Walker_Nav_Menu::start_el() does. */
function render_item( array $data, object $args, string $link_before, int $depth = 0 ): string {
	$item = (object) array(
		'object'  => 'custom',
		'type'    => 'custom',
		'url'     => $data['url'],
		'title'   => $data['title'],
		'db_id'   => 0,
		'ID'      => 0,
		'target'  => '',
		'xfn'     => '',
		'attr_title' => '',
		'classes' => array( 'menu-item', 'menu-item-type-custom', 'menu-item-object-custom' ),
	);

	$classes = $item->classes;
	$classes[] = 'menu-item-' . $item->ID;
	foreach ( $GLOBALS['dg_filters']['nav_menu_css_class'] ?? array() as $prio => $cbs ) {
		foreach ( $cbs as $cb ) {
			$classes = $cb( $classes, $item, $args, $depth );
		}
	}
	$classes[] = 'dg-mobile-menu-item--' . $data['slug'];
	$class_names = implode( ' ', array_filter( array_unique( $classes ) ) );

	$atts = array( 'href' => $item->url );
	foreach ( $GLOBALS['dg_filters']['nav_menu_link_attributes'] ?? array() as $prio => $cbs ) {
		foreach ( $cbs as $cb ) {
			$atts = $cb( $atts, $item, $args, $depth );
		}
	}
	$attr_html = '';
	foreach ( $atts as $k => $v ) {
		if ( '' === $v ) { continue; }
		$attr_html .= ' ' . $k . '="' . esc_attr( $v ) . '"';
	}

	return '<li class="' . esc_attr( $class_names ) . '"><a' . $attr_html . '>' . $link_before . esc_html( $item->title ) . '</span></a></li>';
}

$html  = '<ul id="menu-primary-navigation-1" class="' . esc_attr( $menu_class ) . '">';
$html .= render_item( $items[0], $args, $link_before );
$html .= render_item( $items[1], $args, $link_before );
$html .= render_item( $items[2], $args, $link_before );
$html .= render_item( $items[3], $args, $link_before );
$html .= '</ul>';

echo $html;

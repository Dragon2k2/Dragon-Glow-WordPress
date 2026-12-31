<?php
/**
 * Temporary local component harness for measuring the wishlist card body.
 * Loads WordPress Local, sets an admin user context, and renders the exact
 * card markup from the real Wishlist page template.
 */
$_SERVER['HTTP_HOST']   = 'localhost';
$_SERVER['SERVER_NAME'] = 'localhost';
$lang                   = $argv[1] ?? 'en';
$_SERVER['REQUEST_URI'] = '/wordpress-6.8.3-vi/wordpress/wishlist/?dg_lang=' . $lang;
$_GET['dg_lang']        = $lang;
require 'C:/xampp/htdocs/wordpress-6.8.3-vi/wordpress/wp-load.php';

wp_set_current_user( 1 );
add_filter( 'dg_wishlist_get', static function ( $ids ) { return [ 44 ]; } );
switch_to_locale( 'de' === $lang ? 'de_DE' : 'en_US' );

// Capture the grid section from the real Wishlist page template.
require get_template_directory() . '/page-templates/template-wishlist.php';
$html = ob_get_clean();

if ( preg_match( '/<article class="dg-wishlist-card".*?<\/article>/s', $html, $m ) ) {
    echo $m[0];
} else {
    echo '<!-- CARD NOT FOUND -->';
}

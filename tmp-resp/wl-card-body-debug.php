<?php
$_SERVER['HTTP_HOST']   = 'localhost';
$_SERVER['SERVER_NAME'] = 'localhost';
$_SERVER['REQUEST_URI'] = '/wordpress-6.8.3-vi/wordpress/wishlist/?dg_lang=en';
require 'C:/xampp/htdocs/wordpress-6.8.3-vi/wordpress/wp-load.php';
wp_set_current_user( 1 );
require_once locate_template( 'template-parts/wishlist/data-wishlist.php' );
$items = dg_wishlist_page_data();
echo 'logged_in:', is_user_logged_in() ? 'yes' : 'no', ' items:', count( $items ), "\n";
foreach ( $items as $it ) {
    echo $it['id'], ' ', $it['name'], ' ', $it['category_name'], "\n";
}

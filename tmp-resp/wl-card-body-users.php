<?php
$_SERVER['HTTP_HOST']   = 'localhost';
$_SERVER['SERVER_NAME'] = 'localhost';
$_SERVER['REQUEST_URI'] = '/wordpress-6.8.3-vi/wordpress/wishlist/';
require 'C:/xampp/htdocs/wordpress-6.8.3-vi/wordpress/wp-load.php';
foreach ( get_users([ 'number' => 10 ]) as $u ) {
    echo $u->ID, ' ', $u->user_login, ' ', $u->user_email, "\n";
}
echo 'wishlist_page:', get_page_by_path('wishlist') ? get_page_by_path('wishlist')->ID : 'none', "\n";

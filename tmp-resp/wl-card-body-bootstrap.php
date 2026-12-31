<?php
$_SERVER['HTTP_HOST']   = 'localhost';
$_SERVER['REQUEST_URI'] = '/wordpress-6.8.3-vi/wordpress/wishlist/?dg_lang=' . ($_GET['dg_lang'] ?? 'en');
require 'C:/xampp/htdocs/wordpress-6.8.3-vi/wordpress/wp-load.php';
echo 'wc:', function_exists('wc_get_product') ? 'yes' : 'no', ' theme:', get_template(), "\n";

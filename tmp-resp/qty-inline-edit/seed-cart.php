<?php
// Local-only harness seed: attach a cart directly to a known session ID.
require 'C:/xampp/htdocs/wordpress-6.8.3-vi/wordpress/wp-load.php';
if (!function_exists('WC') || !WC()->cart) { echo "NO_WC\n"; exit(1); }
$products = wc_get_products(array('limit' => 1, 'status' => 'publish'));
if (!$products) { echo "NO_PRODUCTS\n"; exit(1); }
$product = $products[0];
$session = WC()->session;
$session->set_customer_session_cookie(true);
$key = $session->get_customer_id();
WC()->cart->empty_cart();
$cart_key = WC()->cart->add_to_cart($product->get_id(), 1);
WC()->cart->set_session();
WC()->session->save_data();
echo "SID=$key KEY=$cart_key PRODUCT={$product->get_id()} QTY=" . WC()->cart->get_cart_item($cart_key)['quantity'] . "\n";

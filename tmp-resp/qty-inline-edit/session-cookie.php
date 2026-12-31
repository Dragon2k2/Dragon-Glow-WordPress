<?php
require 'C:/xampp/htdocs/wordpress-6.8.3-vi/wordpress/wp-load.php';
global $wpdb;
$row = $wpdb->get_row("SELECT session_key, session_expiry FROM {$wpdb->prefix}woocommerce_sessions WHERE session_key = 't_c3d27d44ecc5284fc5ab9e948588c0'", ARRAY_A);
$exp = (int) $row['session_expiry'];
$msg = $row['session_key'] . '|' . $exp;
$hash = hash_hmac('md5', $msg, wp_hash($msg));
echo 'COOKIE=' . $msg . '|' . ($exp - 86400) . '|' . $hash . "\n";

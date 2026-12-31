<?php
require 'C:/xampp/htdocs/wordpress-6.8.3-vi/wordpress/wp-load.php';
global $wpdb;
$rows = $wpdb->get_results("SELECT session_key, LENGTH(session_value) AS len, LEFT(session_value, 200) AS v FROM {$wpdb->prefix}woocommerce_sessions ORDER BY session_id DESC LIMIT 5");
foreach ($rows as $r) echo $r->session_key . ' len=' . $r->len . ' => ' . $r->v . "\n";

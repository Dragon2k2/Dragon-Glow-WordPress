<?php
require 'C:/xampp/htdocs/wordpress-6.8.3-vi/wordpress/wp-load.php';
global $wpdb;
$rows = $wpdb->get_results("SELECT option_name, LEFT(option_value, 120) AS v FROM {$wpdb->options} WHERE option_name LIKE '%session%' OR option_name LIKE '%cart%'");
foreach ($rows as $r) echo $r->option_name . ' => ' . $r->v . "\n";

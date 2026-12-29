<?php
if (PHP_SAPI !== 'cli') exit;
require 'C:/xampp/htdocs/wordpress-6.8.3-vi/wordpress/wp-load.php';
if (parse_url(home_url(), PHP_URL_HOST) !== 'localhost' || DB_NAME !== 'dg_local' || get_stylesheet() !== 'dragon-glow' || !class_exists('WooCommerce')) exit(1);
add_filter('pre_wp_mail', '__return_true');
add_filter('pre_http_request', static fn() => new WP_Error('offline'));
add_filter('woocommerce_webhook_should_deliver', '__return_false');
$login = $argv[2];
if (!preg_match('/^dg_layout_[a-f0-9]{12}$/D', $login)) exit(2);
if ($argv[1] === 'create') {
    $id = wp_insert_user(['user_login'=>$login, 'user_pass'=>trim(stream_get_contents(STDIN)), 'user_email'=>$login.'@example.invalid', 'role'=>'customer', 'display_name'=>'Avery Taylor', 'first_name'=>'Avery','last_name'=>'Taylor']);
    if (is_wp_error($id)) exit(3);
    update_user_meta($id, '_dg_layout_test', $login);
    $order = wc_create_order(['customer_id'=>$id, 'created_via'=>'dg-layout-test']);
    $order->set_total('1234.56');
    $order->save();
    echo get_stylesheet().' '.DG_VERSION.' WC '.WC_VERSION;
} elseif ($argv[1] === 'clean') {
    $user = get_user_by('login', $login);
    if (!$user || get_user_meta($user->ID, '_dg_layout_test', true) !== $login) exit(4);
    foreach (wc_get_orders(['customer_id'=>$user->ID]) as $order) {
        if ($order->get_created_via() === 'dg-layout-test') $order->delete(true);
    }
    require_once ABSPATH.'wp-admin/includes/user.php';
    if (!wp_delete_user($user->ID)) exit(5);
    echo 'Fixture removed';
}

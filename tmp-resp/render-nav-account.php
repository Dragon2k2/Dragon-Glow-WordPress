<?php
// Isolated verification harness; no WordPress database or live session required.
define('ABSPATH', __DIR__);
$theme = dirname(__DIR__) . '/wp-content/themes/dragon-glow';
function add_filter(...$args) {}
function wp_get_current_user() { return (object) ['ID' => 7, 'first_name' => getenv('DG_TEST_NAME') ?: 'Long', 'display_name' => 'Long', 'user_login' => 'long']; }
function dg_is_woocommerce_active() { return getenv('DG_TEST_WC') !== 'off'; }
function get_option($key) { return 42; }
function get_permalink($id) { return 'https://dragonglow.freehosting.dev/my-account/?dg_lang=de'; }
function remove_query_arg($key, $url) { return preg_replace('/\\?' . preg_quote($key, '/') . '=[^&]*/', '', $url); }
require $theme . '/inc/woocommerce/account/routing.php';
function get_edit_profile_url($id) { return 'https://dragonglow.freehosting.dev/wp-admin/profile.php'; }
function dg_language_url($url) { return $url === '' || str_contains($url, 'wp-admin') ? $url : $url . '?dg_lang=de'; }
function wp_logout_url($url) { return 'https://dragonglow.freehosting.dev/wp-login.php?action=logout&_wpnonce=test'; }
function home_url($path) { return 'https://dragonglow.freehosting.dev' . $path; }
function esc_html($value) { return htmlspecialchars($value, ENT_QUOTES, 'UTF-8'); }
function esc_attr($value) { return esc_html($value); }
function esc_url($value) { return esc_html($value); }
function __($value, $domain) { return $value; }
function esc_html_e($value, $domain) { echo esc_html($value); }
function add_action(...$args) {}
require $theme . '/inc/woocommerce/account/dashboard.php';
require $theme . '/inc/helpers/ui-components.php';
require $theme . '/template-parts/global/account-menu.php';

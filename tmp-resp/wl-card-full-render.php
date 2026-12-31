<?php
/**
 * Temporary local full-template renderer for one wishlist card.
 */
$_SERVER['HTTP_HOST']   = 'localhost';
$_SERVER['SERVER_NAME'] = 'localhost';
$lang                   = $argv[1] ?? 'en';
$_SERVER['REQUEST_URI'] = '/wordpress-6.8.3-vi/wordpress/wishlist/?dg_lang=' . $lang;
$_GET['dg_lang']        = $lang;
require 'C:/xampp/htdocs/wordpress-6.8.3-vi/wordpress/wp-load.php';

switch_to_locale('de' === $lang ? 'de_DE' : 'en_US');

$product = wc_get_product(44);
$product_id        = 44;
$has_hover         = false;
$is_simple         = true;
$button_text       = 'de' === $lang ? '✓ Hinzugefügt!' : '✓ Added!';
$dg_wl_cta_classes = 'dg-wishlist-card__cta wc-add-to-cart-btn is-added';

$item = [
    'id'           => 44,
    'name'         => $product ? $product->get_name() : 'Browluxe Define Brow Mascara',
    'permalink'    => $product ? $product->get_permalink() : home_url('/product/browluxe-define-brow-mascara/'),
    'image'        => $product ? wp_get_attachment_image_url($product->get_image_id(), 'full') : '',
    'image_hover'  => '',
    'badge'        => '',
    'on_sale'      => false,
    'discount_pct' => 0,
    'in_stock'     => true,
    'purchasable'  => true,
    'price_html'   => $product ? $product->get_price_html() : '<span class="woocommerce-Price-amount amount"><span class="woocommerce-Price-currencySymbol">$</span>32.00</span>',
    'review_count' => 0,
    'rating'       => 0,
    'category_name'=> 'Blush',
    'category_url' => home_url('/product-category/blush/'),
    'sale_price'   => 0,
    'regular_price'=> 32,
    'type'         => 'simple',
];

$dg_wl_items = [ $item ];

require get_template_directory() . '/page-templates/template-wishlist.php';

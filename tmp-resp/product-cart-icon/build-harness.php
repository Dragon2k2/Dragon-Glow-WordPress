<?php
/**
 * Build a harness page that mounts the REAL Add to Cart button markup and
 * links the REAL theme stylesheets from disk, so the icon can be measured in
 * a browser without deploying.
 *
 * Tokens from style.css are lifted verbatim into one :root block (Tailwind
 * utilities are not part of the button's styling, so they are not needed).
 *
 * Usage: php build-harness.php > harness.html
 */

$theme = __DIR__ . '/../../wp-content/themes/dragon-glow';
$style = file_get_contents( $theme . '/style.css' );

preg_match_all( '/^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/mi', $style, $m, PREG_SET_ORDER );
$tokens = ":root {\n";
foreach ( $m as $row ) {
	$tokens .= "  {$row[1]}: {$row[2]};\n";
}
$tokens .= "}\n";

// Real markup: WooCommerce core's simple-product button + the theme's Buy Now
// sibling, inside the theme's own #product-info form.cart wrapper.
echo <<<HTML
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>cart cta icon harness</title>
<link rel="stylesheet" href="../../wp-content/themes/dragon-glow/assets/css/material-symbols.css">
<link rel="stylesheet" href="../../wp-content/themes/dragon-glow/assets/css/single-product.css">
<style>
  body { margin: 0; padding: 24px; background: #fbf7f0; font-family: 'Plus Jakarta Sans', system-ui, sans-serif; }
{$tokens}
  .harness-wrap { max-width: 640px; }
</style>
</head>
<body>
<div class="harness-wrap">
  <div id="product-info">
    <form class="cart" method="post">
      <div class="quantity">
        <input class="qty" type="number" value="1">
      </div>
      <button type="submit" name="add-to-cart" value="43" class="single_add_to_cart_button button alt">Add to Cart</button>
      <button type="button" class="dg-buy-now-btn">
        <span class="material-symbols-outlined dg-buy-now-icon" aria-hidden="true">shopping_cart_checkout</span>
        <span class="dg-buy-now-label">Buy Now</span>
      </button>
    </form>
  </div>
</div>
</body>
</html>
HTML;

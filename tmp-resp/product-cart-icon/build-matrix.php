<?php
/**
 * Multi-viewport harness: one iframe per breakpoint.
 *
 * Media queries inside an iframe resolve against the IFRAME's width, so all
 * breakpoints can be measured in a single page evaluation instead of one
 * browser-emulation round trip each. Each iframe loads the real
 * material-symbols.css + single-product.css from disk.
 */

$theme      = __DIR__ . '/../../wp-content/themes/dragon-glow';
$style      = file_get_contents( $theme . '/style.css' );
$single_css = file_get_contents( $theme . '/assets/css/single-product.css' );

// Lift every :root token so var() resolves inside the frames.
preg_match_all( '/^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/mi', $style, $m, PREG_SET_ORDER );
$tokens = '';
foreach ( $m as $row ) {
	$tokens .= "\t{$row[1]}: {$row[2]};\n";
}

$widths = [ 320, 375, 390, 414, 640, 641, 768, 1023, 1024, 1280, 1440 ];
$frames = '';
foreach ( $widths as $w ) {
	$frames .= "<div class=\"frame\" data-vw=\"{$w}\">"
		. "<span class=\"cap\">{$w}px</span>"
		. "<iframe width=\"{$w}\" height=\"260\" srcdoc=\"" . htmlspecialchars(
			'<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">'
			. '<style>:root{' . $tokens . '}body{margin:0;padding:16px;background:#fbf7f0;'
			. "font-family:'Plus Jakarta Sans',system-ui,sans-serif;}"
			. '</style>'
			. '<link rel="stylesheet" href="../../wp-content/themes/dragon-glow/assets/css/material-symbols.css">'
			. '<link rel="stylesheet" href="../../wp-content/themes/dragon-glow/assets/css/single-product.css">'
			. '</head><body><div id="product-info"><form class="cart" method="post">'
			. '<div class="quantity"><input class="qty" type="number" value="1"></div>'
			. '<button type="submit" name="add-to-cart" value="43" '
			. 'class="single_add_to_cart_button button alt">Add to Cart</button>'
			. '<button type="button" class="dg-buy-now-btn">'
			. '<span class="material-symbols-outlined dg-buy-now-icon" aria-hidden="true">shopping_cart_checkout</span>'
			. '<span class="dg-buy-now-label">Buy Now</span></button>'
			. '</form></div></body></html>',
			ENT_QUOTES
		) . "\"></iframe></div>";
}

echo <<<HTML
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body { margin: 0; padding: 12px; background: #222; font: 12px system-ui; }
  .frame { display: inline-block; vertical-align: top; margin: 0 8px 8px 0; background: #fff; }
  .cap { display: block; color: #fff; padding: 3px 4px; font-weight: 700; }
  iframe { display: block; border: 0; }
</style>
</head>
<body>
{$frames}
</body>
</html>
HTML;

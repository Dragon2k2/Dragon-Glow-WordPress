<?php
/**
 * Build a standalone page that mounts the REAL drawer <ul> (rendered through
 * the theme's live filters) inside the drawer container, so the real CSS can
 * be measured in a browser.
 *
 * The token block is lifted verbatim from style.css (all primitive/semantic
 * custom properties), so `var()` resolves exactly as it does in the theme —
 * nothing is re-typed.
 *
 * Usage: php build-page.php <path> > page.html
 */

$path   = $argv[1] ?? '';
$drawer = shell_exec( 'php ' . escapeshellarg( __DIR__ . '/render-drawer.php' ) . ' ' . escapeshellarg( $path ) );

$theme = __DIR__ . '/../../wp-content/themes/dragon-glow';
$css   = file_get_contents( $theme . '/assets/css/header-nav.css' );
$style = file_get_contents( $theme . '/style.css' );

// Lift every custom property declaration from style.css into one :root block.
preg_match_all( '/^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/mi', $style, $m, PREG_SET_ORDER );
$tokens = ":root {\n";
foreach ( $m as $row ) {
	$tokens .= "  {$row[1]}: {$row[2]};\n";
}
$tokens .= "}\n";

// Minimal Material Symbols stub: the drawer icons are ::before glyphs, so a
// wrong font would change the icon colour measurement.
$html = <<<HTML
<!DOCTYPE html>
<html class="dg-js">
<head>
<meta charset="utf-8">
<title>drawer {$path}</title>
<style>
  body { margin: 0; background: #f7f4ee; font-family: system-ui, sans-serif; }
  /* Stand-in for the drawer shell so the list renders where it really does. */
  .dg-mobile-menu { width: 375px; background: #fff; }
{$tokens}
{$css}
</style>
</head>
<body>
<div class="dg-mobile-menu" id="dg-mobile-menu">
{$drawer}
</div>
</body>
</html>
HTML;

echo $html;

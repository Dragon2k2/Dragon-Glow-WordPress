<?php
/** Extract literal WordPress translation strings using PHP tokens. */
define('ABSPATH', __DIR__);
$root = dirname(__DIR__) . '/wp-content/themes/dragon-glow';
$catalog = array_replace(require $root . '/languages/de-DE.php', require $root . '/languages/de-DE-pages.php');
$all = [];
$functions = ['__'=>[0], '_e'=>[0], 'esc_html__'=>[0], 'esc_attr__'=>[0], 'esc_html_e'=>[0], 'esc_attr_e'=>[0], '_x'=>[0], '_ex'=>[0], 'esc_html_x'=>[0], 'esc_attr_x'=>[0], '_n'=>[0,1], '_nx'=>[0,1], '_n_noop'=>[0,1]];
foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root)) as $file) {
 if ($file->getExtension() !== 'php' || str_contains($file->getPathname(), DIRECTORY_SEPARATOR.'languages'.DIRECTORY_SEPARATOR)) continue;
 $tokens = token_get_all(file_get_contents($file->getPathname()));
 foreach ($tokens as $i=>$token) {
  if (!is_array($token) || $token[0] !== T_STRING || !isset($functions[$token[1]])) continue;
  $j=$i+1; while(isset($tokens[$j]) && is_array($tokens[$j]) && $tokens[$j][0]===T_WHITESPACE) $j++;
  if (($tokens[$j]??null)!=='(') continue;
  $argument=0; $depth=1;
  for($j++;isset($tokens[$j]) && $depth>0;$j++) {
   $t=$tokens[$j];
   if($t==='(') $depth++; if($t===')') $depth--; if($t===',' && $depth===1) $argument++;
   if(is_array($t)&&$t[0]===T_CONSTANT_ENCAPSED_STRING&&$depth===1&&in_array($argument,$functions[$token[1]],true)) {
    $text=eval('return '.$t[1].';');
    $all[$text][] = str_replace($root.'/', '', str_replace('\\','/',$file->getPathname()));
   }
  }
 }
}
$missing = array_diff_key($all,$catalog);
file_put_contents(__DIR__.'/translation-audit.json',json_encode($missing,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES));
echo 'Catalog: '.count($catalog).'; source strings: '.count($all).'; missing: '.count($missing).PHP_EOL;

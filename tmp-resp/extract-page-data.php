<?php
/** Inventory display literals in data files that predate gettext adoption. */
$root=dirname(__DIR__).'/wp-content/themes/dragon-glow/template-parts';
$keys=['badge','headline','body','cta_text','image_alt','text','heading','title','footnote','subtitle','source','description','name','label','time','price','link_text','cta_label','eyebrow'];
$result=[];
foreach(['sustainability','our-ingredients','shipping-returns'] as $group){
 $tokens=token_get_all(file_get_contents($root.'/'.$group.'/data-'.$group.'.php'));
 foreach($tokens as $i=>$t){
  if(!is_array($t)||$t[0]!==T_CONSTANT_ENCAPSED_STRING)continue;
  $key=eval('return '.$t[1].';');if(!in_array($key,$keys,true))continue;
  $j=$i+1;while(isset($tokens[$j])&&is_array($tokens[$j])&&$tokens[$j][0]===T_WHITESPACE)$j++;
  if(!is_array($tokens[$j]??null)||$tokens[$j][0]!==T_DOUBLE_ARROW)continue;
  $j++;while(isset($tokens[$j])&&is_array($tokens[$j])&&$tokens[$j][0]===T_WHITESPACE)$j++;
  if(is_array($tokens[$j]??null)&&$tokens[$j][0]===T_CONSTANT_ENCAPSED_STRING)$result[$group][]=eval('return '.$tokens[$j][1].';');
 }
 file_put_contents(__DIR__.'/strings-data--'.$group.'.json',json_encode(array_values(array_unique($result[$group])),JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES));
}

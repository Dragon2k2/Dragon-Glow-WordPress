<?php
/** Verify actual theme data and render representative page partials. */
define('ABSPATH',__DIR__);define('DG_DIR',dirname(__DIR__).'/wp-content/themes/dragon-glow');
$GLOBALS['filters']=[];
function add_filter($name,$callback,$priority=10,$args=1){$GLOBALS['filters'][$name][]=$callback;}
function add_action(...$args){}
function apply_filters($name,$value,...$args){foreach($GLOBALS['filters'][$name]??[] as $cb)$value=$cb($value,...$args);return $value;}
function is_admin(){return $GLOBALS['admin']??false;}function wp_doing_ajax(){return false;}
function __($text,$domain='dragon-glow'){return apply_filters('gettext',$text,$text,$domain);}
function esc_html($s){return htmlspecialchars((string)$s,ENT_QUOTES,'UTF-8');}function esc_attr($s){return esc_html($s);}function esc_url($s){return esc_attr($s);}
function esc_html__($s,$d){return esc_html(__($s,$d));}function esc_attr__($s,$d){return esc_attr(__($s,$d));}
function esc_html_e($s,$d){echo esc_html__($s,$d);}function esc_attr_e($s,$d){echo esc_attr__($s,$d);}function _e($s,$d){echo __($s,$d);}
function get_template_directory_uri(){return 'https://dragonglow.freehosting.dev/wp-content/themes/dragon-glow';}function get_theme_file_uri($s){return get_template_directory_uri().'/'.$s;}
function get_page_by_path($s){return (object)['ID'=>1];}function get_permalink($s){return home_url('/our-story/');}
function home_url($s='/'){return 'https://dragonglow.freehosting.dev'.$s;}
function get_theme_mod($key,$default=false){return apply_filters('theme_mod_'.$key,$default);}
function wp_kses_post($s){return $s;}function wp_kses($s,$a){return $s;}function wpautop($s){return '<p>'.$s.'</p>';}
function check($ok,$message){if(!$ok)throw new RuntimeException($message);echo 'PASS: '.$message.PHP_EOL;}
require DG_DIR.'/inc/language.php';
$_GET=['dg_lang'=>'de'];
$catalog=dg_german_catalog();
foreach($catalog as $source=>$target){
 preg_match_all('/%(?:\d+\$)?[-+0-9.]*[sdif]/',$source,$a);preg_match_all('/%(?:\d+\$)?[-+0-9.]*[sdif]/',$target,$b);
 if($a[0]!==$b[0])throw new RuntimeException('Placeholder mismatch: '.$source);
}
check(dg_language_ngettext('fallback','%d verified review','%d verified reviews',1,'dragon-glow')==='%d verifizierte Bewertung','singular');
check(dg_language_ngettext('fallback','%d verified review','%d verified reviews',2,'dragon-glow')==='%d verifizierte Bewertungen','plural');
check(dg_language_gettext_context('Home','Home','menu','dragon-glow')==='Startseite','context');
check(dg_language_gettext('Home','Home','unknown')==='Home','foreign text domain preserved');
check(dg_translate_german('<p>Home</p>')==='<p>Home</p>','no HTML substring replacement');
check(dg_language_display_data(['href'=>'/shop/','id'=>'water_drop'])===['href'=>'/shop/','id'=>'water_drop'],'URLs and identifiers preserved');
foreach(['our-story','sustainability','our-ingredients','shipping-returns','faq','help-center','careers','cookie-policy','privacy-policy','terms-of-service','accessibility-statement'] as $group){
 $file=DG_DIR.'/template-parts/'.$group.'/data-'.$group.'.php';
 require_once $file;
}
foreach(['dg_our_story_hero_data','dg_sustainability_data','dg_our_ingredients_data','dg_shipping_returns_data'] as $fn){
 $de=$fn();$_GET=['dg_lang'=>'en'];$en=$fn();$_GET=['dg_lang'=>'de'];check($de!==$en,$fn.' translates actual data');
}
$_GET=['dg_lang'=>'en'];check(__('Home')==='Home','English remains unchanged');$_GET=['dg_lang'=>'de'];
$GLOBALS['admin']=true;check(__('Home')==='Home','dashboard unaffected');$GLOBALS['admin']=false;
$css=file_get_contents(DG_DIR.'/style.css').file_get_contents(DG_DIR.'/assets/css/main.css').file_get_contents(DG_DIR.'/assets/css/our-story.css');
ob_start();
echo '<!doctype html><html lang="de-DE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'.$css.'</style></head><body><main>';
foreach(['hero','philosophy','alchemy','commitment'] as $part)require DG_DIR.'/template-parts/our-story/section-'.$part.'.php';
echo '</main></body></html>';
$html=ob_get_clean();file_put_contents(__DIR__.'/german-story-preview.html',$html);
check(str_contains($html,'Die Essenz der Ausstrahlung'),'German actual partial rendered');
echo 'ALL PASS: '.count($catalog).' catalog entries'.PHP_EOL;

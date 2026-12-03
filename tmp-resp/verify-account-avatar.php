<?php
// Validate auth guards and persistent avatar lookup without a live WP installation.
define( 'ABSPATH', __DIR__ );
class WP_User { public $ID = 7; }
class Avatar_Response extends RuntimeException { public $data; public function __construct($data, $code) { parent::__construct('', $code); $this->data=$data; } }
function add_filter(...$args) {}
function add_action(...$args) {}
function __( $text, ...$args ) { return $text; }
function is_user_logged_in() { return $GLOBALS['logged_in']; }
function check_ajax_referer(...$args) { if (!$GLOBALS['nonce']) { throw new Avatar_Response(null,403); } }
function get_current_user_id() { return 7; }
function current_user_can(...$args) { return $GLOBALS['allowed']; }
function wp_send_json_error($data,$code) { throw new Avatar_Response($data,$code); }
function get_user_meta(...$args) { return 22; }
function get_post_meta(...$args) { return $GLOBALS['owner']; }
function wp_get_attachment_image_url(...$args) { return 'https://example.test/avatar.webp'; }
require __DIR__ . '/../wp-content/themes/dragon-glow/inc/woocommerce/account/avatar.php';
foreach ([[false,true,true,401],[true,false,true,403],[true,true,false,403],[true,true,true,400]] as [$logged,$nonce,$allowed,$expected]) {
 $GLOBALS['logged_in']=$logged; $GLOBALS['nonce']=$nonce; $GLOBALS['allowed']=$allowed;
 try { dg_ajax_update_account_avatar(); throw new RuntimeException('Expected rejection'); }
 catch (Avatar_Response $response) { if($response->getCode()!==$expected) throw new RuntimeException('Wrong response'); }
 echo "PASS guard $expected\n";
}
$GLOBALS['owner']=7;
$args=dg_account_avatar_data(['url'=>'gravatar'],7);
if($args['url']!=='https://example.test/avatar.webp'||!$args['found_avatar']) throw new RuntimeException('Avatar not resolved');
$GLOBALS['owner']=8;
if(dg_account_avatar_data(['url'=>'gravatar'],7)['url']!=='gravatar') throw new RuntimeException('Wrong owner accepted');
if(dg_account_avatar_data(['url'=>'gravatar'],'unknown@example.test')['url']!=='gravatar') throw new RuntimeException('Fallback lost');
echo "PASS persisted ID lookup, owner isolation, Gravatar fallback\n";

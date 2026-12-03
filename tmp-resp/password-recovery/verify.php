<?php
/** Isolated contract checks and real-template fixtures; never sends mail or changes users. */
define('ABSPATH', __DIR__);
define('COOKIEHASH', 'fixture');
define('HOUR_IN_SECONDS', 3600);
define('MINUTE_IN_SECONDS', 60);
class WP_User { public $ID=42; public $user_login='fixture-user'; }
class WP_Error {
 private $errors=[];
 function __construct($code='', $message='') { if($code) $this->add($code,$message); }
 function add($c,$m){ $this->errors[$c][]=$m; }
 function get_error_codes(){return array_keys($this->errors);}
 function get_error_messages(){return array_merge([], ...array_values($this->errors));}
 function has_errors(){return !!$this->errors;}
}
class RedirectResult extends Exception {}
function is_wp_error($v){return $v instanceof WP_Error;}
function __($s,$d=''){return $s;}
function esc_html__($s,$d=''){return htmlspecialchars($s);}
function esc_attr__($s,$d=''){return htmlspecialchars($s);}
function esc_html_e($s,$d=''){echo esc_html__($s);}
function esc_attr_e($s,$d=''){echo esc_attr__($s);}
function esc_html($s){return htmlspecialchars($s);}
function esc_attr($s){return htmlspecialchars($s);}
function esc_url($s){return htmlspecialchars($s);}
function wp_unslash($s){return stripslashes($s);}
function sanitize_key($s){return preg_replace('/[^a-z0-9_-]/','',strtolower($s));}
function sanitize_text_field($s){return strip_tags($s);}
function add_action(...$a){}
function add_filter(...$a){}
function remove_filter(...$a){}
function apply_filters($n,$v){return $v;}
function do_action(...$a){}
function dg_is_woocommerce_active(){return true;}
function is_account_page(){return true;}
function dg_current_account_endpoint(){return '';}
function get_query_var($n){return 1;}
function dg_login_url(){return 'https://example.test/login/';}
function add_query_arg($k,$v,$url=null){if(is_array($k)){ $url=$v;$a=$k;}else{$a=[$k=>$v];}return $url.(str_contains($url,'?')?'&':'?').http_build_query($a);}
function nocache_headers(){}
function wp_verify_nonce($n,$a){return $n==='valid';}
function get_transient($k){return $GLOBALS['transients'][$k]??false;}
function set_transient($k,$v,$t){$GLOBALS['transients'][$k]=$v;}
function wp_salt($s){return 'fixture-salt';}
function retrieve_password($id){$GLOBALS['mail_calls']=($GLOBALS['mail_calls']??0)+1; return $GLOBALS['mail_result']??true;}
function wp_safe_redirect($url){throw new RedirectResult($url);}
function check_password_reset_key($k,$u){return $k==='valid-key' && $u==='fixture-user'?new WP_User():new WP_Error('expired_key','Expired');}
function reset_password($u,$p){$GLOBALS['reset_called']=true;}
function wp_parse_url($u,$c){return parse_url($u,$c);}
function is_ssl(){return true;}
function wp_nonce_field($a,$n){echo '<input type="hidden" name="'.esc_attr($n).'" value="fixture">';}
function wp_specialchars_decode($v,$f){return htmlspecialchars_decode($v,$f);}
function get_option($k){return 'Dragon Glow';}
function get_bloginfo($k){return 'Dragon Glow';}
function get_locale(){return 'en_US';}
function get_theme_file_path($path){return __DIR__.'/../../wp-content/themes/dragon-glow'.$path;}
function get_template_part($slug,$name=null,$args=[]){include __DIR__.'/../../wp-content/themes/dragon-glow/'.$slug.'.php';}
function is_email($v){return (bool) filter_var($v,FILTER_VALIDATE_EMAIL);}
function dg_brevo_get_api_key(){return !empty($GLOBALS['brevo_configured'])?'fixture-not-a-key':null;}
function dg_send_brevo_email($args){$GLOBALS['brevo_args']=$args;return dg_brevo_get_api_key() ? ($GLOBALS['brevo_result']??true) : false;}
require __DIR__.'/../../wp-content/themes/dragon-glow/inc/woocommerce/account/register-validation.php';
require __DIR__.'/../../wp-content/themes/dragon-glow/inc/woocommerce/account/password-recovery.php';
$checks=[];
function check($name,$pass){$GLOBALS['checks'][$name]=$pass;if(!$pass)throw new Exception('FAIL '.$name);}
function request_case($view,$post){$_GET=['auth'=>$view];$_POST=$post;$_SERVER['REQUEST_METHOD']='POST';$_SERVER['REMOTE_ADDR']='127.0.0.1';unset($GLOBALS['dg_password_recovery_feedback']);try{dg_password_recovery_dispatch();return dg_password_recovery_feedback();}catch(RedirectResult $e){return $e->getMessage();}}
$r=request_case('forgot-password',['dg_recovery_nonce'=>'bad','user_login'=>'fixture']);check('invalid nonce blocks mail',is_array($r)&&$r['error']!==''&&empty($GLOBALS['mail_calls']));
$r=request_case('forgot-password',['dg_recovery_nonce'=>'valid','user_login'=>'']);check('empty identifier rejected',is_array($r)&&$r['error']!=='');
$r=request_case('forgot-password',['dg_recovery_nonce'=>'valid','user_login'=>'known']);check('email success redirects after POST',is_string($r)&&str_contains($r,'check-email'));
$GLOBALS['mail_result']=new WP_Error('invalidcombo','Unknown');$r=request_case('forgot-password',['dg_recovery_nonce'=>'valid','user_login'=>'unknown']);check('unknown account has identical confirmation',is_string($r)&&str_contains($r,'check-email'));
$GLOBALS['mail_result']=new WP_Error('retrieve_password_email_failure','No transport');$r=request_case('forgot-password',['dg_recovery_nonce'=>'valid','user_login'=>'mail-error']);check('transport failure offers retry',is_array($r)&&str_contains($r['error'],'could not send'));
$GLOBALS['mail_result']=true;
$before=$GLOBALS['mail_calls'];
for($i=0;$i<12;$i++){
 $r=request_case('forgot-password',['dg_recovery_nonce'=>'valid','user_login'=>'repeated-account']);
 check('repeated request '.($i+1).' reaches confirmation',is_string($r)&&str_contains($r,'check-email'));
}
check('all repeated requests reach WordPress recovery',$GLOBALS['mail_calls']===$before+12);
check('recipient survives redirect',dg_password_recovery_recipient()==='repeated-account');
$before=$GLOBALS['mail_calls'];
$r=request_case('check-email',['dg_recovery_nonce'=>'bad']);check('resend rejects invalid nonce',$GLOBALS['mail_calls']===$before&&is_array($r));
$r=request_case('check-email',['dg_recovery_nonce'=>'valid']);check('resend invokes core and redirects',is_string($r)&&str_contains($r,'resent=1')&&$GLOBALS['mail_calls']===$before+1);
$GLOBALS['mail_result']=new WP_Error('retrieve_password_email_failure','No transport');
$r=request_case('check-email',['dg_recovery_nonce'=>'valid']);check('resend failure shows error',is_array($r)&&str_contains($r['error'],'could not send'));
$GLOBALS['mail_result']=true;
$_COOKIE['dg_recovery_recipient_'.COOKIEHASH].='tampered';$before=$GLOBALS['mail_calls'];
$r=request_case('check-email',['dg_recovery_nonce'=>'valid']);check('tampered recipient blocks resend',is_array($r)&&$GLOBALS['mail_calls']===$before);
unset($_COOKIE['dg_recovery_recipient_'.COOKIEHASH]);
$r=request_case('check-email',['dg_recovery_nonce'=>'valid']);check('missing recipient blocks resend',is_array($r)&&$GLOBALS['mail_calls']===$before);
$_COOKIE=[];$r=request_case('reset-password',['dg_recovery_nonce'=>'valid','password_1'=>'Strong!Password123','password_2'=>'Strong!Password123']);check('missing key cannot reset',is_array($r)&&$r['error']!==''&&empty($GLOBALS['reset_called']));
$_COOKIE[dg_password_recovery_cookie_name()]='fixture-user:valid-key';$r=request_case('reset-password',['dg_recovery_nonce'=>'valid','password_1'=>'Strong!Password123','password_2'=>'different']);check('mismatched passwords rejected',is_array($r)&&str_contains($r['error'],'do not match'));
$r=request_case('reset-password',['dg_recovery_nonce'=>'valid','password_1'=>'weak','password_2'=>'weak']);check('registration strength policy enforced',is_array($r)&&str_contains($r['error'],'12 characters'));
$r=request_case('reset-password',['dg_recovery_nonce'=>'valid','password_1'=>'Strong!Password123','password_2'=>'Strong!Password123']);check('valid reset uses core and redirects',is_string($r)&&str_contains($r,'reset-complete')&&!empty($GLOBALS['reset_called']));check('reset clears cookie',!isset($_COOKIE[dg_password_recovery_cookie_name()]));
$email=dg_password_recovery_email('', 'valid-key','fixture-user',new WP_User());check('email points at branded reset form',str_contains($email,'auth=reset-password')&&str_contains($email,'key=valid-key'));
foreach(['forgot-password','check-email','reset-password','reset-complete','invalid'] as $view){$_GET=['auth'=>$view==='invalid'?'reset-password':$view];$_COOKIE=$view==='reset-password'?[dg_password_recovery_cookie_name()=>'fixture-user:valid-key']:[];unset($GLOBALS['dg_password_recovery_feedback']);if($view==='check-email')dg_password_recovery_remember('fixture-user');$args=dg_password_recovery_data();ob_start();include __DIR__.'/../../wp-content/themes/dragon-glow/template-parts/account/section-password-recovery.php';$html=ob_get_clean();file_put_contents(__DIR__.'/'.$view.'.html',$html);}
$mail=['to'=>'fixture@example.test','subject'=>'Reset','message'=>"Reset link\nhttps://example.test/?key=fixture"];
check('unconfigured Brevo fails without mail fallback',false===dg_password_recovery_transport(null,$mail));
check('invalid recipient cannot fall back',false===dg_password_recovery_transport(null,['to'=>'invalid','subject'=>'Reset','message'=>'Reset']));
$GLOBALS['brevo_configured']=true;
check('configured Brevo accepts recovery mail',true===dg_password_recovery_transport(null,$mail));
check('Brevo receives recipient and reset link',$GLOBALS['brevo_args']['to_email']===$mail['to']&&str_contains($GLOBALS['brevo_args']['html_body'],'key=fixture'));
$html_mail=dg_password_recovery_email_html(['to'=>'fixture@example.test','subject'=>'Reset','message'=>'plain'], 'preview-key', '<Fixture & User>', new WP_User());
check('email embeds dedicated CSS without inline attributes',str_contains($html_mail['message'],'.dg-reset-email__button {')&&!preg_match('/\sstyle\s*=/i',$html_mail['message']));
check('HTML email keeps subject and recipient',$html_mail['subject']==='Reset'&&$html_mail['to']==='fixture@example.test');
check('HTML email escapes username',str_contains($html_mail['message'],'&lt;Fixture &amp; User&gt;')&&!str_contains($html_mail['message'],'<Fixture & User>'));
check('HTML email has CTA and fallback',substr_count($html_mail['message'],'href=')===2&&str_contains($html_mail['message'],'key=preview-key'));
check('HTML reaches Brevo without escaping',dg_password_recovery_transport(null,$html_mail)&&$GLOBALS['brevo_args']['html_body']===$html_mail['message']);
file_put_contents(__DIR__.'/email-preview.html',$html_mail['message']);
$GLOBALS['brevo_result']=false;
check('Brevo failure remains failure',false===dg_password_recovery_transport(null,$mail));
check('other mail plugin short circuit preserved',true===dg_password_recovery_transport(true,$mail));
echo json_encode(['checks'=>$checks,'all_pass'=>!in_array(false,$checks,true)],JSON_PRETTY_PRINT).PHP_EOL;

const {chromium}=require('playwright');
const {baseURL,openPage}=require('./lib/target.cjs');
const assert=require('node:assert/strict');
if(new URL(baseURL).hostname!=='localhost') throw Error('Local only');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {
 const {page}=await openPage(browser,{path:'/'});
 page.setDefaultTimeout(5000);
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 const row='<div class="dg-review__shipping"><span>Coupon: glow20</span><span>-$10 <a role="button" href="?remove_coupon=glow20" class="woocommerce-remove-coupon" data-coupon="glow20">[Remove]</a></span></div>';
 const review=(coupon)=>`<div class="woocommerce-checkout-review-order-table dg-review-order"><div class="dg-review__totals">${coupon?row:''}<input id="dg-coupon-code"><button type="button" class="dg-promo-apply-btn">Apply</button><div id="dg-coupon-notice" role="status"></div><div class="dg-review__total"><span>Total</span><span>${coupon?'$90':'$100'}</span></div></div></div>`;
 await page.setContent(`<form class="checkout woocommerce-checkout"><div class="woocommerce-checkout-review-order">${review(true)}</div></form>`);
 await page.addStyleTag({path:'wp-content/themes/dragon-glow/style.css'});
 await page.addStyleTag({path:'wp-content/themes/dragon-glow/assets/css/checkout-page.css'});
 await page.addScriptTag({url:baseURL+'/wp-includes/js/jquery/jquery.min.js'});
 await page.evaluate(()=>{
 window.wc_checkout_params={is_checkout:'0',option_guest_checkout:'yes',remove_coupon_nonce:'fixture',wc_ajax_url:'/?wc-ajax=%%endpoint%%'};
 window.dgCheckoutSelection={i18n:{network:'Network error',processing:'Processing…'}};
 window.wc={customPlaceOrderButton:{__getForm:()=>jQuery('form.checkout'),__cleanup(){},__maybeShow(){},__maybeHideDefaultButtonOnInit(){}}};
 jQuery.blockUI={defaults:{overlayCSS:{}}};jQuery.fn.block=jQuery.fn.unblock=function(){return this};
 });
 let mode='network',calls=0,updates=0;
 await page.route('**/*wc-ajax=*',async route=>{
  if(route.request().url().includes('remove_coupon')){
   calls++;await new Promise(resolve=>setTimeout(resolve,350));
   if(mode==='network')return route.abort();
   return route.fulfill({contentType:'text/html',body:mode==='reject'?'<ul class="woocommerce-error"><li>Rejected</li></ul>':'<div class="woocommerce-message">Removed</div>'});
  }
  updates++;await new Promise(resolve=>setTimeout(resolve,350));
  return route.fulfill({json:{result:'success',fragments:{'.woocommerce-checkout-review-order-table':review(mode!=='ok')}}});
 });
 await page.addScriptTag({path:'tmp-local/wc/woocommerce/assets/js/frontend/checkout.js'});
 await page.addScriptTag({path:'wp-content/themes/dragon-glow/assets/js/checkout.js'});
 await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
 await page.evaluate(()=>new Promise(resolve=>jQuery(()=>resolve(true))));
 const x=page.locator('.woocommerce-remove-coupon');
 for(mode of ['network','reject','ok']){
  await page.setViewportSize({width:{network:640,reject:768,ok:1024}[mode],height:900});
  if(mode==='network')await x.click();else await x.press(mode==='ok'?'Space':'Enter');
  console.log(mode,'immediate hidden',await x.isHidden(),'requests',calls);
  assert(await x.isHidden());assert(await page.locator('.dg-promo-apply-btn').isDisabled());
  assert(await page.evaluate(()=>!document.querySelector('form').dispatchEvent(new Event('submit',{cancelable:true}))));
  await page.evaluate(html=>{
   document.querySelector('.dg-review-order').outerHTML=html;
   jQuery(document.body).trigger('updated_checkout',[{fragments:{'.woocommerce-checkout-review-order-table':html}}]);
   document.querySelector('.woocommerce-remove-coupon').click();
  },review(true));
  assert(await x.isHidden());
  assert.equal(await page.evaluate(()=>jQuery('form.checkout').triggerHandler('checkout_place_order')),false);
  assert.equal(await page.locator('#dg-coupon-notice').textContent(),'');
  if(mode==='ok'){
   await page.waitForResponse(r=>r.url().includes('remove_coupon'));assert(await x.isHidden());
   await x.waitFor({state:'detached'});assert.equal(await page.locator('.dg-review__total span:last-child').innerText(),'$100');
  }else {await x.waitFor({state:'visible'});assert(await page.locator('#dg-coupon-notice').innerText());}
  assert(await page.locator('.dg-promo-apply-btn').isEnabled());
 }
 console.log({calls,updates,errors});assert.equal(calls,3);assert.equal(updates,1);assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();
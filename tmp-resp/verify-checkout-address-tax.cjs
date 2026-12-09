const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({channel:'chrome',headless:true});
 try {
  const page = await browser.newPage();
  page.on('pageerror', e => console.error('PAGE ERROR:', e.message));
  const base = 'http://127.0.0.1:9414';
  const jquery = await (await page.request.get(base + '/wp-includes/js/jquery/jquery.min.js')).text();
  const core = await (await page.request.get(base + '/wp-content/plugins/woocommerce/assets/js/frontend/checkout.js')).text();
  for (const width of [640,768,1024]) {
   await page.setViewportSize({width,height:900});
   await page.setContent(`<form class="checkout woocommerce-checkout"><div><p class="address-field validate-required"><input id="billing_address_1" class="input-text" value=""></p><p class="address-field"><select id="billing_country"><option>US</option><option>DE</option></select></p><p class="address-field"><select id="billing_state"><option value="">Select</option><option>CA</option><option>NY</option></select></p></div><div class="woocommerce-checkout-review-order-table">Old tax</div></form>`);
   await page.addScriptTag({content:jquery});
   await page.evaluate(() => {
    window.wc_checkout_params={is_checkout:'1',option_guest_checkout:'yes',update_order_review_nonce:'fixture',wc_ajax_url:'/?wc-ajax=%%endpoint%%'};
    window.wc={customPlaceOrderButton:{__getForm:()=>jQuery('form.checkout'),__cleanup(){},__maybeShow(){},__maybeHideDefaultButtonOnInit(){}}};
    jQuery.blockUI={defaults:{overlayCSS:{}}};
    jQuery.fn.block=jQuery.fn.unblock=function(){return this;};
    window.calls=[];window.aborted=0;
    jQuery.ajax=options=>{
     const deferred=jQuery.Deferred();
     const data=options.data;window.calls.push(data);
     const timer=setTimeout(()=>{const tax=data.country==='DE'?'19.00':data.state==='NY'?'8.00':'7.00';options.success({result:'success',fragments:{'.woocommerce-checkout-review-order-table':`<div class="woocommerce-checkout-review-order-table">${tax}</div>`}});deferred.resolve();},100);
     deferred.abort=()=>{clearTimeout(timer);window.aborted++;};return deferred;
    };
   });
   await page.addScriptTag({content:core});
   let theme = fs.readFileSync('wp-content/themes/dragon-glow/assets/js/checkout.js','utf8');
   if (process.env.DG_TAX_BASELINE) theme = theme.replace('        bindAddressTotals();', '');
   await page.addScriptTag({content:theme});
   await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
   await page.waitForTimeout(300);
   await page.evaluate(()=>{window.calls=[];jQuery('#billing_country').val('DE').trigger('change');});
   await page.waitForTimeout(300);
   assert.equal(await page.locator('.woocommerce-checkout-review-order-table').textContent(),'19.00','Country must refresh tax despite empty required address');
   await page.evaluate(()=>{jQuery('#billing_country').val('US').trigger('change');jQuery('#billing_state').val('CA').trigger('change');});
   await page.waitForTimeout(300);
   assert.equal(await page.locator('.woocommerce-checkout-review-order-table').textContent(),'7.00');
   await page.evaluate(()=>jQuery('#billing_state').val('NY').trigger('change'));
   await page.waitForTimeout(300);
   assert.equal(await page.locator('.woocommerce-checkout-review-order-table').textContent(),'8.00');
   await page.evaluate(()=>jQuery('#billing_country').val('DE').trigger('change'));
   await page.waitForTimeout(40);
   await page.evaluate(()=>{jQuery('#billing_country').val('US').trigger('change');jQuery('#billing_state').val('CA').trigger('change');});
   await page.waitForTimeout(300);
   assert.equal(await page.locator('.woocommerce-checkout-review-order-table').textContent(),'7.00');
   assert.ok(await page.evaluate(()=>window.aborted>0));
   console.log('PASS',width,'country/state with incomplete address; rapid changes keep latest result (real WC checkout.js, simulated tax response)');
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

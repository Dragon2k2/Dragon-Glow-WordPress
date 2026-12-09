const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
 const page=await browser.newPage();
 const jquery=await(await page.request.get('https://code.jquery.com/jquery-3.7.1.min.js')).text();
 for(const width of [640,768,1024]){
  await page.setViewportSize({width,height:900});
  await page.setContent(`<form class="checkout"><div class="woocommerce-billing-fields"><select name="billing_country" id="billing_country"><option>US</option><option>DE</option></select><input name="billing_state" value="CA"><input name="billing_postcode" value="90210"><button type="button" data-dg-save-billing><span data-dg-save-label>Save</span></button></div><aside class="dg-checkout-summary"></aside></form>`);
  await page.addScriptTag({content:jquery});
  await page.evaluate(()=>{
   window.fail=false;window.countries=[];
   window.dgCheckoutSelection={saveUrl:'/save',saveNonce:'fixture',i18n:{}};
   window.fetch=async()=>{if(!document.querySelector('.dg-checkout-summary.is-saving-billing'))throw new Error('Save overlay missing');await new Promise(r=>setTimeout(r,40));return {ok:!window.fail,json:async()=>({success:!window.fail,data:{message:'Result'}})};};
   jQuery.ajaxTransport('+*',options=>({send(headers,complete){window.countries.push(new URLSearchParams(options.data).get('country'));complete(200,'OK',{text:'{}'},'Content-Type: application/json');setTimeout(()=>jQuery(document.body).trigger('updated_checkout'),0);},abort(){}}));
   jQuery(document.body).on('update_checkout',()=>jQuery.ajax({url:'https://fixture.test/?wc-ajax=update_order_review',type:'POST',data:{country:jQuery('#billing_country').val(),post_data:jQuery('form').serialize()}}));
  });
  await page.addScriptTag({content:fs.readFileSync('wp-content/themes/dragon-glow/assets/js/lib/toast.js','utf8')});
  await page.addScriptTag({content:fs.readFileSync('wp-content/themes/dragon-glow/assets/js/checkout.js','utf8')});
  await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
  await page.evaluate(()=>{jQuery('#billing_country').val('DE').trigger('change');jQuery(document.body).trigger('update_checkout');});
  assert.equal(await page.locator('.dg-checkout-summary.is-saving-billing').count(),0,'Country selection must not show overlay');
  assert.equal(await page.evaluate(()=>window.countries.at(-1)),'US','Unsaved address must not affect core AJAX');
  await page.locator('[data-dg-save-billing]').click();await page.waitForFunction(()=>window.countries.at(-1)==='DE');
  await page.waitForFunction(()=>!document.querySelector('.dg-checkout-summary.is-saving-billing'));
  await page.evaluate(()=>{window.fail=true;jQuery('#billing_country').val('US').trigger('change');});
  await page.locator('[data-dg-save-billing]').click();await page.waitForFunction(()=>document.querySelector('.dg-toast[data-tone="error"]'));
  await page.evaluate(()=>jQuery(document.body).trigger('update_checkout'));
  assert.equal(await page.evaluate(()=>window.countries.at(-1)),'DE','Failed save must not commit edited address');
  console.log('PASS',width,'unsaved billing ignored, successful save commits, failed save keeps committed country');
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});

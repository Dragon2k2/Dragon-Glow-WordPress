const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
 const page=await browser.newPage();
 let css=fs.readFileSync('wp-content/themes/dragon-glow/assets/css/checkout-page.css','utf8');
 if(process.env.DG_OVERLAY_BASELINE) css=css.replace(/\.woocommerce-checkout \.dg-review-order > \.blockUI\s*\{[^}]*\}/,'');
 for(const width of [390,640,768,1024]){
  await page.setViewportSize({width,height:900});
  await page.setContent(`<style>${css}</style><form class="woocommerce-checkout"><div class="dg-review-order" style="position:relative;width:250px;height:200px"><div class="dg-review-tax">Tax $19.00</div><div class="blockUI blockOverlay" style="position:absolute;inset:0;background:white;opacity:0.6"></div><div class="blockUI blockMsg" style="opacity:1"></div></div><div id="payment"><div class="blockUI blockOverlay" style="opacity:0.6"></div></div><div class="blockUI blockOverlay form-guard" style="opacity:0.6"></div></form>`);
  assert.equal(await page.locator('.dg-review-order > .blockOverlay').evaluate(e=>getComputedStyle(e).opacity),'0');
  assert.equal(await page.locator('.dg-review-order > .blockMsg').evaluate(e=>getComputedStyle(e).opacity),'0');
  assert.equal(await page.locator('#payment > .blockOverlay').evaluate(e=>getComputedStyle(e).opacity),'0.6');
  assert.equal(await page.locator('.form-guard').evaluate(e=>getComputedStyle(e).opacity),'0.6');
  assert.equal(await page.locator('.dg-review-order > .blockOverlay').evaluate(e=>getComputedStyle(e).pointerEvents),'auto');
  console.log('PASS',width,'summary overlay invisible; interaction guard and payment/form overlays unchanged');
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});

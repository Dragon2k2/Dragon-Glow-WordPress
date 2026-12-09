const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
 const page=await browser.newPage();
 const template=fs.readFileSync('wp-content/themes/dragon-glow/woocommerce/checkout/review-order.php','utf8');
 // Inspect the actual template's HTML structure; PHP rendering is not available in this fixture.
 const markup=template.replace(/<\?php[\s\S]*?\?>/g,'');
 for(const width of [640,768,1024]){
  await page.setViewportSize({width,height:900});
  await page.setContent(`<form class="checkout"><aside>${markup}<button id="place_order">Place order</button></aside></form>`);
  assert.equal(await page.locator('.woocommerce-checkout-review-order-table').count(),1,'WC fragment replacement target must exist exactly once');
  assert.equal(await page.locator('.woocommerce-checkout-review-order-table .dg-review-tax').count()>0,true,'Tax must be inside refreshed fragment');
  assert.equal(await page.locator('.woocommerce-checkout-review-order-table #place_order').count(),0,'Place order must remain outside fragment');
  await page.evaluate(()=>{for(const tax of ['19.00','8.00','7.00']){const current=document.querySelector('.woocommerce-checkout-review-order-table');const replacement=current.cloneNode(true);replacement.querySelector('.dg-review-tax').textContent=tax;current.replaceWith(replacement);}});
  assert.equal(await page.locator('.woocommerce-checkout-review-order-table').count(),1);
  assert.equal(await page.locator('.dg-review-tax').first().textContent(),'7.00');
  assert.equal(await page.locator('#place_order').count(),1);
  console.log('PASS',width,'actual template fragment contains taxes; repeated replacements preserve one summary and place-order button');
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});

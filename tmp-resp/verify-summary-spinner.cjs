const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
 const page=await browser.newPage();
 const css=fs.readFileSync('wp-content/themes/dragon-glow/style.css','utf8')+fs.readFileSync('wp-content/themes/dragon-glow/assets/css/checkout-page.css','utf8');
 for(const width of [390,640,768,1024]){
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width,height:900});
  await page.setContent(`<style>${css}</style><aside class="dg-checkout-summary" style="position:sticky;top:24px;width:280px;height:400px;border-radius:24px"><h2>Order Summary</h2><p>Tax $19.00</p></aside>`);
  const measure=()=>page.locator('aside').evaluate(e=>{const s=getComputedStyle(e,'::before');const a=getComputedStyle(e,'::after');return{content:s.content,animation:s.animationName,width:s.width,top:s.top,left:s.left,z:s.zIndex,overlayZ:a.zIndex,overlay:a.backgroundColor};});
  assert.equal((await measure()).content,'none');
  await page.locator('aside').evaluate(e=>e.classList.add('is-saving-billing'));
  const active=await measure();assert.equal(active.animation,'dg-checkout-summary-spin');assert.equal(active.width,'32px');assert.equal(active.top,'200px');assert.equal(active.left,'140px');assert.ok(+active.z>+active.overlayZ);
  await page.emulateMedia({reducedMotion:'reduce'});assert.equal((await measure()).animation,'none');
  await page.locator('aside').evaluate(e=>e.classList.remove('is-saving-billing'));assert.equal((await measure()).content,'none');
  console.log('PASS',width,'spinner centered above overlay; idle/finished hidden; reduced motion respected');
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});

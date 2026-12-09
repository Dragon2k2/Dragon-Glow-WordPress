const {chromium}=require('playwright');
const fs=require('fs');
const assert=require('assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage();
 try {
 for(const lang of ['de','en']) {
  await page.goto('https://dragonglow.freehosting.dev/shop/?dg_lang='+lang,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#dg-shop-hero .btn-luxury--filled')).paddingLeft==='40px');
  await page.evaluate(()=>document.fonts.ready);
  for(const width of [320,360,390,414,639,640,768,1024,1440]) {
   await page.setViewportSize({width,height:850});
   await page.waitForTimeout(600);
   const measure=()=>page.evaluate(()=>{
    const el=document.querySelector('#dg-shop-hero .btn-luxury--filled'),s=getComputedStyle(el),r=el.getBoundingClientRect();
    const range=document.createRange();range.selectNodeContents(el);
    const lines=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
    return {font:s.fontSize,padding:s.paddingLeft,spacing:s.letterSpacing,token:s.getPropertyValue('--shop-hero-de-cta-mobile-padding-inline'),whiteSpace:s.whiteSpace,lines:lines.length,left:r.left,right:r.right,width:r.width,overflow:el.scrollWidth-el.clientWidth};
   });
   const before=await measure();
   const css=fs.readFileSync('wp-content/themes/dragon-glow/assets/css/shop.css','utf8');
   const tokens=fs.readFileSync('wp-content/themes/dragon-glow/style.css','utf8').match(/--shop-hero-de-[^;]+;/g)||[];
   const style=await page.addStyleTag({content:':root{'+tokens.join('')+'}\n'+css});
   await page.waitForTimeout(600);
   const after=await measure();
   console.log(JSON.stringify({lang,width,before,after}));
   if(lang==='de'&&width<640) {
    assert.equal(after.lines,1,'German mobile CTA must fit on one line');
    assert(after.left>=19&&after.right<=width-19,'CTA must preserve mobile gutters');
    assert(after.overflow<=1,'CTA must not overflow');
   } else assert.deepEqual(after,before,'English and tablet/desktop must stay identical');
   if(lang==='de'&&width===320) {await page.locator('#dg-shop-hero .btn-luxury--filled').scrollIntoViewIfNeeded();await page.screenshot({path:'tmp-resp/shop-de-cta-320.png'});}
   await style.evaluate(el=>el.remove());
  }
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

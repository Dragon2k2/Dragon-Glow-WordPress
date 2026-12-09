const { chromium } = require('playwright');
const fs = require('fs');
const assert = require('assert/strict');
(async () => {
 const browser = await chromium.launch({headless:true,channel:'chrome'});
 const page = await browser.newPage();
 try {
  for (const lang of ['de','en']) {
   await page.goto('https://dragonglow.freehosting.dev/shop/?dg_lang='+lang, {waitUntil:'domcontentloaded'});
   await page.waitForFunction(() => getComputedStyle(document.querySelector('#dg-shop-hero h1')).fontSize === '64px');
   await page.evaluate(() => document.fonts.ready);
   const measure = () => page.evaluate(() => {
    const h=document.querySelector('#dg-shop-hero h1'), i=h.querySelector('i'), r=i.getBoundingClientRect(), box=h.getBoundingClientRect();
    return {font:getComputedStyle(h).fontSize,left:r.left,right:r.right,headingRight:box.right,overflow:r.right-box.right};
   });
   for(const width of [320,360,390,414,639,640,768,1024,1440]) {
    await page.setViewportSize({width,height:850});
    const before=await measure();
    const css=fs.readFileSync('wp-content/themes/dragon-glow/assets/css/shop.css','utf8');
    const tokens=fs.readFileSync('wp-content/themes/dragon-glow/style.css','utf8').match(/--shop-hero-de-title-mobile-size:[^;]+;/g)||[];
    const style=await page.addStyleTag({content:':root {'+tokens.join('')+'}\n'+css});
    const after=await measure();
    if(lang==='de' && width<640) assert(after.overflow<=0.5, `German ${width}: word overflows by ${after.overflow}px`);
    else assert.equal(after.font,before.font,`${lang} ${width}: unchanged font`);
    console.log(JSON.stringify({lang,width,before,after}));
    if(lang==='de' && width===320) await page.screenshot({path:'tmp-resp/shop-de-title-320.png'});
    await style.evaluate(el=>el.remove());
   }
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

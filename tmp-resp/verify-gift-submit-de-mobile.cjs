const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({channel:'chrome',headless:true});
 const page = await browser.newPage();
 await page.goto('https://dragonglow.freehosting.dev/gift-cards/?dg_lang=de',{waitUntil:'networkidle'});
 await page.locator('.dg-gift-submit').waitFor();
 await page.evaluate(() => document.fonts.ready);
 const measure = () => page.evaluate(() => {
  const b=document.querySelector('.dg-gift-submit'), l=b.querySelector('.dg-gift-submit-label'), a=b.querySelector('.dg-gift-submit-amount');
  const r=b.getBoundingClientRect(), lr=l.getBoundingClientRect(), ar=a.getBoundingClientRect(), s=getComputedStyle(b);
  return {height:r.height,width:r.width,font:s.fontSize,padding:s.padding,gap:s.gap,wrap:s.flexWrap,sameRow:Math.abs((lr.y+lr.height/2)-(ar.y+ar.height/2))<1,inside:lr.x>=r.x&&ar.right<=r.right,overflow:b.scrollWidth>b.clientWidth};
 });
 const css=fs.readFileSync('wp-content/themes/dragon-glow/assets/css/gift-cards.css','utf8');
 const tokens=fs.readFileSync('wp-content/themes/dragon-glow/style.css','utf8');
 const baseline={};
 for(const width of [320,640,768,1024,1440]){await page.setViewportSize({width,height:900});baseline[width]=await measure();}
 console.log('BEFORE',JSON.stringify(baseline));
 if(process.argv.includes('--baseline')){assert(!baseline[320].sameRow);await browser.close();return;}
 await page.addStyleTag({content:tokens});
 await page.addStyleTag({content:css});
 for(const width of [320,360,375,390,414,480,600,639,640,768,1024,1440]){
  await page.setViewportSize({width,height:900});const result=await measure();
  if(width<640){assert(result.sameRow&&result.inside&&!result.overflow&&result.height>=44,JSON.stringify({width,result}));}
  else {for(const key of ['height','width','font','padding','gap','wrap','sameRow'])assert.equal(result[key],baseline[width][key],`${width} ${key}`);}
  console.log('PASS DE',width,JSON.stringify(result));
 }
 await page.setViewportSize({width:320,height:900});
 await page.emulateMedia({reducedMotion:'reduce'});assert((await measure()).sameRow);
 await page.locator('.dg-gift-submit').screenshot({path:'tmp-resp/gift-submit-de-mobile-after.png'});
 await page.goto('https://dragonglow.freehosting.dev/gift-cards/?dg_lang=en',{waitUntil:'networkidle'});
 for(const width of [320,390,639,768,1440]){
  await page.setViewportSize({width,height:900});const before=await measure();
  const style=await page.addStyleTag({content:css});assert.deepEqual(await measure(),before,`English unchanged ${width}`);await style.evaluate(e=>e.remove());
  console.log('PASS EN',width);
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});

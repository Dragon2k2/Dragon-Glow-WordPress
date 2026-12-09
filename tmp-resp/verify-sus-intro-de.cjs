const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({reducedMotion:'reduce'});
 for(const lang of ['de','en']){
  await page.goto('https://dragonglow.freehosting.dev/sustainability/?dg_lang='+lang,{waitUntil:'domcontentloaded',timeout:60000});
  await page.evaluate(()=>document.fonts.ready);
  const widths=[320,360,390,414,640,767,768,1024,1440];
  async function measure(width){
   await page.setViewportSize({width,height:900});
   return page.locator('.dg-sus-intro-text').evaluate(el=>{
    const r=el.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(el);
    const rects=[...range.getClientRects()];
    return {text:el.textContent,lang:document.documentElement.lang,font:getComputedStyle(el).fontSize,left:r.left,right:r.right,width:r.width,textLeft:Math.min(...rects.map(r=>r.left)),textRight:Math.max(...rects.map(r=>r.right))};
   });
  }
  const before={};for(const w of widths)before[w]=await measure(w);
  console.log('BEFORE',lang,JSON.stringify(before[320]));
  await page.addStyleTag({content:fs.readFileSync('wp-content/themes/dragon-glow/style.css','utf8')});
  await page.addStyleTag({content:fs.readFileSync('wp-content/themes/dragon-glow/assets/css/sustainability.css','utf8')});
  for(const w of widths){
   const after=await measure(w);
   if(lang==='de'&&w<768){assert(after.textLeft>=after.left-1,'left gutter '+w);assert(after.textRight<=after.right+1,'right gutter '+w);}
   else assert.deepEqual(after,before[w],'unchanged '+lang+' '+w);
   console.log('PASS',lang,w,JSON.stringify(after));
  }
  if(lang==='de'){await page.setViewportSize({width:320,height:900});await page.locator('.dg-sus-intro-inner').screenshot({path:'tmp-resp/sus-intro-de-320.png'});}
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});

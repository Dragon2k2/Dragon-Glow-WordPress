const {chromium}=require('playwright');const fs=require('node:fs');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});const page=await browser.newPage({reducedMotion:'reduce'});
for(const lang of ['de','en']){await page.goto('https://dragonglow.freehosting.dev/careers/?dg_lang='+lang,{waitUntil:'domcontentloaded',timeout:60000});await page.evaluate(()=>document.fonts.ready);
const widths=[320,640,767,768,800,834,900,1023,1024,1280,1440];
async function measure(width){await page.setViewportSize({width,height:1000});return page.locator('.dg-careers-hero-title').evaluate(el=>{const r=el.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(el);const rects=[...range.getClientRects()];return{text:el.textContent,font:getComputedStyle(el).fontSize,left:r.left,right:r.right,width:r.width,textRight:Math.max(...rects.map(r=>r.right)),textLeft:Math.min(...rects.map(r=>r.left))};});}
const before={};for(const w of widths)before[w]=await measure(w);console.log('BEFORE',lang,JSON.stringify(before[768]));
await page.addStyleTag({content:fs.readFileSync('wp-content/themes/dragon-glow/style.css','utf8')});await page.addStyleTag({content:fs.readFileSync('wp-content/themes/dragon-glow/assets/css/careers.css','utf8')});
for(const w of widths){const after=await measure(w);if(lang==='de'&&w>=768&&w<1024){assert(after.textRight<=after.right+1,'text fits '+w);assert(after.textLeft>=after.left-1,'left fits '+w);assert(after.right<=w-23,'page gutter '+w);}else assert.deepEqual(after,before[w],'unchanged '+lang+' '+w);console.log('PASS',lang,w,JSON.stringify(after));}
if(lang==='de'){await page.setViewportSize({width:768,height:1000});await page.locator('.dg-careers-hero').screenshot({path:'tmp-resp/careers-title-de-tablet-768.png'});}}
await browser.close();})().catch(e=>{console.error(e);process.exit(1)});

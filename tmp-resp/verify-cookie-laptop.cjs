const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage();
 const theme=path.resolve('wp-content/themes/dragon-glow');
 await page.goto('https://dragonglow.freehosting.dev/cookie-policy/',{waitUntil:'networkidle'});
 await page.addStyleTag({content:fs.readFileSync(path.join(theme,'style.css'),'utf8')});
 const css=fs.readFileSync(path.join(theme,'assets/css/cookie-policy.css'),'utf8');
 const start=css.indexOf('/* Laptop: fit the table beside');
 const end=css.indexOf('/* Mobile: expose every field',start);
 const original=start<0?css:css.slice(0,start)+css.slice(end);
 const style=await page.addStyleTag({content:original});
 const measure=()=>page.evaluate(()=>{
  const wrap=document.querySelector('.dg-cookie-table-scroll'), table=wrap.querySelector('table');
  const singleLine=[...table.querySelectorAll('tbody .dg-cookie-table-name, thead .dg-cookie-table-col-provider, thead .dg-cookie-table-col-duration')].map(el=>{const range=document.createRange();range.selectNodeContents(el);const rects=[...range.getClientRects()].filter(r=>r.width>0);const cell=el.closest('th').getBoundingClientRect();return {text:el.textContent.trim(),lines:new Set(rects.map(r=>Math.round(r.top))).size,fits:rects.every(r=>r.left>=cell.left&&r.right<=cell.right)};});
  return {singleLine,wrapper:wrap.clientWidth,scroll:wrap.scrollWidth,overflow:document.documentElement.scrollWidth-innerWidth,cells:[...table.querySelectorAll('th,td')].map(el=>{const r=el.getBoundingClientRect();return {text:el.textContent.trim(),width:r.width,height:r.height,clipped:el.scrollWidth>el.clientWidth+1};}),badges:[...table.querySelectorAll('.dg-cookie-table-type')].map(el=>({clipped:el.scrollWidth>el.clientWidth+1})),rows:table.tBodies[0].rows.length};
 });
 const results=[];
 for(const width of [390,640,768,1023,1024,1100,1200,1279,1280,1440]){
  await page.setViewportSize({width,height:1000});
  await style.evaluate((el,css)=>el.textContent=css,original);
  const before=await measure();
  await style.evaluate((el,css)=>el.textContent=css,css);
  const after=await measure();
  if(width>=1024&&width<=1279){
   if(start>=0){assert(after.scroll<=after.wrapper+1,JSON.stringify({width,after}));assert.equal(after.overflow,0);assert(after.cells.every(c=>!c.clipped));assert(after.badges.every(c=>!c.clipped));assert.equal(after.rows,9);assert(after.singleLine.every(c=>c.lines===1&&c.fits),JSON.stringify(after.singleLine));}
   if(width===1024&&start>=0){await page.locator('.dg-cookie-table-scroll').scrollIntoViewIfNeeded();await page.screenshot({path:'tmp-resp/cookie-laptop-1024.png'});}
  }else assert.deepEqual(after,before,`Regression at ${width}`);
  results.push({width,beforeScroll:before.scroll,wrapper:after.wrapper,scroll:after.scroll,clipped:after.cells.filter(c=>c.clipped).map(c=>c.text),singleLine:after.singleLine.filter(c=>c.lines!==1||!c.fits)});
 }
 console.log(JSON.stringify({implemented:start>=0,results},null,2));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});

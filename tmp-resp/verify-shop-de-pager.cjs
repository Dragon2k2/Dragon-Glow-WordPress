const {chromium}=require('playwright');const fs=require('fs');const assert=require('assert/strict');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});const page=await browser.newPage();try{
for(const lang of ['de','en']) for(const suffix of ['', 'page/2/']){
await page.goto('https://dragonglow.freehosting.dev/shop/'+suffix+'?dg_lang='+lang,{waitUntil:'domcontentloaded'});
await page.waitForSelector('.dg-pager-btn');await page.waitForFunction(()=>getComputedStyle(document.querySelector('#dg-shop-pagination')).display==='flex');await page.evaluate(()=>{const root=document.querySelector('#dg-shop-pagination');root.firstElementChild.classList.add('dg-shop-pagination__row');root.querySelector('.dg-page-pill').parentElement.classList.add('dg-shop-pagination__numbers');return document.fonts.ready;});
for(const width of [320,360,390,480,639,640,768,1024,1440]){
await page.setViewportSize({width,height:800});await page.waitForTimeout(450);
const measure=()=>page.evaluate(()=>{const root=document.querySelector('#dg-shop-pagination'),prev=root.querySelector('.dg-pager-btn--prev').getBoundingClientRect(),next=root.querySelector('.dg-pager-btn--next').getBoundingClientRect();return {left:prev.left,right:innerWidth-next.right,y1:prev.y,y2:next.y,prevWidth:prev.width,nextWidth:next.width};});
const before=await measure();const css=fs.readFileSync('wp-content/themes/dragon-glow/assets/css/shop.css','utf8');const tokens=fs.readFileSync('wp-content/themes/dragon-glow/style.css','utf8').match(/--shop-pagination-de-mobile-gap:[^;]+;/g)||[];
const style=await page.addStyleTag({content:':root{'+tokens.join('')+'}\n'+css});await page.waitForTimeout(450);const after=await measure();console.log(JSON.stringify({lang,suffix,width,before,after}));
if(lang==='de'&&width<640){assert(after.left>=20&&after.right>=20,'Both pager buttons must keep at least 20px page gutters');assert.equal(after.y1,after.y2);assert.equal(after.prevWidth,before.prevWidth);assert.equal(after.nextWidth,before.nextWidth);}else assert.deepEqual(after,before);
if(lang==='de'&&!suffix&&width===320){await page.locator('#dg-shop-pagination').scrollIntoViewIfNeeded();await page.screenshot({path:'tmp-resp/shop-de-pager-320.png'});}await style.evaluate(el=>el.remove());
}}
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});

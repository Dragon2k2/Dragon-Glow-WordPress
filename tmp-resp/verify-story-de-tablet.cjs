const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const page=await browser.newPage();
 const css=fs.readFileSync('wp-content/themes/dragon-glow/assets/css/our-story.css','utf8');
 const block=css.slice(css.indexOf('/* Preserve room for long German headings'),css.indexOf('/* Alchemy section'));
 const token=fs.readFileSync('wp-content/themes/dragon-glow/style.css','utf8').match(/--story-commitment-padding-inline-de-tablet:[^;]+;/)[0];
 for(const lang of ['de','en']){
 await page.goto('https://dragonglow.freehosting.dev/our-story/?dg_lang='+lang,{waitUntil:'networkidle'});
 await page.evaluate(()=>document.fonts.ready);
 await page.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation:none!important;}'});
 const title=page.locator('h3').filter({hasText:lang==='de'?'Tierversuchsfrei':'Cruelty-Free'});
 await title.evaluate(e=>e.parentElement.classList.add('dg-story-commitment__tile--compact'));
 for(const width of [390,639,640,767,768,800,834,900,1023,1024,1280]){
 await page.setViewportSize({width,height:900});
 const measure=()=>title.evaluate(e=>{const p=e.parentElement,s=getComputedStyle(p),r=document.createRange();r.selectNodeContents(e);return{padding:s.padding,font:getComputedStyle(e).font,contentWidth:e.clientWidth,textWidth:r.getBoundingClientRect().width,cardWidth:p.getBoundingClientRect().width,fits:r.getBoundingClientRect().right<=p.getBoundingClientRect().right,lines:r.getClientRects().length};});
 const before=await measure();
 const style=await page.addStyleTag({content:':root{'+token+'}'+block});
 const after=await measure();
 if(lang==='de'&&width>=768&&width<1024){assert(after.fits,lang+' '+width);assert(after.textWidth<=after.contentWidth+1);assert.equal(after.font,before.font);}else assert.deepEqual(after,before);
 console.log(JSON.stringify({lang,width,before,after}));
 if(lang==='de'&&width===768){await title.evaluate(e=>e.parentElement.scrollIntoView({block:'center'}));await title.locator('..').screenshot({path:'tmp-resp/story-de-tablet-after.png'});}
 await style.evaluate(e=>e.remove());
 }
 }
 console.log('PASS: German tablet heading fits; other viewports and English unchanged.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

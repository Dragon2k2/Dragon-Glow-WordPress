const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({channel:'chrome',headless:true});
 try {
 const page = await browser.newPage();
 for (const lang of ['de','en']) {
 await page.goto('https://dragonglow.freehosting.dev/?dg_lang='+lang,{waitUntil:'networkidle'});
 await page.evaluate(()=>document.fonts.ready);
 await page.addStyleTag({content:'*,*::before,*::after {transition:none !important;animation:none !important;}'});
 const button=page.locator('a.btn-ghost').filter({hasText:lang==='de'?'Alle Produkte ansehen':'View All Products'});
 await button.evaluate(e=>e.classList.add('dg-home-favorites__view-all'));
 for (const width of [320,375,390,639,640,768,1024,1440]) {
 await page.setViewportSize({width,height:900});
 const measure=()=>button.evaluate(e=>{const icon=e.querySelector('span');const range=document.createRange();const text=[...e.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());range.selectNodeContents(text);const rects=[...range.getClientRects()].filter(r=>r.width>0);const i=icon.getBoundingClientRect();const r=e.getBoundingClientRect();return {display:getComputedStyle(e).display,width:r.width,height:r.height,textRects:rects.map(r=>({x:r.x,y:r.y,w:r.width,h:r.height})),icon:{x:i.x,y:i.y,w:i.width,h:i.height},sameRow:rects.length===1&&i.y<rects[0].bottom&&i.bottom>rects[0].top,fits:r.left>=0&&r.right<=innerWidth};});
 const before=await measure();
 const fs=require('node:fs');
 const css=fs.readFileSync('wp-content/themes/dragon-glow/assets/css/home.css','utf8');
 const block=css.slice(css.indexOf('/* Keep the longer German shop link'),css.indexOf('/* ═',css.indexOf('/* Keep the longer German shop link')));
 const token=fs.readFileSync('wp-content/themes/dragon-glow/style.css','utf8').match(/--home-view-all-padding-inline-de-mobile:[^;]+;/)[0];
 const style=await page.addStyleTag({content:':root{'+token+'}'+block});
 const after=await measure();
 if(lang==='de'&&width<640){assert(after.sameRow);assert(after.fits);}else {for(const key of ['display','width','height','sameRow','fits']) assert.deepEqual(after[key],before[key],`${lang} ${width} ${key}`);}
 console.log(JSON.stringify({lang,width,before,after}));
 await style.evaluate(e=>e.remove());
 }
 }
 console.log('PASS');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

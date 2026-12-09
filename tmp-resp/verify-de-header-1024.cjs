const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const theme = path.resolve(__dirname, '../wp-content/themes/dragon-glow');
(async () => {
 const browser = await chromium.launch({headless:true,channel:'chrome'});
 const page = await browser.newPage({viewport:{width:1024,height:800}});
 await page.goto('https://dragonglow.freehosting.dev/careers/?dg_lang=de', {waitUntil:'networkidle'});
 await page.evaluate(() => {
  const nav = document.querySelector('.header-nav');
  nav.classList.add('header-nav--logged-in');
  nav.querySelector('.dg-nav-container > .hidden').classList.add('dg-nav-primary');
  const auth = nav.querySelector('.dg-nav-auth-group');
  const language = auth.querySelector('.dg-language').outerHTML;
  auth.outerHTML = `<div class="dg-nav-actions flex items-center gap-3">${language}<a class="dg-nav-actions__link" href="#cart" aria-label="Warenkorb"><span class="material-symbols-outlined">shopping_bag</span></a><a class="dg-nav-actions__link" href="#wishlist" aria-label="Merkliste"><span class="material-symbols-outlined">favorite</span></a><details class="dg-nav-account"><summary class="dg-nav-account__trigger"><span class="dg-nav-account__avatar">L</span><span class="dg-nav-account__name">lo</span><span class="material-symbols-outlined dg-nav-account__chevron">expand_more</span></summary><div class="dg-nav-account__panel"><a class="dg-nav-account__item" href="#account">Übersicht</a></div></details><button class="dg-nav-toggle lg:hidden">menu</button></div>`;
 });
 await page.evaluate(() => document.fonts.ready);
 const measure = () => page.evaluate(() => {
  const selectors=['.header-nav','.dg-nav-brand-group','.dg-nav-primary','.dg-nav-actions','.dg-nav-brand__mark','.dg-nav-brand-name','.dg-nav-primary a span'];
  return selectors.map(s => { const e=document.querySelector(s),r=e.getBoundingClientRect(),c=getComputedStyle(e);return {s,x:r.x,y:r.y,w:r.width,h:r.height,font:c.fontSize,gap:c.gap}; });
 });
 const cases=[['de-DE',640],['de-DE',768],['de-DE',1023],['de-DE',1024],['de-DE',1025],['de-DE',1280],['de-DE',1440],['en-US',1024]];
 const css=fs.readFileSync(path.join(theme,'assets/css/header-nav.css'),'utf8').replace(/\r\n/g,'\n');
 await page.addStyleTag({content:fs.readFileSync(path.join(theme,'style.css'),'utf8')});
 await page.addStyleTag({content:css.replace(/\/\* German labels need extra room[\s\S]*?(?=\/\* =========================================\n   4b\.)/,'')});
 await page.evaluate(()=>document.querySelectorAll('link[href*="header-nav.css"]').forEach(e=>e.remove()));
 const before={};
 for (const [lang,width] of cases) {await page.setViewportSize({width,height:800});await page.evaluate(l=>document.documentElement.lang=l,lang);before[`${lang}-${width}`]=await measure();}
 await page.addStyleTag({content:fs.readFileSync(path.join(theme,'style.css'),'utf8')});
 await page.addStyleTag({content:fs.readFileSync(path.join(theme,'assets/css/header-nav.css'),'utf8')});
 for (const [lang,width] of cases) {
  await page.setViewportSize({width,height:800});await page.evaluate(l=>document.documentElement.lang=l,lang);
  const after=await measure(),key=`${lang}-${width}`;
  if(key==='de-DE-1024') {
   console.log('height diagnostic', JSON.stringify({before:before[key],after,viewport:await page.evaluate(()=>({w:innerWidth,dpr:devicePixelRatio,match:matchMedia('(width: 1024px)').matches}))}));
   assert(after[0].h>before[key][0].h);
   const gaps=[after[2].x-after[1].x-after[1].w,after[3].x-after[2].x-after[2].w];
   assert(gaps.every(g=>g>=23.9),JSON.stringify(gaps));
   assert(after[3].x+after[3].w<=width-31);
   console.log(key,JSON.stringify({beforeHeight:before[key][0].h,afterHeight:after[0].h,gaps,logo:after[4].w,menuFont:after[6].font}));
   await page.screenshot({path:path.join(__dirname,'de-header-1024-after.png'),fullPage:false});
   await page.evaluate(()=>document.querySelector('.dg-nav-account__name').textContent='Alexandermustermann');
   const long=await measure();assert(long[3].x+long[3].w<=width-31);
   await page.evaluate(()=>document.querySelector('.dg-nav-account').open=true);
   assert(await page.locator('.dg-nav-account__panel').isVisible());
   await page.evaluate(()=>{document.querySelector('.dg-nav-account').open=false;document.querySelector('.dg-nav-account__name').textContent='lo';});
  } else {assert.deepEqual(after,before[key],key+' changed'); console.log(key,'unchanged');}
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await page.locator('.dg-nav-account__trigger').evaluate(e=>getComputedStyle(e).transitionDuration),'0s');
 console.log('ALL PASS; logged-in markup fixture on live Careers page');
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});

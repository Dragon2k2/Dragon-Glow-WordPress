const {chromium}=require('playwright');
const fs=require('fs');
const path=require('path');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage();
 const root=path.resolve(__dirname,'../wp-content/themes/dragon-glow');
 await page.goto('https://dragonglow.freehosting.dev/',{waitUntil:'load'});
 await page.addStyleTag({content:fs.readFileSync(path.join(root,'assets/css/material-symbols.css'),'utf8')});
 await page.evaluate(async()=>{await document.fonts.load('18px "Material Symbols Outlined"','translate');await document.fonts.ready;document.querySelectorAll('.dg-language-switch').forEach(el=>el.remove());});
 await page.addStyleTag({content:fs.readFileSync(path.join(root,'style.css'),'utf8')});
 await page.addStyleTag({content:fs.readFileSync(path.join(root,'assets/css/header-nav.css'),'utf8')});
 const switcher='<a class="dg-language-switch" href="?dg_lang=de" aria-label="Zu Deutsch wechseln" lang="de" hreflang="de"><img class="dg-language-switch__flag" src="data:image/svg+xml;base64,'+fs.readFileSync(path.join(root,'assets/images/flags/de.svg')).toString('base64')+'" width="30" height="20" alt="" aria-hidden="true"><span>DE</span></a>';
 await page.evaluate(html=>document.querySelector('.dg-nav-auth-group').insertAdjacentHTML('afterbegin',html),switcher);
 const guest=await page.locator('.dg-nav-auth-group').innerHTML();
 const results=[];
 for(const loggedIn of [false,true]){
  await page.evaluate(({loggedIn,guest,switcher})=>{
   const nav=document.querySelector('.header-nav');nav.classList.toggle('header-nav--logged-in',loggedIn);
   const group=document.querySelector('.dg-nav-auth-group,.dg-nav-actions');
   group.className=loggedIn?'dg-nav-actions flex items-center gap-3':'dg-nav-auth-group';
   group.innerHTML=loggedIn?switcher+['person','favorite','shopping_bag'].map(icon=>'<a class="dg-nav-actions__link" href="#" aria-label="'+icon+'"><span class="material-symbols-outlined">'+icon+'</span></a>').join('')+'<button class="dg-nav-toggle lg:hidden p-2"><span class="material-symbols-outlined">menu</span></button>':guest;
  },{loggedIn,guest,switcher});
  for(const width of [320,390,640,768,1024,1280,1440]){
   await page.setViewportSize({width,height:900});await page.waitForTimeout(200);
   const r=await page.evaluate(()=>{const el=document.querySelector('.dg-language-switch'),rect=el.getBoundingClientRect(),brand=document.querySelector('.dg-nav-brand-name').getBoundingClientRect();return {width:innerWidth,iconWidth:el.querySelector('.dg-language-switch__flag').getBoundingClientRect().width,iconScrollWidth:el.querySelector('.dg-language-switch__flag').scrollWidth,switchWidth:rect.width,switchHeight:rect.height,left:rect.left,right:rect.right,brandRight:brand.right,focusLabel:el.getAttribute('aria-label')};});
   if(r.iconWidth!==30||r.iconScrollWidth!==30||r.switchWidth!==72||r.switchHeight!==44||r.left<0||r.right>width)throw Error(JSON.stringify({loggedIn,...r}));
   results.push({loggedIn,...r});
  }
 }
 await page.locator('.dg-language-switch').focus();
 if(!await page.locator('.dg-language-switch').evaluate(el=>el.matches(':focus-visible')))throw Error('Focus missing');
 await page.screenshot({path:path.join(__dirname,'language-header-desktop.png')});
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:path.join(__dirname,'language-header-mobile.png')});
 console.log(JSON.stringify({status:'PASS',results},null,2));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});

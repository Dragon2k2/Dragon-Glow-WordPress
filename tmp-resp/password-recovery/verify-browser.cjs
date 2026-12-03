const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
 const browser = await chromium.launch({headless:true,channel:'chrome'});
 const page = await browser.newPage();
 await page.goto('https://dragonglow.freehosting.dev/login/',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('.dg-login__panel-col');
 const theme=path.resolve('wp-content/themes/dragon-glow');
 await page.addStyleTag({content:fs.readFileSync(path.join(theme,'style.css'),'utf8')});
 await page.addStyleTag({content:fs.readFileSync(path.join(theme,'assets/css/login.css'),'utf8')});
 const original=await page.locator('.dg-login__panel-col').innerHTML();
 const results=[];
 for(const view of ['forgot-password','check-email','reset-password','reset-complete','invalid']) {
  const markup=fs.readFileSync(path.join(__dirname,view+'.html'),'utf8');
  await page.locator('.dg-login__panel-col').evaluate((el,html)=>{el.innerHTML=html;el.style.opacity='1';el.style.transform='none';},markup);
  await page.evaluate(()=>{window.dgLogin={messages:{password_mismatch:'The passwords do not match.'}};});
  await page.addScriptTag({content:fs.readFileSync(path.join(theme,'assets/js/login.js'),'utf8')});
  for(const width of [320,390,640,768,1024,1440]) {
   await page.setViewportSize({width,height:1000});
   await page.emulateMedia({reducedMotion:'reduce'});
   const metrics=await page.locator('.dg-recovery').evaluate(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,children:Array.from(el.querySelectorAll('form,button')).map(n=>({class:n.className,width:n.getBoundingClientRect().width,minWidth:getComputedStyle(n).minWidth,padding:getComputedStyle(n).padding})),inside:r.left>=0&&r.right<=innerWidth,overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),title:el.querySelector('h1').textContent};});
   const backLinks=await page.locator('.dg-recovery__back-link').evaluateAll(els=>els.map(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return {fontSize:parseFloat(s.fontSize),height:r.height,width:r.width};}));
   for(const backLink of backLinks)if(backLink.fontSize<16||backLink.height<44||backLink.width<44)throw Error(JSON.stringify({view,width,backLink}));
   if(!metrics.inside||metrics.overflow)throw Error(JSON.stringify({view,width,...metrics}));
   if(view==='check-email') {
    const resend=await page.locator('.dg-recovery__resend-button').evaluate(el=>{const r=el.getBoundingClientRect(),label=el.querySelector('span'),s=getComputedStyle(label);return {text:el.textContent.trim(),icons:el.querySelectorAll('.material-symbols-outlined').length,height:r.height,overflow:el.scrollWidth>el.clientWidth,labelHeight:label.getBoundingClientRect().height,lineHeight:parseFloat(s.lineHeight)};});
    if(resend.text!=='Resend Email'||resend.icons||resend.overflow||resend.height<44||resend.labelHeight>resend.lineHeight+1)throw Error(JSON.stringify({width,resend}));
   }
   results.push({view,width,...metrics});
  }
  if(view==='forgot-password') {
   if(await page.locator('.dg-recovery__form').evaluate(f=>f.checkValidity()))throw Error('Empty identity accepted');
  }
  if(view==='reset-password') {
   await page.locator('[name=password_1]').fill('Strong!Password123');
   await page.locator('[name=password_2]').fill('WrongPassword123!');
   if(await page.locator('.dg-recovery__form').evaluate(f=>f.checkValidity()))throw Error('Mismatch accepted');
   await page.locator('[name=password_2]').fill('Strong!Password123');
   if(!await page.locator('.dg-recovery__form').evaluate(f=>f.checkValidity()))throw Error('Matching password rejected');
  }
  if(view==='forgot-password') {
   await page.setViewportSize({width:1440,height:1000});
   await page.locator('.dg-recovery').screenshot({path:path.join(__dirname,'forgot-password.png')});
  }
 }
 await page.locator('.dg-login__panel-col').evaluate((el,html)=>el.innerHTML=html,original);
 console.log(JSON.stringify({all_pass:true,responsive_cases:results.length,views:5,native_required:true,password_confirmation:true},null,2));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});

const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});const page=await browser.newPage();
 for(const slug of ['our-story','gift-cards','my-account','shop','accessibility']){
 await page.goto('https://dragonglow.freehosting.dev/'+slug+'/?dg_lang=de',{waitUntil:'domcontentloaded',timeout:20000});
 console.log(JSON.stringify({slug,...await page.evaluate(()=>({text:document.querySelector('main')?.innerText?.slice(0,9000),links:[...document.querySelectorAll('a[href*="accessib"]')].map(a=>({text:a.innerText,url:a.href}))}))},null,2));
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});

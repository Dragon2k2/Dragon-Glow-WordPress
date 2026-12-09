const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage();
 const results=[];
 for(const slug of ['our-story','our-ingredients','sustainability','faq','help-center','careers','shipping-returns','gift-cards','privacy-policy','terms-of-service','cookie-policy','accessibility-statement','contact','shop','wishlist','cart','my-account']){
  try {
   const response=await page.goto('https://dragonglow.freehosting.dev/'+slug+'/?dg_lang=de',{waitUntil:'domcontentloaded',timeout:20000});
   results.push(await page.evaluate(({slug,status})=>({slug,status,lang:document.documentElement.lang,heading:document.querySelector('h1')?.innerText,hasGerman:/Unsere Geschichte|Die Essenz der Ausstrahlung|Häufige Fragen|Wie können wir|Nachhaltigkeit|Versand & Rückgabe|Datenschutzerklärung/.test(document.querySelector('main')?.innerText||'')}),{slug,status:response.status()}));
  }catch(e){results.push({slug,error:e.message});break;}
 }
 console.log(JSON.stringify(results,null,2));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});

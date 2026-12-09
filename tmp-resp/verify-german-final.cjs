const {chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});const page=await browser.newPage();
for(const [slug,expected,absent] of [['accessibility','Unser Engagement','Conformance status'],['shop','AUFHELLEN','BRIGHTEN'],['register','Erstellen Sie Ihr Konto','Password Strength: Weak'],['login','Bei Ihrem Konto anmelden','Sign In to Your Account']]){
 await page.goto('https://dragonglow.freehosting.dev/'+slug+'/?dg_lang=de',{waitUntil:'domcontentloaded',timeout:20000});
 const text=await page.locator('main').last().innerText();if(!text.includes(expected)||text.includes(absent))throw Error(slug+': '+text.slice(0,500));console.log('PASS: '+slug);
}
await browser.close();})().catch(e=>{console.error(e);process.exit(1)});

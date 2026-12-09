const {chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});const page=await browser.newPage();
await page.goto('https://dragonglow.freehosting.dev/our-story/?dg_lang=de',{waitUntil:'domcontentloaded'});
if(!await page.locator('h1').innerText().then(t=>t.includes('Die Essenz')))throw Error('German missing');
for(const width of [640,768,1024]){await page.setViewportSize({width,height:900});await page.emulateMedia({reducedMotion:'reduce'});console.log(JSON.stringify(await page.evaluate(()=>({width:innerWidth,lang:document.documentElement.lang,overflow:document.documentElement.scrollWidth-innerWidth,heading:document.querySelector('h1').innerText}))));}
await page.goto('https://dragonglow.freehosting.dev/contact/',{waitUntil:'domcontentloaded'});if(!await page.locator('h1').innerText().then(t=>t.includes('Wie können')))throw Error('Language cookie not preserved');console.log('PASS: German preserved across ordinary navigation');
await page.goto('https://dragonglow.freehosting.dev/our-story/?dg_lang=en',{waitUntil:'domcontentloaded'});if(!await page.locator('h1').innerText().then(t=>t.includes('The Essence')))throw Error('English regression');console.log('PASS: explicit English restores original content');
await page.goto('https://dragonglow.freehosting.dev/accessibility/?dg_lang=de',{waitUntil:'domcontentloaded'});console.log('Accessibility heading: '+await page.locator('h1').innerText());await browser.close();})().catch(e=>{console.error(e);process.exit(1)});

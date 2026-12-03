const {chromium}=require('playwright');const fs=require('fs');const path=require('path');const assert=require('assert/strict');
const theme=path.resolve('wp-content/themes/dragon-glow');const baseline='tmp-resp/shared-scrollbar-baseline.json';
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});const page=await browser.newPage();const results={};const old=process.argv.includes('--baseline')?null:JSON.parse(fs.readFileSync(baseline));
await page.goto('https://dragonglow.freehosting.dev/privacy-policy/',{waitUntil:'networkidle'});const a11y=await page.locator('a').evaluateAll(as=>as.find(a=>/accessibility/i.test(a.textContent))?.href);
for(const [slug,prefix,modifier] of [['privacy-policy','privacy','compact'],['terms-of-service','terms','compact'],['cookie-policy','cookie','tablet'],['accessibility-statement','a11y','tablet']]){
 await page.goto(prefix==='a11y'?a11y:'https://dragonglow.freehosting.dev/'+slug+'/',{waitUntil:'networkidle'});
 for(const f of ['style.css','assets/css/'+slug+'.css'])await page.addStyleTag({content:fs.readFileSync(path.join(theme,f),'utf8')});
 if(old){await page.addStyleTag({content:fs.readFileSync(path.join(theme,'assets/css/scrollbar.css'),'utf8')});await page.locator('.dg-'+prefix+'-toc-list').evaluate((el,modifier)=>el.classList.add('dg-scrollbar--'+modifier),modifier);}
 for(const width of [390,640,641,768,834,1023,1024,1440]){await page.setViewportSize({width,height:600});const key=prefix+'-'+width;results[key]=await page.locator('.dg-'+prefix+'-toc-list').evaluate(el=>Object.fromEntries(['','::-webkit-scrollbar','::-webkit-scrollbar-track','::-webkit-scrollbar-thumb'].map(p=>{const s=getComputedStyle(el,p);return[p,Object.fromEntries(['width','backgroundColor','backgroundClip','borderTopWidth','borderRadius','marginTop','marginBottom','scrollbarWidth','scrollbarColor','maxHeight','paddingRight'].map(k=>[k,s[k]]))];})));if(old)assert.deepEqual(results[key],old[key],key);}
}
if(!old)fs.writeFileSync(baseline,JSON.stringify(results,null,2));else console.log('PASS: 32 before/after viewport comparisons');await browser.close();})().catch(e=>{console.error(e);process.exit(1)});

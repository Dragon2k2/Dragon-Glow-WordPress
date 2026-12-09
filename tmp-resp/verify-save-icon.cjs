const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
 const page=await browser.newPage();
 const font=fs.readFileSync('wp-content/themes/dragon-glow/assets/css/material-symbols.css','utf8');
 await page.setContent(`<style>${font}.icon{font-family:'Material Symbols Outlined';font-size:24px;font-feature-settings:'liga';display:inline-block}</style><span class="icon">save</span>`);
 await page.evaluate(async()=>{await document.fonts.load('24px "Material Symbols Outlined"');await document.fonts.ready;});
 for(const width of [390,640,768,1024]){
  await page.setViewportSize({width,height:600});
  const result=await page.locator('.icon').evaluate(e=>{const before=e.getBoundingClientRect().width;e.style.fontVariantLigatures='none';e.style.fontFeatureSettings='"liga" 0';const after=e.getBoundingClientRect().width;e.style.fontFeatureSettings='"liga" 1';e.style.fontVariantLigatures='normal';return{iconWidth:before,textWidth:after,loaded:document.fonts.check('24px "Material Symbols Outlined"')}});
  console.log('MEASURE', result);
  assert.ok(result.loaded);assert.ok(result.iconWidth>=23 && result.iconWidth<=25);
  console.log('PASS',width,result);
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});

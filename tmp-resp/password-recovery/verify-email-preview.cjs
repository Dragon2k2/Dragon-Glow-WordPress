const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 const page=await browser.newPage();
 await page.goto(pathToFileURL(path.resolve(__dirname,'email-preview.html')).href);
 for(const width of [320,390,640,768,1024]){
  await page.setViewportSize({width,height:1000});
  const result=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,links:document.querySelectorAll('a').length,ctaHeight:document.querySelector('a').getBoundingClientRect().height,color:getComputedStyle(document.querySelector('a')).color,fallbackColor:getComputedStyle(document.querySelector('.dg-reset-email__link')).color}));
  if(result.overflow||result.links!==2||result.ctaHeight<44||result.color!=='rgb(255, 255, 255)'||result.fallbackColor!=='rgb(128, 93, 11)')throw Error(JSON.stringify(result));
  console.log(width,result);
 }
 await page.setViewportSize({width:768,height:1000});
 await page.screenshot({path:path.join(__dirname,'email-preview.png'),fullPage:true});
 await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});

const { chromium } = require('playwright');
const path = require('path');
(async () => {
 const browser = await chromium.launch({channel:'chrome',headless:true});
 const page = await browser.newPage();
 await page.goto('file:///' + path.join(__dirname,'german-story-preview.html').replace(/\\/g,'/'));
 const results=[];
 for(const width of [390,640,768,1024,1440]) {
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  const result=await page.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,lang:document.documentElement.lang,heading:document.querySelector('h1')?.innerText,body:document.body.innerText.includes('Wir verbinden')}));
  const textOverflow=await page.evaluate(()=>[...document.querySelectorAll('h1,h2,h3,p,a')].filter(el=>el.getBoundingClientRect().right>innerWidth || el.scrollWidth>el.clientWidth+1).map(el=>el.className));
  if(textOverflow.length) throw Error('Text overflow: '+textOverflow.join(', '));
  if(result.lang!=='de-DE'||!result.body) throw Error(JSON.stringify(result));
  results.push(result);
 }
 console.log(JSON.stringify({status:'PASS',results},null,2));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});

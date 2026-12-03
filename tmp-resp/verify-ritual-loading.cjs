const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
 const theme = 'wp-content/themes/dragon-glow/';
 const php = fs.readFileSync(theme+'template-parts/our-ingredients/section-outro.php','utf8');
 const link = php.match(/<a\s[\s\S]*?<\/a>/)[0].replace(/<\?php echo esc_url\([\s\S]*?\); \?>/,'https://example.test/shop/').replace(/<\?php echo esc_attr__\([\s\S]*?\); \?>/,'Loading…').replace(/<\?php echo esc_html\([\s\S]*?\); \?>/,'Discover the ritual');
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 const page=await browser.newPage();
 await page.route('https://example.test/**',r=>r.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><main data-page="our-ingredients"><div class="dg-oi-outro-inner">'+link+'</div></main>'}));
 await page.goto('https://example.test/');
 for(const file of ['style.css','assets/css/main.css','assets/css/our-ingredients.css']) await page.addStyleTag({path:theme+file});
 await page.addScriptTag({path:theme+'assets/js/lib/loading.js'});
 const results=[];
 for(const width of [390,640,768,1024]) {
  await page.setViewportSize({width,height:900});
  await page.locator('a').hover();
  const result=await page.evaluate(async()=>{
   const a=document.querySelector('a'),icon=a.firstElementChild,label=a.lastElementChild;
   const idle={height:a.getBoundingClientRect().height,icon:getComputedStyle(icon).display};
   window.addEventListener('click',e=>e.preventDefault(),{once:true});
   a.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,button:0}));
   await new Promise(r=>setTimeout(r,450));
   const busy={label:label.textContent,gap:getComputedStyle(a).gap,animation:getComputedStyle(icon).animationDuration,icon:getComputedStyle(icon).display,arrow:getComputedStyle(label,'::after').opacity,height:a.getBoundingClientRect().height,aria:a.getAttribute('aria-busy')};
   const again=new MouseEvent('click',{bubbles:true,cancelable:true,button:0});a.dispatchEvent(again);
   window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
   const modified=new MouseEvent('click',{bubbles:true,cancelable:true,button:0,ctrlKey:true});
   window.addEventListener('click',e=>e.preventDefault(),{once:true});a.dispatchEvent(modified);
   return {idle,busy,blocked:again.defaultPrevented,restored:label.textContent==='Discover the ritual'&&getComputedStyle(icon).display==='none',modifiedIdle:!DGLoading.isActive(a)};
  });
  assert.equal(result.idle.icon,'none');assert.equal(result.busy.label,'Loading…');assert.equal(result.busy.gap,'8px');assert.equal(result.busy.animation,'0.8s');assert.equal(result.busy.arrow,'0');assert.equal(result.busy.height,result.idle.height);assert.notEqual(result.busy.icon,'none');assert(result.blocked&&result.restored&&result.modifiedIdle);
  results.push({width,...result});
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await page.evaluate(()=>{const a=document.querySelector('a');DGLoading.start(a);const value=getComputedStyle(a.firstElementChild).animationName;DGLoading.stop(a);return value;}),'none');
 await page.locator('a').click();await page.waitForURL('**/shop/');
 console.log(JSON.stringify({status:'PASS',results,reducedMotion:true,navigation:page.url()},null,2));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});

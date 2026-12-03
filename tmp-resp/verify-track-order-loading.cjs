const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
 const theme = 'wp-content/themes/dragon-glow/';
 const php = fs.readFileSync(theme + 'template-parts/help-center/section-orders.php', 'utf8');
 const link = php.match(/<a class="dg-hc-faq-cta"[\s\S]*?<\/a>/)[0].replace(/<\?php echo esc_url\([\s\S]*?\); \?>/, 'https://example.test/my-account/orders/').replace(/<\?php echo esc_attr__\([\s\S]*?\); \?>/, 'Loading…').replace(/<\?php echo esc_html\([\s\S]*?\); \?>/, 'Track Order');
 const browser = await chromium.launch({headless:true,channel:'chrome'});
 const page = await browser.newPage();
 await page.route('https://example.test/**', r => r.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><main data-page="help-center">'+link+'</main>'}));
 await page.goto('https://example.test/');
 for (const css of ['style.css','assets/css/main.css','assets/css/help-center.css']) await page.addStyleTag({path:theme+css});
 await page.addScriptTag({path:theme+'assets/js/lib/loading.js'});
 const results=[];
 for (const width of [390,640,768,1024]) {
  await page.setViewportSize({width,height:900});
  const result=await page.evaluate(() => {
   const a=document.querySelector('.dg-hc-faq-cta'), icon=a.firstElementChild, label=a.lastElementChild;
   const before={height:a.getBoundingClientRect().height,icon:getComputedStyle(icon).display};
   window.addEventListener('click',e=>e.preventDefault(),{once:true});
   a.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,button:0}));
   const busy={label:label.textContent,icon:icon.textContent,animation:getComputedStyle(icon).animationDuration,gap:getComputedStyle(a).gap,height:a.getBoundingClientRect().height,aria:a.getAttribute('aria-busy')};
   const again=new MouseEvent('click',{bubbles:true,cancelable:true,button:0}); a.dispatchEvent(again);
   window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
   return {before,busy,blocked:again.defaultPrevented,restored:label.textContent==='Track Order'&&getComputedStyle(icon).display==='none'&&!a.hasAttribute('aria-busy')};
  });
  assert.equal(result.before.icon,'none'); assert.equal(result.busy.label,'Loading…'); assert.equal(result.busy.icon,'progress_activity'); assert.equal(result.busy.gap,'8px'); assert.equal(result.busy.animation,'0.8s'); assert.equal(result.busy.height,result.before.height); assert(result.blocked&&result.restored);
  results.push({width,...result});
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await page.evaluate(()=>{const a=document.querySelector('a'); DGLoading.start(a);const v=getComputedStyle(a.firstElementChild).animationName;DGLoading.stop(a);return v;}),'none');
 await page.locator('a').click(); await page.waitForURL('**/my-account/orders/');
 console.log(JSON.stringify({status:'PASS',results,reducedMotion:true,navigation:page.url()},null,2));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});

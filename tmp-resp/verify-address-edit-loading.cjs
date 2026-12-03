const {chromium}=require('playwright');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage();
 const base='wp-content/themes/dragon-glow/';
 const css=fs.readFileSync(base+'assets/css/account.css','utf8');
 const main=fs.readFileSync(base+'assets/css/main.css','utf8');
 const tokens=fs.readFileSync(base+'style.css','utf8');
 const js=fs.readFileSync(base+'assets/js/account.js','utf8');
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent(`<style>${tokens}${main}${css}</style><div class="dg-account"><footer class="dg-account-address__actions"><a href="https://example.org/edit-address?address=billing" class="dg-account-address__action dg-account-address__action--primary" data-loading-label="Editing…"><span class="material-symbols-outlined" aria-hidden="true">edit</span><span class="dg-account-address__action-label">Edit address</span></a></footer></div>`);
 await page.addScriptTag({content:js});
 // Observe the real navigation click without leaving the fixture document.
 await page.evaluate(()=>document.addEventListener('click',e=>{window.lastPrevented=e.defaultPrevented;e.preventDefault();}));
 const read=()=>page.evaluate(()=>{const a=document.querySelector('a'),i=a.querySelector('span'),r=a.getBoundingClientRect();return {label:a.querySelector('.dg-account-address__action-label').textContent,opacity:getComputedStyle(a).opacity,busy:a.getAttribute('aria-busy'),disabled:a.getAttribute('aria-disabled'),icon:i.textContent,animation:getComputedStyle(i).animationName,width:r.width,height:r.height,prevented:window.lastPrevented};});
 const results=[];
 for(const width of [390,640,768,1024,1440]){
  await page.setViewportSize({width,height:800});
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  const before=await read();
  await page.locator('a').click();
  const loading=await read();
  if(loading.icon!=='progress_activity'||loading.busy!=='true'||loading.disabled!=='true'||loading.animation!=='dg-account-save-spin'||loading.prevented)throw Error('Loading failed '+width);
  if(loading.label!=='Editing…'||loading.opacity!=='0.72')throw Error('Label/opacity failed');
  await page.locator('a').dispatchEvent('click',{button:0});
  if(!(await read()).prevented)throw Error('Double click not guarded');
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  const restored=await read();
  if(restored.icon!=='edit'||restored.label!=='Edit address'||restored.opacity!=='1'||restored.busy||restored.disabled)throw Error('Restore failed');
  results.push({width,before,loading,restored});
 }
 await page.locator('a').click({modifiers:['Control']});
 if((await read()).busy)throw Error('Modifier click activated spinner');
 await page.evaluate(()=>{const a=document.querySelector('a');a.replaceWith(a.cloneNode(true));});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.locator('a').click();
 const reduced=await read();
 if(reduced.icon!=='progress_activity'||reduced.animation!=='none')throw Error('Reduced motion / delegated link failed');
 const extra=[];
 for(const width of [390,640,768,1024,1440]) {
  await page.setViewportSize({width,height:800});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.evaluate(()=>{
   document.querySelector('.dg-account').innerHTML = `<a href="https://example.org/address" class="dg-btn dg-account-detail-tile__cta-btn" data-loading-label="Editing…"><span class="material-symbols-outlined">map</span><span class="dg-account-detail-tile__cta-label">Edit addresses</span></a><a href="https://example.org/account" class="dg-btn dg-account-detail-tile__cta-btn" data-loading-label="Editing…"><span class="material-symbols-outlined">edit</span><span class="dg-account-detail-tile__cta-label">Edit account</span></a><form class="woocommerce-EditAccountForm"><input name="account_first_name" required value="Test"><button type="submit" name="save_account_details" value="Save changes" class="dg-btn dg-btn--primary dg-account-form__submit" data-loading-label="Saving…"><span class="material-symbols-outlined">check_circle</span><span class="dg-account-form__submit-label">Save changes</span></button></form>`;
  });
  for(const index of [0,1]) {
   await page.locator('a').nth(index).click();
   const state=await page.locator('a').nth(index).evaluate(a=>({label:a.querySelector('.dg-account-detail-tile__cta-label').textContent,icon:a.querySelector('.material-symbols-outlined').textContent,opacity:getComputedStyle(a).opacity}));
   if(state.label!=='Editing…'||state.icon!=='progress_activity'||state.opacity!=='0.72')throw Error('CTA failed');
   await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
   const restoredIcon=await page.locator('a').nth(index).locator('.material-symbols-outlined').textContent();
   if(restoredIcon!==['map','edit'][index])throw Error('CTA restore failed');
  }
  // Cancel after the production window listener, retaining normal validation order.
  await page.evaluate(()=>{
   window.cancelSubmit=e=>{window.submitWasCancelled=e.defaultPrevented;e.preventDefault();};
   window.addEventListener('submit',window.cancelSubmit);
   document.querySelector('form').requestSubmit(document.querySelector('button'));
  });
  const saved=await page.locator('button').evaluate(b=>({label:b.querySelector('.dg-account-form__submit-label').textContent,icon:b.querySelector('.material-symbols-outlined').textContent,opacity:getComputedStyle(b).opacity,disabled:b.disabled,value:new FormData(b.form,b).get('save_account_details'),busy:b.getAttribute('aria-busy')}));
  if(saved.label!=='Saving…'||saved.opacity!=='0.72'||saved.disabled||saved.value!=='Save changes'||saved.busy!=='true')throw Error('Save failed '+JSON.stringify(saved));
  await page.evaluate(()=>{document.querySelector('form').requestSubmit(document.querySelector('button'));});
  if(!await page.evaluate(()=>window.submitWasCancelled))throw Error('Duplicate submit failed');
  await page.evaluate(()=>{
   window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
   window.removeEventListener('submit',window.cancelSubmit);
   document.querySelector('form').addEventListener('submit',e=>e.preventDefault(),{once:true});
   document.querySelector('form').requestSubmit(document.querySelector('button'));
  });
  if(await page.locator('button').getAttribute('aria-busy'))throw Error('Cancelled form acquired loading');
  extra.push({width,saved});
 }
 console.log(JSON.stringify({extra},null,2));
 if(errors.length)throw Error(errors.join('\n'));
 console.log(JSON.stringify({results,reduced,errors},null,2));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});

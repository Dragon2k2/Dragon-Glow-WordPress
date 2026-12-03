const { chromium } = require('playwright');
const fs = require('fs');
const assert = require('assert/strict');
(async () => {
 const browser = await chromium.launch({channel:'chrome',headless:true});
 try {
  const page = await browser.newPage();
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  const base='wp-content/themes/dragon-glow/';
  await page.setContent('<div class="dg-account"><div class="dg-account-hero__avatar"><button type="button" class="dg-account-hero__avatar-button" data-dg-avatar-trigger aria-label="Change profile photo"><img class="dg-account-hero__img" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==" srcset="old.png 2x"><span class="material-symbols-outlined dg-account-hero__avatar-edit">photo_camera</span></button><input type="file" data-dg-avatar-input hidden><span id="dg-avatar-status" class="dg-account-hero__avatar-status" role="status" aria-live="polite"></span><span class="dg-account-hero__tier">Glow</span></div><img class="dg-signout__avatar-img" srcset="old.png 2x"></div>');
  for(const f of ['style.css','assets/css/account.css']) await page.addStyleTag({content:fs.readFileSync(base+f,'utf8')});
  await page.evaluate(()=>{
   window.dgAccountAvatar={url:'https://example.test/ajax',nonce:'test',maxBytes:3000,messages:{invalid:'Invalid type',tooLarge:'Too large',uploading:'Uploading',error:'Upload failed'}};
   window.calls=0;
   window.fetch=(url,options)=>{
    window.calls++;
    window.lastAction=options.body.get('action');
    return new Promise(resolve=>{
     window.finish=()=>resolve({
      ok:window.mode!=='error',
      json:async()=>window.mode==='error'
       ? {success:false,data:{message:'Rejected'}}
       : {success:true,data:{url:'https://example.test/new.webp',message:'Updated'}}
     });
    });
   };
  });
  await page.addScriptTag({content:fs.readFileSync(base+'assets/js/account-avatar.js','utf8')});
  const input=page.locator('input'), trigger=page.locator('button');
  for(const width of [320,390,640,768,1024]) {
   await page.setViewportSize({width,height:800});
   await trigger.focus();
   assert.equal(await trigger.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
   await page.evaluate(()=>{window.finish=null;});
   await input.setInputFiles({name:'photo.png',mimeType:'image/png',buffer:Buffer.from('image')});
   assert.equal(await trigger.getAttribute('aria-busy'),'true');
   await page.waitForFunction(()=>typeof window.finish === 'function');
   const count=await page.evaluate(()=>window.calls);
   await trigger.dispatchEvent('click');
   assert.equal(await page.evaluate(()=>window.calls),count);
   await page.waitForFunction(()=>typeof window.finish === 'function');
  await page.evaluate(()=>window.finish());
   await page.waitForFunction(()=>!document.querySelector('button').hasAttribute('aria-busy'));
   assert.equal(await page.locator('#dg-avatar-status').textContent(),'Updated');
   assert.equal(await page.locator('.dg-account-hero__img').getAttribute('src'),'https://example.test/new.webp');
   assert.equal(await page.locator('.dg-signout__avatar-img').getAttribute('srcset'),null);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   console.log('PASS upload, focus, responsive',width);
  }
  await input.setInputFiles({name:'bad.svg',mimeType:'image/svg+xml',buffer:Buffer.from('svg')});
  assert.equal(await page.locator('#dg-avatar-status').textContent(),'Invalid type');
  await input.setInputFiles({name:'big.png',mimeType:'image/png',buffer:Buffer.alloc(4000)});
  assert.equal(await page.locator('#dg-avatar-status').textContent(),'Too large');
  await page.evaluate(()=>{window.mode='error'; window.finish=null;});
  await page.emulateMedia({reducedMotion:'reduce'});
  await input.setInputFiles({name:'ok.jpg',mimeType:'image/jpeg',buffer:Buffer.from('image')});
  assert.equal(await page.locator('.dg-account-hero__avatar-edit').evaluate(e=>getComputedStyle(e).animationName),'none');
  await page.waitForFunction(()=>typeof window.finish === 'function');
  await page.evaluate(()=>window.finish());
  await page.waitForFunction(()=>!document.querySelector('button').hasAttribute('aria-busy'));
  assert.equal(await page.locator('#dg-avatar-status').textContent(),'Rejected');
  await input.setInputFiles([]);
  assert.equal(await trigger.getAttribute('aria-busy'),null);
  assert.deepEqual(errors,[]);
  console.log('PASS invalid type, size, server rejection, cancel, reduced motion, no JS errors');
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});

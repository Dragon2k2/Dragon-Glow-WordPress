const {chromium}=require('playwright');
const fs=require('fs');
const assert=require('assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
 const page=await browser.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(e.message));
 const base='wp-content/themes/dragon-glow/';
 let dialog=fs.readFileSync(base+'template-parts/account/section-avatar-editor.php','utf8').replace(/^<\?php[\s\S]*?\?>/,'').replace(/<\?php esc_(?:html|attr)_e\( '([^']*)', 'dragon-glow' \); \?>/g,'$1').replace(/<\?php disabled\([\s\S]*?\?>/g,'');
 await page.setContent('<button class="dg-account-hero__avatar-button" data-dg-avatar-trigger><img class="dg-account-hero__img"></button><button class="dg-account-hero__avatar-camera" data-dg-avatar-camera><span class="dg-account-hero__avatar-edit">photo_camera</span></button><input type="file" data-dg-avatar-input hidden><span id="dg-avatar-status" role="status" aria-live="polite" aria-atomic="true"></span>'+dialog);
 for(const f of ['style.css','assets/css/account.css']) await page.addStyleTag({content:fs.readFileSync(base+f,'utf8')});
 const image=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1200;c.height=600;const ctx=c.getContext('2d');ctx.fillStyle='red';ctx.fillRect(0,0,600,600);ctx.fillStyle='blue';ctx.fillRect(600,0,600,600);return c.toDataURL('image/png');});
 await page.locator('img').evaluate((e,url)=>e.src=url,image);
 await page.evaluate(()=>{
 window.dgAccountAvatar={url:'https://example.test/ajax',nonce:'n',maxBytes:3145728,messages:{preparing:'Preparing',dimensions:'Dimensions',previewError:'Preview error',uploading:'Uploading',invalid:'Invalid',tooLarge:'Too large',error:'Error'}};
 window.calls=0;
 window.fetch=async(url,options)=>{
  window.calls++;
  if(options.body.get('avatar')) {
   const save=document.querySelector('[data-avatar-save]');
   window.loadingCheck={label:save.querySelector('[data-dg-loading-text]').textContent,icon:save.querySelector('[data-dg-loading-icon]').textContent,busy:save.getAttribute('aria-busy'),animation:getComputedStyle(save.querySelector('[data-dg-loading-icon]')).animationName};
  }
  if(options.body.get('remove_avatar')==='1') { window.removed=true; const remove=document.querySelector('[data-avatar-remove]');window.removeLoading={label:remove.querySelector('[data-dg-loading-text]').textContent,icon:remove.querySelector('[data-dg-loading-icon]').textContent,busy:remove.getAttribute('aria-busy')}; return {ok:true,json:async()=>({success:true,data:{url:'https://example.test/default.png',message:'Removed'}})}; }
  const file=options.body.get('avatar');const bitmap=await createImageBitmap(file);const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);window.output={width:bitmap.width,height:bitmap.height,center:Array.from(ctx.getImageData(256,256,1,1).data),bytes:file.size};bitmap.close();
  if(window.rejectUpload) return {ok:false,json:async()=>({success:false,data:{message:'Rejected'}})};
  return {ok:true,json:async()=>({success:true,data:{url:'https://example.test/saved.webp',message:'Updated'}})};
 };
 });
 await page.addStyleTag({content:fs.readFileSync(base+'assets/css/main.css','utf8')});
 await page.addScriptTag({content:fs.readFileSync(base+'assets/js/lib/loading.js','utf8')});
 await page.addScriptTag({content:fs.readFileSync(base+'assets/js/account-avatar.js','utf8')});
 const modal=page.locator('dialog'), save=page.locator('[data-avatar-save]');
 for(const width of [320,390,640,768,1024,1440]){
 await page.setViewportSize({width,height:900});
 await page.locator('[data-dg-avatar-trigger]').click();
 await save.waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('[data-avatar-save]').disabled);
 assert.equal(await page.evaluate(()=>window.calls),0);
 assert.equal(await page.evaluate(()=>document.body.style.overflow),'hidden');
 const box=await modal.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width+1);
 for(let i=0;i<10;i++){await page.keyboard.press('Tab');assert.equal(await modal.evaluate(e=>e.contains(document.activeElement)),true);}
 await page.keyboard.press('Escape');assert.equal(await modal.evaluate(e=>e.open),false);
 assert.equal(await page.evaluate(()=>document.activeElement.hasAttribute('data-dg-avatar-trigger')),true);
 console.log('PASS preview, cancel, focus trap, responsive',width);
 }
 // Backdrop closes; dialog padding and drags ending outside do not.
 await page.locator('[data-dg-avatar-trigger]').click();
 await page.waitForFunction(()=>!document.querySelector('[data-avatar-save]').disabled);
 const bounds=await modal.boundingBox();
 await page.mouse.click(bounds.x+4,bounds.y+4);
 assert.equal(await modal.evaluate(e=>e.open),true);
 await page.mouse.move(bounds.x+4,bounds.y+4);await page.mouse.down();await page.mouse.move(2,2);await page.mouse.up();
 assert.equal(await modal.evaluate(e=>e.open),true);
 await page.mouse.click(2,2);
 await page.waitForFunction(()=>!document.querySelector('dialog').open&&document.body.style.overflow==='');
 assert.equal(await page.evaluate(()=>document.activeElement.hasAttribute('data-dg-avatar-trigger')),true);
 assert.equal(await page.evaluate(()=>window.calls),0);
 console.log('PASS backdrop dismissal, inside click, drag out, focus and scroll restoration');
 // Upload from the open dialog replaces the draft without saving it.
 await page.locator('[data-dg-avatar-trigger]').click();
 await page.waitForFunction(()=>!document.querySelector('[data-avatar-save]').disabled);
 const uploadChooser=page.waitForEvent('filechooser');
 await page.locator('[data-avatar-upload]').click();
 const uploadPicker=await uploadChooser;
 await uploadPicker.setFiles({name:'replacement.png',mimeType:'image/png',buffer:Buffer.from(image.split(',')[1],'base64')});
 await page.waitForFunction(()=>!document.querySelector('[data-avatar-save]').disabled);
 assert.equal(await modal.evaluate(e=>e.open),true);
 assert.equal(await page.evaluate(()=>window.calls),0);
 assert.equal(await page.evaluate(()=>document.body.style.overflow),'hidden');
 assert.equal(await page.locator('[data-avatar-zoom]').inputValue(),'1');
 await page.keyboard.press('Escape');
 await page.waitForFunction(()=>document.body.style.overflow==='');
 assert.equal(await page.evaluate(()=>document.body.style.overflow),'');
 assert.equal(await page.evaluate(()=>document.activeElement.hasAttribute('data-dg-avatar-trigger')),true);
 console.log('PASS in-dialog upload, draft replacement, no premature save, scroll and focus restored');
 // Only the camera requests the file picker.
 const chooser=page.waitForEvent('filechooser');await page.locator('[data-dg-avatar-camera]').click();const picker=await chooser;
 await picker.setFiles({name:'wide.png',mimeType:'image/png',buffer:Buffer.from(image.split(',')[1],'base64')});
 await page.waitForFunction(()=>!document.querySelector('[data-avatar-save]').disabled&&document.querySelector('dialog').open);
 assert.equal(await page.evaluate(()=>window.calls),0);
 await page.locator('[data-avatar-x]').fill('0');await page.locator('[data-avatar-x]').dispatchEvent('input');
 await save.click();await page.waitForFunction(()=>window.output&& !document.querySelector('dialog').open);
 const loading=await page.evaluate(()=>window.loadingCheck);
 assert.equal(loading.label,'Saving…');assert.equal(loading.icon,'progress_activity');assert.equal(loading.busy,'true');assert.equal(loading.animation,'dg-loading-link-spin');
 assert.equal(await save.locator('[data-dg-loading-text]').textContent(),'Save photo');assert.equal(await save.getAttribute('aria-busy'),null);
 console.log('PASS save spinner, Saving label and cleanup');
 const output=await page.evaluate(()=>window.output);assert.equal(output.width,512);assert.equal(output.height,512);assert.ok(output.center[0]>200&&output.center[2]<50);assert.equal(await page.locator('img').getAttribute('src'),'https://example.test/saved.webp');console.log('PASS save selected crop',output);
 // Reopen a new source, drag, keyboard adjustments and reject without closing.
 await page.locator('img').evaluate((e,url)=>e.src=url,image);
 await page.locator('[data-dg-avatar-trigger]').click();await page.waitForFunction(()=>!document.querySelector('[data-avatar-save]').disabled);
 await page.locator('[data-avatar-zoom]').fill('2');await page.locator('[data-avatar-zoom]').dispatchEvent('input');
 const preview=await page.locator('canvas').boundingBox();await page.mouse.move(preview.x+preview.width/2,preview.y+preview.height/2);await page.mouse.down();await page.mouse.move(preview.x+preview.width/2+35,preview.y+preview.height/2+20);await page.mouse.up();assert.notEqual(await page.locator('[data-avatar-x]').inputValue(),'50');
 await page.locator('[data-avatar-y]').focus();const old=await page.locator('[data-avatar-y]').inputValue();await page.keyboard.press('ArrowRight');assert.notEqual(await page.locator('[data-avatar-y]').inputValue(),old);
 await page.evaluate(()=>window.rejectUpload=true);await save.click();await page.waitForFunction(()=>document.querySelector('[data-avatar-editor-status]').textContent==='Rejected');assert.equal(await modal.evaluate(e=>e.open),true);assert.equal(await save.isDisabled(),false);await page.keyboard.press('Escape');assert.deepEqual(errors,[]);console.log('PASS drag, keyboard position, failed save retry, no JS errors');
 await page.locator('[data-dg-avatar-trigger]').click();
 await page.locator('[data-avatar-remove]').click();
 await page.waitForFunction(()=>window.removed&&!document.querySelector('dialog').open);
 assert.equal(await page.locator('img').getAttribute('src'),'https://example.test/default.png');
 assert.deepEqual(await page.evaluate(()=>window.removeLoading),{label:'Removing…',icon:'progress_activity',busy:'true'});
 assert.equal(await page.locator('[data-avatar-remove] [data-dg-loading-text]').textContent(),'Remove photo');
 assert.equal(await page.locator('[data-avatar-remove] [data-dg-loading-icon]').textContent(),'delete');
 assert.equal(await page.locator('[data-avatar-remove]').getAttribute('aria-busy'),null);
 assert.equal(await page.locator('[data-avatar-remove]').isDisabled(),true);
 assert.equal(await page.locator('[data-avatar-remove]').evaluate(e=>getComputedStyle(e).cursor),'not-allowed');
 assert.equal(await modal.getAttribute('aria-busy'),null);
 await modal.evaluate(e=>e.setAttribute('aria-busy','true'));
 assert.equal(await page.locator('[data-avatar-remove]').evaluate(e=>getComputedStyle(e).cursor),'wait');
 await modal.evaluate(e=>e.removeAttribute('aria-busy'));
 assert.equal(await page.locator('[data-avatar-remove]').evaluate(e=>getComputedStyle(e).cursor),'not-allowed');
 assert.equal(await page.locator('#dg-avatar-status').textContent(),'Removed');
 console.log('PASS remove photo, default avatar, button disabled after removal');
 await page.locator('img').evaluate((e,url)=>e.src=url,image);
 await page.locator('[data-dg-avatar-trigger]').click();
 await page.waitForFunction(()=>!document.querySelector('[data-avatar-save]').disabled);
 assert.equal(await page.locator('[data-avatar-remove]').isDisabled(),true);
 const draftChooser=page.waitForEvent('filechooser');await page.locator('[data-avatar-upload]').click();
 await (await draftChooser).setFiles({name:'draft.png',mimeType:'image/png',buffer:Buffer.from(image.split(',')[1],'base64')});
 await page.waitForFunction(()=>!document.querySelector('[data-avatar-remove]').disabled);
 const beforeDiscard=await page.evaluate(()=>window.calls);
 await page.locator('[data-avatar-remove]').click();
 await page.waitForFunction(()=>!document.querySelector('[data-avatar-save]').disabled);
 assert.equal(await page.evaluate(()=>window.calls),beforeDiscard);
 assert.equal(await page.locator('[data-avatar-remove]').isDisabled(),true);
 assert.equal(await modal.evaluate(e=>e.open),true);
 assert.equal(await page.locator('img').getAttribute('src'),image);
 await page.keyboard.press('Escape');
 console.log('PASS unsaved upload enables Remove; discard restores avatar without server mutation');
 await page.waitForFunction(()=>document.getElementById('dg-avatar-status').textContent==='',null,{timeout:8000});
 assert.equal(await page.locator('#dg-avatar-status').getAttribute('data-state'),null);
 assert.equal(await page.locator('#dg-avatar-status').getAttribute('aria-live'),'polite');
 console.log('PASS success status automatically clears while live region remains available');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});

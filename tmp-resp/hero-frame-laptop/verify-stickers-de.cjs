const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve(__dirname,'../../wp-content/themes/dragon-glow');
 const home=fs.readFileSync(path.join(root,'assets/css/home.css'),'utf8');
 const tokens=fs.readFileSync(path.join(root,'style.css'),'utf8');
 const re=/\/\* German copy needs smaller labels[\s\S]*?(?=\/\* Hover state for stickers)/;
 const patch=home.match(re)[0],baseline=home.replace(re,'');
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
 const results=[];
 for(const lang of ['de','en']){
 const p=await b.newPage();
 await p.route('**/dragon-glow/assets/css/home.css*',r=>r.fulfill({contentType:'text/css',body:baseline}));
 await p.route('**/dragon-glow/style.css*',r=>r.fulfill({contentType:'text/css',body:tokens}));
 await p.goto(`https://dragonglow.freehosting.dev/?dg_lang=${lang}`,{waitUntil:'networkidle'});
 await p.evaluate(()=>document.fonts.ready);
 assert.equal(await p.evaluate(()=>document.documentElement.lang.startsWith('de')),lang==='de');
 const measure=()=>p.evaluate(()=>{const es=[...document.querySelectorAll('.dg-home-hero__sticker')];const a=es[0].getBoundingClientRect(),b=es[1].getBoundingClientRect();return {gap:a.left-b.right,labels:es.map(e=>{const t=e.querySelector('.font-label-sm'),s=getComputedStyle(t),c=getComputedStyle(e);return {font:s.fontSize,spacing:s.letterSpacing,lineHeight:s.lineHeight,width:e.offsetWidth,height:e.offsetHeight,top:c.top,left:c.left,right:c.right};})};});
 const widths=[320,360,390,639,640,768,1023,1024,1025,1080,1100,1200,1279,1280,1536];
 const before={};
 for(const w of widths){await p.setViewportSize({width:w,height:1000});before[w]=await measure();}
 if(lang==='de')assert(before[1536].gap<0);
 await p.addStyleTag({content:patch});
 for(const w of widths){
 await p.setViewportSize({width:w,height:1000});await p.mouse.move(0,0);
 const after=await measure();
 if(lang==='en'){assert.deepEqual(after.labels,before[w].labels,`English typography changed at ${w}`);assert(Math.abs(after.gap-before[w].gap)<0.5,`English geometry changed at ${w}`);}
 else{assert(after.gap>=8,`German rest gap at ${w}: ${after.gap}`);await p.locator('.dg-home-hero__product-frame').hover();await p.evaluate(()=>Promise.all(document.querySelector('.dg-home-hero__sticker').getAnimations().map(a=>a.finished)));const hover=await measure();assert(hover.gap>=4,`German hover gap at ${w}: ${hover.gap}`);await p.mouse.move(0,0);}
 results.push({lang,width:w,beforeGap:before[w].gap,afterGap:after.gap,font:after.labels[0].font});
 }
 await p.emulateMedia({reducedMotion:'reduce'});
 if(lang==='de'){await p.setViewportSize({width:1024,height:1000});assert((await measure()).gap>=8);await p.setViewportSize({width:1536,height:1000});await p.locator('.dg-home-hero__product-frame').screenshot({path:path.join(__dirname,'stickers-de-after.png')});}
 await p.close();
 }
 console.log(JSON.stringify({status:'PASS',results},null,2));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

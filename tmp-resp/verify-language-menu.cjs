const {chromium}=require('playwright');
const fs=require('fs');const path=require('path');
(async()=>{
const root=path.resolve(__dirname,'../wp-content/themes/dragon-glow');
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1024,height:768}});
await page.route('https://example.test/**',async route=>{const file=path.join(root,new URL(route.request().url()).pathname);await route.fulfill({path:file,contentType:'image/svg+xml'});});
await page.setContent('<html><head></head><body><header style="display:flex;justify-content:flex-end;padding:40px">'+fs.readFileSync(path.join(__dirname,'language-menu-preview.html'),'utf8')+'</header></body></html>');
await page.addStyleTag({content:fs.readFileSync(path.join(root,'style.css'),'utf8')});
await page.addStyleTag({content:fs.readFileSync(path.join(root,'assets/css/header-nav.css'),'utf8')});
await page.addScriptTag({content:fs.readFileSync(path.join(root,'assets/js/language-switcher.js'),'utf8')});
await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
const trigger=page.locator('summary'), menu=page.locator('.dg-language__panel');
await trigger.hover();await menu.waitFor({state:'visible'});
await page.locator('.dg-language__option').last().hover();
if(!await menu.isVisible())throw Error('Pointer bridge failed');
if(await page.locator('[aria-current]').count()!==1)throw Error('Selection marker');
const sizes=await menu.evaluate(el=>({width:el.getBoundingClientRect().width,options:[...el.querySelectorAll('a')].map(a=>({height:a.getBoundingClientRect().height,flagWidth:a.querySelector('img').getBoundingClientRect().width,flagHeight:a.querySelector('img').getBoundingClientRect().height,nameSize:getComputedStyle(a.querySelector('.dg-language__name')).fontSize,codeSize:getComputedStyle(a.querySelector('.dg-language__code')).fontSize}))}));
if(sizes.width!==192||sizes.options.some(o=>o.height<44||o.flagWidth!==24||o.flagHeight!==16||o.nameSize!=='14px'||o.codeSize!=='11px'))throw Error(JSON.stringify(sizes));
console.log('Compact dimensions:',JSON.stringify(sizes));
for(const width of [320,390,640,768,1024]){await page.setViewportSize({width,height:844});const box=await menu.boundingBox();if(box.x<0||box.x+box.width>width)throw Error('Panel overflow at '+width);}
await page.setViewportSize({width:1024,height:768});
await page.screenshot({path:path.join(__dirname,'language-menu-desktop.png')});
await page.keyboard.press('Escape');
if(await menu.isVisible())throw Error('Escape failed');
await trigger.focus();await page.keyboard.press('ArrowDown');
if(!await page.locator('.dg-language__option').first().evaluate(el=>el===document.activeElement))throw Error('Keyboard focus');
await page.keyboard.press('Escape');await page.mouse.move(0,0);
await page.setViewportSize({width:390,height:844});await trigger.click();
if(!await menu.isVisible())throw Error('Click failed');
const bounds=await menu.boundingBox();if(bounds.x<0||bounds.x+bounds.width>390)throw Error('Overflow');
await page.screenshot({path:path.join(__dirname,'language-menu-mobile.png')});
await page.mouse.click(5,300);if(await menu.isVisible())throw Error('Outside click');
console.log('PASS: hover, pointer bridge, current language, Escape, ArrowDown, click, outside close, mobile bounds');
// Verify the logged-in responsive placements with the existing disclosure markup.
await page.evaluate(()=>{
 const header=document.querySelector('header');
 header.className='header-nav header-nav--logged-in';
 const desktop=header.querySelector('[data-dg-language]');
 const actions=document.createElement('div');actions.className='dg-nav-actions';
 header.append(actions);actions.append(desktop);
 const drawer=document.createElement('div');drawer.id='dg-mobile-menu';drawer.className='is-open';
 drawer.style.cssText='position:static;transform:none;visibility:visible;opacity:1;width:280px;height:auto;';
 const section=document.createElement('div');section.className='dg-mobile-menu__language';
 section.append(desktop.cloneNode(true));drawer.append(section);document.body.append(drawer);
});
for(const width of [320,390,640,768,1023,1024,1440]){
 await page.setViewportSize({width,height:900});
 const desktop=page.locator('.dg-nav-actions > .dg-language');
 const visible=await desktop.isVisible();if(visible!==(width>=1024))throw Error('Desktop language visibility at '+width);
 if(width<1024){
  const drawerLanguage=page.locator('.dg-mobile-menu__language details');
  await drawerLanguage.evaluate(el=>el.open=true);
  const triggerSize=await drawerLanguage.evaluate(el=>({root:el.getBoundingClientRect().width,trigger:el.querySelector('summary').getBoundingClientRect().width,height:el.querySelector('summary').getBoundingClientRect().height,name:getComputedStyle(el.querySelector('.dg-language-switch__name')).display,code:getComputedStyle(el.querySelector('.dg-language-switch__label')).display}));
  if(triggerSize.root!==triggerSize.trigger||triggerSize.height<48||triggerSize.name==='none'||triggerSize.code!=='none')throw Error('Drawer trigger '+JSON.stringify(triggerSize));
  const layout=await drawerLanguage.locator('nav').evaluate(el=>({position:getComputedStyle(el).position,width:el.getBoundingClientRect().width,parent:el.parentElement.getBoundingClientRect().width}));
  if(layout.position!=='static'||layout.width>layout.parent)throw Error('Drawer language layout '+JSON.stringify(layout));
 }
}
await page.setViewportSize({width:390,height:844});
await page.screenshot({path:path.join(__dirname,'language-menu-drawer.png')});
console.log('PASS: drawer layout at 320/390/640/768/1023; desktop language restored at 1024/1440');
await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});

const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

(async () => {
 const browser = await chromium.launch({ headless: true, channel: 'chrome' });
 const page = await browser.newPage();
 await page.goto('https://dragonglow.freehosting.dev/my-account/', { waitUntil: 'domcontentloaded' });
 const theme = path.resolve('wp-content/themes/dragon-glow');
 const main = fs.readFileSync(path.join(theme, 'assets/css/main.css'), 'utf8');
 const tokens = fs.readFileSync(path.join(theme, 'style.css'), 'utf8');
 const css = fs.readFileSync(path.join(theme, 'assets/css/account.css'), 'utf8');
 const mobileStart = css.indexOf('/* Compact tablet dropdown,');
 const mobileEnd = css.indexOf('@media (min-width: 1024px)', mobileStart);
 const original = css.slice(0, mobileStart) + css.slice(mobileEnd);
 // Real theme-controlled markup, matching the inspected live account sidebar.
 await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600&display=swap"><link rel="stylesheet" href="https://dragonglow.freehosting.dev/wp-content/themes/dragon-glow/assets/css/material-symbols.css"><style>*{box-sizing:border-box}body{margin:0}.fixture{padding:20px}</style><style>${tokens}</style><style>${main}</style><style id="account-css">${original}</style></head><body><div class="fixture"><aside class="dg-account__sidebar" aria-label="Account navigation"><nav class="dg-account-nav" aria-label="Account navigation"><button type="button" class="dg-account-nav__toggle" aria-expanded="false" aria-controls="dg-account-nav-list"><span class="material-symbols-outlined dg-account-nav__toggle-icon">menu</span><span class="dg-account-nav__toggle-label">Navigation: Account details</span><span class="material-symbols-outlined dg-account-nav__chevron">expand_more</span></button><ul class="dg-account-nav__list" id="dg-account-nav-list" role="list">${[['space_dashboard','Dashboard'],['receipt_long','Orders'],['home','Addresses'],['manage_accounts','Account details']].map(([icon,label])=>`<li><a href="#" class="dg-account-nav__link ${label==='Account details'?'is-active':''}" ${label==='Account details'?'aria-current="page"':''}><span class="material-symbols-outlined dg-account-nav__icon">${icon}</span><span class="dg-account-nav__label">${label}</span>${label==='Orders'?'<span class="dg-account-nav__count">125</span>':''}</a></li>`).join('')}<li class="dg-account-nav__divider" role="separator" aria-hidden="true"></li><li><a href="#" class="dg-account-nav__link dg-account-nav__link--logout"><span class="material-symbols-outlined dg-account-nav__icon">logout</span><span class="dg-account-nav__label">Sign out</span></a></li></ul></nav></aside></div></body></html>`, { waitUntil:'networkidle' });
 await page.evaluate(() => document.fonts.ready);
 const measure = () => page.evaluate(() => {
  const nav=document.querySelector('nav'), button=nav.querySelector('button'), label=nav.querySelector('.dg-account-nav__toggle-label');
  return { nav:nav.getBoundingClientRect().height, toggle:button.getBoundingClientRect().height, label:label.getBoundingClientRect().height, padding:getComputedStyle(nav).padding, radius:getComputedStyle(nav).borderRadius, font:getComputedStyle(button).fontSize, overflow:document.documentElement.scrollWidth-innerWidth };
 });
 const results=[];
 for(const width of [320,390,640,641,768,834,1023,1024,1440]) {
  await page.setViewportSize({width,height:800});
  await page.evaluate(original=>{document.querySelector('#account-css').textContent=original;document.querySelector('nav').classList.remove('is-open');},original);
  await page.waitForTimeout(400);
  const before=await measure();
  await page.evaluate(css=>document.querySelector('#account-css').textContent=css,css);
  await page.waitForTimeout(400);
  const after=await measure();
  if(width>=641 && width<=1023){
   if(after.nav>59 || after.toggle<44 || after.label>20 || after.overflow>0 || after.nav>=before.nav) throw Error(`Tablet failed ${width}: ${JSON.stringify(after)}`);
  } else if(JSON.stringify(before)!==JSON.stringify(after)) throw Error(`Mobile/desktop changed ${width}`);
  await page.evaluate(()=>document.querySelector('nav').classList.add('is-open'));
  await page.waitForTimeout(400);
  const open=await page.evaluate(()=>({height:document.querySelector('nav').getBoundingClientRect().height, links:[...document.querySelectorAll('.dg-account-nav__link')].map(a=>({height:a.getBoundingClientRect().height,overflow:a.scrollWidth-a.clientWidth})),listOverflow:document.querySelector('ul').scrollHeight-document.querySelector('ul').clientHeight}));
  if(width<=1023 && (open.links.some(a=>a.height<44||a.overflow>0)||open.listOverflow>0)) throw Error(`Open menu failed ${width}`);
  results.push({width,before,after,open});
 }
 await page.setViewportSize({width:768,height:520});
 await page.evaluate(()=>document.querySelector('nav').classList.add('is-open'));
 await page.waitForTimeout(400);
 await page.screenshot({path:'tmp-resp/account-nav-tablet-open-768.png'});
 await page.evaluate(()=>document.querySelector('nav').classList.remove('is-open'));
 await page.waitForTimeout(400);
 await page.screenshot({path:'tmp-resp/account-nav-tablet-closed-768.png'});
 console.log(JSON.stringify(results,null,2));
 await browser.close();
})().catch(error=>{console.error(error);process.exit(1)});

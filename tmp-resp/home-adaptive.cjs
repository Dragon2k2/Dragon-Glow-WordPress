const {chromium}=require('playwright');
const {baseURL,openPage,sweepWidths}=require('./lib/target.cjs');
if(new URL(baseURL).hostname!=='localhost') throw Error(baseURL);
setTimeout(()=>process.exit(2),120000).unref();
function measure(){
 const home=document.querySelector('main.dg-home');
 const el=k=>home.querySelector('.dg-home-hero__'+k);
 const box=e=>e.getBoundingClientRect();
 const a=el('cta-primary'),b=el('cta-secondary'),f=el('product-frame');
 const gap=Math.round(box(el('sticker--1')).left-box(el('sticker--2')).right);
 const bad=[];
 for(const item of home.querySelectorAll('.dg-trust-badges__item,.dg-trust-badges__text,.dg-home-hero__stat,.dg-home-hero__badge,.dg-home-hero__sticker,.dg-home-hero__info-card,.dg-home-hero__orb,.dg-home-favorites__view-all,.dg-home-hero__cta-primary,.dg-home-hero__cta-secondary,.dg-home-hero__title')){
  if(item.clientWidth && item.scrollWidth>item.clientWidth+1)bad.push(item.classList[0]);
 }
 const restock=home.querySelector('.dg-info-card-restock');
 const lines=Math.round(restock.offsetHeight/parseFloat(getComputedStyle(restock).lineHeight));
 if(lines>restock.textContent.trim().split(/\s+/).length)bad.push('restock split');
 const reels=home.querySelector('.dg-home-instagram-header__cta-link');
 const [play,label,arrow]=Array.from(reels.children,box);
 const text=document.createRange();
 text.selectNodeContents(reels.children[1]);
 const arrowGap=Math.round(arrow.left-text.getBoundingClientRect().right);
 if(innerWidth>=768 && innerWidth<1024){
  if(text.getBoundingClientRect().left-play.right>10)bad.push('play whitespace');
  if(arrowGap>10)bad.push('reels whitespace');
  if(arrowGap<4 || label.left-play.right<4 || arrow.right>box(reels.parentElement).right+1 || reels.scrollWidth>reels.clientWidth+1)bad.push('reels overlap');
 }
 if(gap<0)bad.push('collision');
 if(innerWidth>=640 && Math.abs(box(a).top-box(b).top)>3)bad.push('CTA rows');
 const doc=document.documentElement.scrollWidth-innerWidth;
 const over=doc?Array.from(document.body.querySelectorAll('*')).filter(e=>box(e).right>=innerWidth+doc-1 && box(e).right<=innerWidth+doc+1).slice(0,2).map(e=>e.classList[0]):[];
 return {arrowGap,labelHeight:label.height,restock:`${restock.offsetWidth}px/${lines} lines`,card:el('info-card').offsetHeight,doc,over:over.join(),gap,frame:f.offsetWidth,cta:[a,b].map(e=>e.offsetWidth).join('/'),bad:[...new Set(bad)].join()};
}
(async()=>{const browser=await chromium.launch({channel:'chrome'});try{
 for(const lang of ['en','de']){
 const {page,done}=await openPage(browser,{path:'/',lang,width:1440});
 page.on('pageerror',e=>console.error(e.message));
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(()=>document.fonts.ready);
 console.log(lang,page.url(),await page.evaluate(()=>[document.querySelector('link[href*="home.css"]').href,document.querySelectorAll('main.dg-home section').length]));
 const rows=await sweepWidths(page,[320,360,390,430,480,639,640,767,768,800,820,912,960,1023,1024,1100,1152,1279,1280,1366,1440],measure,{settle:220});
 console.table(rows.filter(r=>r.doc||r.bad||[320,640,768,1024,1280,1440].includes(r.width)));
 if(rows.some(r=>r.bad||r.doc&&!r.over.includes('dg-nav-auth')))process.exitCode=1;
 await page.evaluate(()=>{
  for(const el of document.querySelectorAll('.dg-home-hero__actions [data-dg-loading-text],.dg-home-hero__sticker .font-label-sm,.dg-trust-badges__title,.dg-trust-badges__desc,.dg-home-hero__stat-label,.dg-home-instagram-header__description'))el.append(' '+el.textContent.trim()+' '+'W'.repeat(18));
 });
 const stress=await sweepWidths(page,[320,640,768,1024,1280,1440],measure,{settle:220});
 console.log('stress',stress.map(r=>[r.width,r.bad,r.doc]));
 if(stress.some(r=>r.bad||r.doc&&!r.over.includes('dg-nav-auth')))process.exitCode=1;
 await done();
 }
}finally{await browser.close()}})();
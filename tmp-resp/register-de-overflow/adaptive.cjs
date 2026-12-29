const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('../lib/target.cjs');
if (new URL(baseURL).hostname !== 'localhost') throw Error(baseURL);
setTimeout(() => process.exit(2), 100000).unref();
const widths = [320,325,330,335,340,360,375,390,430,480,600,638,639,640,641,660,680,700,720,740,767,768,800,1023,1024,1025,1040,1056,1080,1092,1093,1100,1152,1200,1279,1280,1440];
function measure() {
 const a = s => document.querySelector('.dg-account-auth__'+s);
 const form = s => document.querySelector('.dg-register-form__'+s);
 const grid = a('panel-grid').getBoundingClientRect();
 const issues = [], wraps = [];
 const eyebrow=a('form-eyebrow');
 const header=a('form-header').getBoundingClientRect();
 const start=eyebrow.firstElementChild.getBoundingClientRect().left;
 const end=eyebrow.lastElementChild.getBoundingClientRect().right;
 if(Math.abs((start+end-header.left-header.right)/2)>0.5) issues.push('eyebrow off center');
 const lines = el => {const r=document.createRange(); r.selectNodeContents(el);return r.getClientRects().length;};
 const check = (el,key) => {
  const rect = el.getBoundingClientRect();
  if (!rect.width) return;
  const boundary = el.closest('.dg-account-auth__panel-grid') ? grid : { left:0, right:innerWidth };
  if(rect.left<boundary.left-1 || rect.right>boundary.right+1 || (key!=='showcase-col' && el.scrollWidth>el.clientWidth+1) /* the decorative separator extends 20px into the grid gap */) issues.push(key);
 };
 for(const key of ['showcase-meta','member-badge','privilege-header','privilege-title','form-eyebrow','form-title','showcase-title','trust-badges','trust-badge','form-col','showcase-col']) {
  for(const el of document.querySelectorAll('.dg-account-auth__'+key)) {
   check(el,key);
   if(['privilege-title','form-title','showcase-title'].includes(key)&&lines(el)>1) wraps.push(key);
   if(key==='trust-badge' && el.offsetHeight>parseFloat(getComputedStyle(el).fontSize)*2.3) wraps.push('trust');
  }
 }
 for(const key of ['submit','checkbox-text','divider-text','social','label','row']) for(const el of document.querySelectorAll('.dg-register-form__'+key))check(el,key);
 for(const key of ['showcase-meta','privilege-header']) {
  const [first,last]=a(key).children;
  if(last && last.getBoundingClientRect().top>=first.getBoundingClientRect().bottom)wraps.push(key);
 }
 if(innerWidth>=1024 && innerWidth<1280) {
  const newsletter=document.querySelector('input[name="newsletter"] + .dg-register-form__checkbox-text');
  if(lines(newsletter)!==1) wraps.push('newsletter');
  const terms=document.querySelector('input[name="terms"] + .dg-register-form__checkbox-text');
  // Inline links and the required marker produce multiple rectangles on one line.
  if(terms.offsetHeight>parseFloat(getComputedStyle(terms).lineHeight)+1) wraps.push('terms');
 }
 if(lines(form('submit').lastElementChild)>1) wraps.push('CTA');
 if(lines(form('divider-text').children[1])>1) wraps.push('divider');
 const [left,label,right]=Array.from(form('divider').children,el=>el.getBoundingClientRect());
 if(left.right>label.left+0.5 || right.left<label.right-0.5) issues.push('divider overlap');
 if(Math.abs(left.width-right.width)>0.5 || Math.abs(label.x+label.width/2-(left.left+right.right)/2)>0.5) issues.push('divider alignment');
 if(innerWidth>=1024 && lines(form('divider-text').children[1])===1 && left.width<1) issues.push('missing divider lines');
 const crest=a('crest-text');
 check(a('crest-ornaments'),'crest');
 if(lines(crest)>1) wraps.push(`crest:${crest.clientWidth}px/${a('crest-ornaments').clientWidth}px`);
 const cards=document.querySelectorAll('.dg-account-auth__privilege-card');
 if(cards.length!==3) issues.push('card count');
 for(const card of cards) {
  const num=card.querySelector('.dg-account-auth__privilege-num');
  const center=el=>{const rect=el.getBoundingClientRect();return rect.top+rect.height/2;};
  const delta=center(num)-center(card);
  if(Math.abs(delta)>0.5) issues.push(`${num.textContent}: ${delta.toFixed(1)}px`);
  if(innerWidth<640) {
   const size=key=>parseFloat(getComputedStyle(card.querySelector('.dg-account-auth__privilege-'+key)).fontSize);
   if(size('title')<=size('text')) issues.push('title not larger than description');
  }
 }
 const panel=a('panel-inner').getBoundingClientRect();
 const gaps=Array.from(cards,card=>{
  const range=document.createRange();
  range.selectNodeContents(card.querySelector('h4'));
  return card.querySelector('p').getBoundingClientRect().top-range.getBoundingClientRect().bottom;
 });
 return {gaps,doc:document.documentElement.scrollWidth-innerWidth,x:Math.round(panel.x),col:a('form-col').clientWidth,card:a('privilege-header').clientWidth,issues:[...new Set(issues)].join(','),wraps:wraps.join(',')};
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {for(const lang of ['de','en']){
  const {page,done}=await openPage(browser,{path:'/register/',lang,width:320});
  page.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
  await page.evaluate(()=>document.fonts.ready);
  console.log(lang,page.url(),await page.evaluate(()=>document.querySelector('link[href*="register.css"]').href));
  const rows=await sweepWidths(page,widths,measure,{settle:160});
  const desktop=rows.find(r=>r.width===1440);
  for(const row of rows.filter(r=>r.width>=768 && r.width<1024)) {
   if(row.gaps.some((gap,i)=>Math.abs(gap-desktop.gaps[i])>0.5)) row.issues+=' privilege spacing';
  }
  console.table(rows.filter(r=>r.issues||r.doc||r.wraps||[768,800,1023,1440].includes(r.width)));
  if(rows.some(r=>r.doc||r.issues||r.wraps||(r.width<640&&r.x!==20)))process.exitCode=1;
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{for(const selector of ['.dg-register-form__submit span:last-child','.dg-register-form__divider-text span:nth-child(2)','.dg-account-auth__privilege-title','.dg-account-auth__trust-badge','.dg-register-form__checkbox-text','.dg-account-auth__form-eyebrow > span:not([aria-hidden])','.dg-account-auth__showcase-meta .dg-account-auth__eyebrow','.dg-account-auth__member-badge','.dg-account-auth__privilege-badge','.dg-account-auth__crest-text','.dg-account-auth__brand-tagline']){const el=document.querySelector(selector);el.append(' '+el.innerText+' '+'W'.repeat(40));}});
  const stress=await sweepWidths(page,[320,639,640,768,1024,1280],measure,{settle:150});
  console.log('stress failures',stress.filter(r=>r.doc||r.issues).map(r=>[r.width,r.doc,r.issues]));
  if(stress.some(r=>r.doc||r.issues))process.exitCode=1;
  await done();
 }}finally{await browser.close()}
})();

const {chromium}=require('playwright');
const {baseURL,openPage,sweepWidths}=require('./lib/target.cjs');
const assert=require('node:assert/strict');
if(new URL(baseURL).hostname!=='localhost') throw Error('Local only');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {
 for(const lang of ['en','de']){
 const {page,done}=await openPage(browser,{path:'/',lang});
 await page.addStyleTag({path:'wp-content/themes/dragon-glow/assets/css/checkout-page.css'});
 await page.evaluate(lang=>{
 document.body.innerHTML=`<div class="dg-checkout-layout__container"><div class="dg-checkout-layout__grid"><div class="dg-checkout-layout__form"></div><div class="dg-checkout-layout__sidebar"><div class="dg-checkout-summary dg-checkout-layout__summary"><div class="dg-review__totals"><div class="dg-review-tax dg-review__line"><span>Tax:</span><span><span class="woocommerce-Price-amount"><bdi>$25,483.50</bdi></span></span></div><div class="dg-review__shipping"><span>${lang==='de'?'Gutschein':'Coupon'}: glow20</span><span>-<span class="woocommerce-Price-amount amount">${lang==='de'?'32.360 €':'$32,360'}</span> <a role="button" class="woocommerce-remove-coupon" data-coupon="glow20">[Remove]</a></span></div></div></div></div></div></div>`;
 return document.fonts.ready.then(()=>true);
 },lang);
 const measure=()=>{
 const line=document.querySelector('.dg-review__shipping'),[label,value]=line.children;
 const range=document.createRange();range.selectNodeContents(label);
 const boxes=[...range.getClientRects(),value.firstElementChild.getBoundingClientRect(),value.lastElementChild.getBoundingClientRect()];
 const size=el=>getComputedStyle(el).fontSize;
 const tax=document.querySelector('.dg-review-tax');
 const same=size(label)===size(tax.firstElementChild)&&size(value.firstElementChild)===size(tax.querySelector('.woocommerce-Price-amount'));
 return {same,coupon:size(label),tax:size(tax.firstElementChild),available:line.clientWidth,one:Math.max(...boxes.map(r=>r.top))<Math.min(...boxes.map(r=>r.bottom)),overflow:line.scrollWidth-line.clientWidth,button:boxes.at(-1).width};
 };
 const rows=await sweepWidths(page,[320,360,367,368,369,390,639,640,641,768,1023,1024,1025,1050,1100,1111,1112,1152,1200,1279,1280,1440],measure);
 console.log(lang,rows.find(r=>r.width===1024),rows.filter(r=>!r.one||r.overflow||r.button!==28));
 assert(rows.every(r=>r.same&&r.one&&!r.overflow&&r.button===28));
 await page.evaluate(()=>{document.querySelector('.dg-review__shipping span').textContent='Coupon: VERYLONGCOUPONWITHOUTSPACES123456789';document.querySelector('.amount').textContent='1.234.567,89 €'});
 const stress=await sweepWidths(page,[320,390,640,1024,1100,1279],measure);assert(stress.every(r=>!r.overflow&&r.button===28));await done();
 }
 }finally{await browser.close()}
})();
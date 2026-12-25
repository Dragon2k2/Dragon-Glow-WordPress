const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const {openPage,sweepWidths,baseURL}=require('./lib/target.cjs');
if(baseURL!=='http://localhost/wordpress-6.8.3-vi/wordpress')throw Error('Local only');
const key=execFileSync('C:/xampp/mysql/bin/mysql.exe',['-u','root','-BN','dg_local','-e',"SELECT d.order_key FROM wp_wc_order_operational_data d JOIN wp_wc_orders o ON d.order_id=o.id WHERE o.id=131 AND o.billing_email LIKE 'dg-qa-buy-%@example.invalid'"]).toString().trim();
if(!key)throw Error('No local QA order');
(async()=>{const browser=await chromium.launch({channel:'chrome'});try{
for(const lang of process.argv.slice(2)){
const {page,done}=await openPage(browser,{path:'/checkout/order-received/131/',query:{key},lang,reducedMotion:'reduce'});
console.log(lang,await page.evaluate(()=>[document.querySelector('link[href*="thankyou.css"]')?.href,document.querySelector('.dg-bacs-qr')?.dataset.country,document.querySelectorAll('.dg-bacs-qr__canvas').length]));
await page.waitForSelector('.dg-bacs-qr__code canvas',{timeout:10000});
await page.evaluate(()=>document.fonts.ready);
const rows=await sweepWidths(page,[320,390,639,640,768,1024,1280,1440],()=>{const rect=s=>document.querySelector(s).getBoundingClientRect();const f=rect('.dg-bacs-qr__canvas'),q=rect('.dg-bacs-qr__code canvas'),b=document.querySelector('.dg-bacs-qr__body');return {frame:[f.width,f.height],qr:[q.width,q.height],body:b.clientWidth,overflow:b.scrollWidth-b.clientWidth,doc:document.documentElement.scrollWidth-innerWidth}});
console.table(rows);if(rows.some(r=>r.qr[0]!==r.qr[1]||r.frame[0]!==r.frame[1]||r.overflow>0||r.qr[0]<1))process.exitCode=1;
if(lang==='en')await page.locator('.dg-bacs-qr').screenshot({path:'tmp-resp/qr-layout-local.png',mask:[page.locator('.dg-bacs-qr__code canvas')],maskColor:'#eee'});
await page.locator('.dg-bacs-qr__details summary').click();
const expanded=await sweepWidths(page,[320,640,768,1024],()=>{const q=document.querySelector('.dg-bacs-qr__code canvas').getBoundingClientRect(),b=document.querySelector('.dg-bacs-qr__body');return {square:q.width===q.height,overflow:b.scrollWidth-b.clientWidth}});console.log('Expanded',expanded);if(expanded.some(r=>!r.square||r.overflow))process.exitCode=1;
await done();}
}finally{await browser.close()}})().catch(e=>{console.error(e.message.replace(/key=[^ &]+/g,'key=hidden'));process.exitCode=1});
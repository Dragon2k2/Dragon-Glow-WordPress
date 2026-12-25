'use strict';
const {chromium}=require('playwright');
const {baseURL,urlFor,sweepWidths}=require('./lib/target.cjs');
const {execFileSync}=require('node:child_process');
if(baseURL!=='http://localhost/wordpress-6.8.3-vi/wordpress') throw Error('Local only');
const sql=q=>execFileSync('C:/xampp/mysql/bin/mysql.exe',['-u','root','-BN','dg_local','-e',q],{encoding:'utf8'}).trim();
function check(name,ok,data){ console.log(ok?'PASS':'FAIL',name,data); if(!ok) process.exitCode=1; }
async function run(browser,mode){
 const lang=mode.endsWith('de')?'de':'en', buy=mode.startsWith('buy'), all=mode.startsWith('all');
 const headers={'X-DG-Local-QA':'orders-1225'};if(mode.includes('fail'))headers['X-DG-FAIL']='yes';
 const ctx=await browser.newContext({extraHTTPHeaders:headers,reducedMotion:'reduce'});
 const page=await ctx.newPage(); page.setDefaultTimeout(20000);
 await page.route('**/*',r=>{
 const host=new URL(r.request().url()).hostname;
 return host!=='localhost'||r.request().resourceType()==='image'?r.abort():r.continue();});
 page.on('pageerror',e=>e.message==='tailwind is not defined'?console.log('Blocked CDN:',e.message):check('JS',false,e.message));
 page.on('response',r=>{if(r.status()>=500)check('HTTP',false,r.status());});
 const go=(path,query)=>page.goto(urlFor({path,lang,query}),{waitUntil:'domcontentloaded'});
 const layout=async name=>{const rows=await sweepWidths(page,[390,640,768,1024,1280],()=>({overflow:document.documentElement.scrollWidth-innerWidth}));check(name,rows.every(x=>!x.overflow),rows.map(x=>x.overflow));};
 const cart=()=>page.evaluate(()=>Object.values(JSON.parse(document.querySelector('[data-qty-pricing]')?.dataset.qtyPricing||'{"lines":{}}').lines).map(l=>[l.quantity,l.subtotal]));
 const email=`dg-qa-${mode}-${Date.now()}@example.invalid`;
 console.log(mode);
 await go(buy?'/product/radiant-sun-shield/':'/cart/',{'add-to-cart':89,quantity:2});
 if(buy)await page.locator('[data-buy-now]:visible').first().click();
 else{
 await go('/cart/',{'add-to-cart':90});await layout('Cart');
 const before=await cart();check('Cart lines',before.length===2,before);
 const boxes=page.locator('.dg-cart-row__select');if(all)await boxes.first().check();await boxes.nth(1).check();
 await page.locator('[data-dg-cart-checkout-with-selected]').click();
 }
 await page.waitForURL('**/checkout/**',{waitUntil:'domcontentloaded'});await layout('Checkout');
 const review=page.locator('.dg-review-totals').first();console.log('initial',await review.innerText());
 const button=page.locator('#place_order');
 if(!await page.locator('input[value="bacs"]').count())throw Error('Missing offline gateway');
 if(mode.startsWith('fail')){const before=Number((await sql(`SELECT COUNT(*) FROM wp_wc_orders WHERE billing_email LIKE 'dg-qa-${mode}-%@example.invalid'`))||0); for(const [key,v] of Object.entries({email,first_name:'Local',last_name:'QA',address_1:'123 Test Road',city:'San Francisco',postcode:'94105',phone:'4155550100'}))await page.locator('#billing_'+key).fill(v); await page.locator('#billing_country').selectOption('US',{force:true});await page.locator('#billing_state').selectOption('CA',{force:true}); await page.locator('#place_order').click();await page.waitForTimeout(2200);const failed=sql(`SELECT id,status,total_amount FROM wp_wc_orders WHERE billing_email='${email}'`);const error=await page.locator('.woocommerce-error').allInnerTexts();const receiptUrl=page.url();await go('/cart/');const kept=await cart();check('Gateway failure remains retryable; cart retained',receiptUrl.includes('/checkout/')&&failed.includes('wc-pending')&&failed.includes('51.00000000')&&error.some(e=>e.includes('QA simulated decline'))&&kept.length===2,{receiptUrl,failed,error,cart:kept});await ctx.close();return;}
 if(mode==='selected'){await button.click();await page.waitForTimeout(1800);console.log('invalid',await page.locator('form.checkout :invalid,.woocommerce-error,.woocommerce-invalid').count());}
 for(const [key,v] of Object.entries({email,first_name:'Local',last_name:'QA',address_1:'123 Test Road',city:'San Francisco',postcode:'94105',phone:'4155550100'}))await page.locator('#billing_'+key).fill(v);
 await page.locator('#billing_country').selectOption('US',{force:true});await page.locator('#billing_state').selectOption('CA',{force:true});
 await page.locator('#billing_postcode').blur();await page.waitForTimeout(2500);
 const totals=await review.innerText();console.log('review',totals);
 if (lang==='de') check('EUR shipping conversion',totals.includes('4,67')&&totals.includes('47,63'),totals);
 else check('USD shipping total',totals.includes('$5.00')&&totals.includes('$51.00'),totals);
 await button.click();
 try{await page.waitForURL('**/order-received/**',{waitUntil:'domcontentloaded',timeout:25000});}catch{console.log('blocked', (await page.locator('main').first().innerText()).slice(0,450),(await page.locator('main').first().innerText()).slice(-500));throw Error('No receipt');}
 await layout('Receipt');
 const receipt=async()=>page.locator('.dg-thankyou-item').allInnerTexts();
 const items=await receipt();console.log('receipt',items,await page.locator('.dg-thankyou-meta-value--accent').allInnerTexts());
 await page.reload({waitUntil:'domcontentloaded'});check('Receipt reload',items.length===(all?2:1)&&JSON.stringify(items)===JSON.stringify(await receipt()),items.length);
 const db=sql(`SELECT o.id,o.status,o.currency,o.total_amount,i.order_item_type,i.order_item_name, m.meta_key,m.meta_value FROM wp_wc_orders o JOIN wp_woocommerce_order_items i ON i.order_id=o.id LEFT JOIN wp_woocommerce_order_itemmeta m ON i.order_item_id=m.order_item_id AND m.meta_key IN ('_qty','_line_total','cost') WHERE billing_email='${email}' ORDER BY i.order_item_id`);console.log(db);
 check('Stored order',db.includes('Radiant Sun Shield')&&db.includes('Radiant Balance Toner')===all&&new Set(db.split('\n').map(l=>l.split('\t')[0])).size===1,mode);
 await go('/cart/');const after=await cart();check('Remaining cart',all?after.length===0:after.length===1&&after[0][0]===2&&after[0][1]>0,after);
 await ctx.close();
}
(async()=>{const browser=await chromium.launch({channel:'chrome'});try{for(const m of process.argv.slice(2)){if(!/^(buy|selected|all|fail)(de)?$/.test(m))throw Error('Unknown case');await run(browser,m);}}finally{await browser.close();}})();

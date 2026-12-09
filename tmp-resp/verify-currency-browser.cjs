const assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async () => {
 const browser = await chromium.launch({headless:true,channel:'msedge'});
 const page = await browser.newPage();
 const errors = [];
 page.on('pageerror', e => errors.push(e.message));
 for (const language of ['de','en','de']) {
  const data = await (await fetch('http://127.0.0.1:9414/currency-verify.php?dg_lang='+language)).json();
  const de = language === 'de';
  assert.equal(data.currency, de ? 'EUR' : 'USD');
  assert.equal(Number(data.first), de ? 152 : 190);
  assert.equal(data.first,data.second);
  assert.equal(Number(data.price),de ? 80 : 100);
  assert.equal(data.raw,'100');
  assert.equal(data.orderCurrency,data.currency);
  assert.ok(data.historicUSD.includes('$'));
  assert.ok(Math.abs(Object.values(data.flatRate)[0] - (de ? 15.6 : 19.5))<0.00001);
  console.log('PASS real WooCommerce totals/coupons/shipping/order/variation cache:',language);
 }
 for (const width of [640,768,1024]) {
  await page.setViewportSize({width,height:900});
  await page.goto('http://127.0.0.1:9414/?post_type=product&dg_lang=de&max_price=85',{waitUntil:'networkidle'});
  const state = await page.evaluate(() => ({ prices:[...document.querySelectorAll('.dg-product-price')].map(e=>e.textContent), label:document.querySelector('#price-max-label').textContent, formatted:window.DGMoney.format(100,true), overflow:document.documentElement.scrollWidth > innerWidth, fatal:document.body.innerText.includes('Fatal error') }));
  assert.ok(state.prices.some(p=>p.includes('80,00')&&p.includes('€')));
  assert.ok(state.label.includes('85,00') && state.label.includes('€'));
  assert.ok(state.formatted.includes('80,00')&&state.formatted.includes('€'));
  assert.equal(state.fatal,false);
  console.log('PASS browser EUR prices/filter/shared formatter:',width,'overflow:',state.overflow);
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.ok(await page.locator('.dg-product-price').first().isVisible());
 await page.goto('http://127.0.0.1:9414/?post_type=product&dg_lang=en',{waitUntil:'networkidle'});
 assert.ok((await page.locator('.dg-product-price').first().textContent()).includes('$'));
 console.log('PASS English restores USD; reduced motion preserves price visibility');
 assert.deepEqual(errors,[]);
 await browser.close();
 console.log('ALL BROWSER/WOOCOMMERCE CHECKS PASSED');
})().catch(error=>{console.error(error);process.exit(1);});

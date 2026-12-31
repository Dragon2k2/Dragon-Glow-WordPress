'use strict';
const { chromium } = require('playwright');
const { baseURL } = require('../lib/target.cjs');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
    const page = await ctx.newPage();
    await page.route('**/*', r => r.request().resourceType() === 'image' ? r.abort() : r.continue());
    await page.goto(baseURL + '/shop/?dg_lang=de', { waitUntil: 'domcontentloaded' });
    await page.locator('.dg-add-to-cart').first().click();
    await page.waitForTimeout(2500);
    console.log('after add:', page.url(), (await page.locator('body').innerText()).includes('Warenkorb'));
    await page.goto(baseURL + '/cart/?dg_lang=de', { waitUntil: 'domcontentloaded' });
    console.log('cart body:', (await page.locator('body').innerText()).slice(400, 700));
    await page.waitForSelector('.dg-qty-stepper');
    const info = await page.evaluate(() => {
      const s = document.querySelector('.dg-qty-stepper');
      return {
        key: s.dataset.cartKey, qty: s.dataset.qty, max: s.dataset.maxQty,
        value: s.querySelector('.dg-qty-value')?.textContent,
        role: s.querySelector('.dg-qty-value')?.getAttribute('role'),
        tab: s.querySelector('.dg-qty-value')?.getAttribute('tabindex'),
        scripts: [...document.scripts].map(x => x.src).filter(x => /cart\.js/.test(x)),
        stepperRect: s.getBoundingClientRect().toJSON(),
        valueRect: s.querySelector('.dg-qty-value').getBoundingClientRect().toJSON(),
      };
    });
    console.log(JSON.stringify(info, null, 2));
    await ctx.close();
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

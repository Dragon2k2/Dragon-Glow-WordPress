'use strict';
const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/cart/', waitFor: '#dg-cart-form' });
    const info = await page.evaluate(() => {
      const steppers = [...document.querySelectorAll('.dg-qty-stepper')];
      return {
        count: steppers.length,
        version: [...document.scripts].map(s => s.src).filter(s => s.includes('cart.js')),
        steppers: steppers.map(s => ({
          key: s.dataset.cartKey, qty: s.dataset.qty, max: s.dataset.maxQty,
          value: s.querySelector('.dg-qty-value')?.textContent,
          role: s.querySelector('.dg-qty-value')?.getAttribute('role'),
          tab: s.querySelector('.dg-qty-value')?.getAttribute('tabindex'),
          rect: s.querySelector('.dg-qty-value')?.getBoundingClientRect().toJSON(),
        })),
      };
    });
    console.log(JSON.stringify(info, null, 2));
    await done();
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

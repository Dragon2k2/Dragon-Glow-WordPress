'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-account-field__row-label' });
    await page.setViewportSize({ width: 320, height: 900 });
    await page.waitForTimeout(30);
    const info = await page.evaluate(() => {
      const row = document.querySelector('.dg-login__panel-col .dg-account-field__row-label');
      const chain = [];
      let e = row;
      while (e && e !== document.body) {
        const cs = getComputedStyle(e);
        chain.push({ tag: e.tagName, cls: e.className, w: +e.getBoundingClientRect().width.toFixed(1), pad: cs.padding, border: cs.borderLeftWidth, gap: cs.gap, margin: cs.margin });
        e = e.parentElement;
      }
      return chain;
    });
    console.log(JSON.stringify(info, null, 1));
    await done();
  } finally {
    await browser.close();
  }
})();

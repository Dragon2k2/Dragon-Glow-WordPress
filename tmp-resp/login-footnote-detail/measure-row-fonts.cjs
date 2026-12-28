'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-account-field__row-label' });
      for (const w of [1024, 1100, 1279, 1280]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(50);
        const d = await page.evaluate(() => [...document.querySelectorAll('.dg-account-field__row-label')].map(row => {
          const label = row.querySelector('label');
          const side = row.querySelector('.dg-account-field__hint, .dg-account-form__link');
          const cs = getComputedStyle(label), ss = getComputedStyle(side);
          return {
            label: label.textContent.trim(), labelFS: cs.fontSize, labelLS: cs.letterSpacing, labelFF: cs.fontFamily.split(',')[0],
            side: side.textContent.trim(), sideClass: side.className, sideFS: ss.fontSize, sideLS: ss.letterSpacing, sideFF: ss.fontFamily.split(',')[0],
          };
        }));
        console.log(lang.toUpperCase(), w, JSON.stringify(d));
      }
      await done();
    }
  } finally { await browser.close(); }
})();

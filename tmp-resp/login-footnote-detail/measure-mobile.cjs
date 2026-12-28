'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-login__frame' });
      for (const w of [320, 360, 390, 430, 480, 639, 640]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(50);
        const d = await page.evaluate(() => {
          const doc = document.documentElement;
          const ovf = doc.scrollWidth - doc.clientWidth;
          // Find elements whose rect extends beyond the viewport right edge
          const beyond = [];
          document.querySelectorAll('body *').forEach(el => {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.right > doc.clientWidth + 1 && getComputedStyle(el).visibility !== 'hidden') {
              beyond.push({ tag: el.tagName.toLowerCase(), cls: (el.className && typeof el.className === 'string') ? el.className.slice(0, 70) : '', txt: (el.textContent || '').trim().slice(0, 40), right: Math.round(r.right), w: Math.round(r.width) });
            }
          });
          const row = [...document.querySelectorAll('.dg-account-field__row-label')].map(r => {
            const l = r.querySelector('label'), s = r.querySelector('.dg-account-field__hint, .dg-account-form__link');
            return {
              label: l.textContent.trim(), side: s.textContent.trim(),
              rowW: Math.round(r.getBoundingClientRect().width),
              labelRight: Math.round(l.getBoundingClientRect().right),
              sideRight: Math.round(s.getBoundingClientRect().right),
              gap: Math.round((s.getBoundingClientRect().left - l.getBoundingClientRect().right)*10)/10,
            };
          });
          return { ovf, beyond: beyond.slice(0, 12), row };
        });
        console.log(lang.toUpperCase(), w, JSON.stringify(d));
      }
      await done();
    }
  } finally { await browser.close(); }
})();

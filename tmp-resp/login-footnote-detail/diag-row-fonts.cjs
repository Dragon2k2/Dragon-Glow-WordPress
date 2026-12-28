'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-account-field__row-label' });
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.waitForTimeout(80);
    const d = await page.evaluate(() => [...document.querySelectorAll('.dg-account-field__row-label')].map(row => {
      const l = row.querySelector('label'), s = row.querySelector('.dg-account-field__hint, .dg-account-form__link');
      const lc = getComputedStyle(l), sc = getComputedStyle(s);
      const r = document.createRange(); r.selectNodeContents(l);
      return {
        label: l.textContent.trim(), side: s.textContent.trim(),
        labelRect: l.getBoundingClientRect().toJSON(), sideRect: s.getBoundingClientRect().toJSON(),
        labelStyle: { fs: lc.fontSize, ls: lc.letterSpacing, fw: lc.fontWeight, fst: lc.fontStyle, lh: lc.lineHeight, tt: lc.textTransform, ff: lc.fontFamily, color: lc.color },
        sideStyle: { fs: sc.fontSize, ls: sc.letterSpacing, fw: sc.fontWeight, fst: sc.fontStyle, lh: sc.lineHeight, tt: sc.textTransform, ff: sc.fontFamily, color: sc.color },
        labelTextRect: r.getBoundingClientRect().toJSON(),
      };
    }));
    console.log(JSON.stringify(d, null, 2));
    await page.screenshot({ path: 'tmp-resp/login-footnote-detail/de-1024-row-labels.png' });
    await done();
  } finally { await browser.close(); }
})();

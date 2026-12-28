'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['de', 'en']) {
      const { page, done } = await openPage(browser, { lang, path: '/register/?redirect_to=https%3A%2F%2Fdragonglow.freehosting.dev%2Flogin%2F%3Fdg_lang%3Dde%26i%3D1', waitFor: '.dg-register-form__divider' });
      for (const w of [320, 340, 360, 390, 430, 480, 560, 639, 640, 768, 1024, 1280]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => {
          const panel = document.querySelector('.dg-account-auth__panel-grid');
          const pcs = getComputedStyle(panel), pa = panel.getBoundingClientRect();
          const innerLeft = pa.left + parseFloat(pcs.paddingLeft), innerRight = pa.right - parseFloat(pcs.paddingRight);
          const el = document.querySelector('.dg-register-form__divider-text');
          const div = document.querySelector('.dg-register-form__divider');
          const r = el.getBoundingClientRect(), dr = div.getBoundingClientRect(), cs = getComputedStyle(el);
          return {
            text: el.textContent.replace(/\s+/g, ' ').trim(),
            innerLeft: +innerLeft.toFixed(1), innerRight: +innerRight.toFixed(1),
            left: +r.left.toFixed(1), right: +r.right.toFixed(1), w: +r.width.toFixed(1),
            divLeft: +dr.left.toFixed(1), divRight: +dr.right.toFixed(1),
            leftGap: +(r.left - innerLeft).toFixed(1), rightGap: +(innerRight - r.right).toFixed(1),
            fs: cs.fontSize, ls: cs.letterSpacing, pad: cs.paddingLeft,
            docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
        console.log(lang.toUpperCase(), w, JSON.stringify(d));
      }
      await done();
    }
  } finally { await browser.close(); }
})();

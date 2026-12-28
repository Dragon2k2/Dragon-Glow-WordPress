'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['de', 'en']) {
      const { page, done } = await openPage(browser, { lang, path: '/register/', waitFor: '.dg-account-auth__form-eyebrow' });
      for (const w of [320, 340, 360, 390, 430, 480, 560, 639, 640, 768, 1024, 1280]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => {
          const panel = document.querySelector('.dg-account-auth__panel-grid');
          const pcs = getComputedStyle(panel), pa = panel.getBoundingClientRect();
          const innerLeft = pa.left + parseFloat(pcs.paddingLeft), innerRight = pa.right - parseFloat(pcs.paddingRight);
          const el = document.querySelector('.dg-account-auth__form-eyebrow');
          const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
          const title = document.querySelector('.dg-account-auth__form-title').getBoundingClientRect();
          return {
            text: el.textContent.trim(),
            innerLeft: +innerLeft.toFixed(1), innerRight: +innerRight.toFixed(1),
            left: +r.left.toFixed(1), right: +r.right.toFixed(1), w: +r.width.toFixed(1),
            leftGap: +(r.left - innerLeft).toFixed(1), rightGap: +(innerRight - r.right).toFixed(1),
            fs: cs.fontSize, ls: cs.letterSpacing, gap: cs.gap,
            lines: new Set([...(() => { const rg = document.createRange(); rg.selectNodeContents(el); return [...rg.getClientRects()]; })()].map(x => Math.round(x.top))).size,
            titleLines: new Set([...(() => { const rg = document.createRange(); rg.selectNodeContents(document.querySelector('.dg-account-auth__form-title')); return [...rg.getClientRects()]; })()].map(x => Math.round(x.top))).size,
            titleTop: +title.top.toFixed(1),
            docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
        console.log(lang.toUpperCase(), w, JSON.stringify(d));
      }
      await done();
    }
  } finally { await browser.close(); }
})();

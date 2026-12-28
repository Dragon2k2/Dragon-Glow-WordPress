'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [1024, 1060, 1100, 1152, 1200, 1240, 1279, 1280, 1440];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-account-field__row-label' });
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(50);
        const d = await page.evaluate(() => {
          const row = document.querySelector('.dg-account-field__row-label');
          const label = row.querySelector('label');
          const hint = row.querySelector('.dg-account-field__hint');
          const rr = row.getBoundingClientRect(), lr = label.getBoundingClientRect(), hr = hint.getBoundingClientRect();
          const cs = getComputedStyle(row);
          const lcs = getComputedStyle(label), hcs = getComputedStyle(hint);
          const r = document.createRange(); r.selectNodeContents(label);
          return {
            rowW: Math.round(rr.width*10)/10,
            labelText: label.textContent.trim(),
            labelFS: lcs.fontSize, labelLS: lcs.letterSpacing, labelLines: new Set([...r.getClientRects()].map(x=>Math.round(x.top))).size,
            labelW: Math.round(lr.width*10)/10, labelSW: label.scrollWidth,
            hintFS: hcs.fontSize, hintW: Math.round(hr.width*10)/10,
            gapCSS: cs.gap, gapPx: Math.round((hr.left - lr.right)*10)/10,
            flexWrap: cs.flexWrap, rowTop: Math.round(rr.top*10)/10,
            hintTop: Math.round(hr.top*10)/10, labelTop: Math.round(lr.top*10)/10,
            ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
        console.log(lang.toUpperCase(), w, JSON.stringify(d));
      }
      await done();
    }
  } finally { await browser.close(); }
})();

'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [1024, 1060, 1100, 1152, 1200, 1240, 1279, 1280, 1440];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/register/', waitFor: '.dg-account-auth__privilege-header' });
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(60);
        const d = await page.evaluate(() => {
          const headers = [...document.querySelectorAll('.dg-account-auth__privilege-header')];
          return headers.map(h => {
            const t = h.querySelector('.dg-account-auth__privilege-title');
            const b = h.querySelector('.dg-account-auth__privilege-badge');
            const hr = h.getBoundingClientRect(), tr = t.getBoundingClientRect(), br = b.getBoundingClientRect();
            const cs = getComputedStyle(h);
            const r = document.createRange(); r.selectNodeContents(t);
            return {
              title: t.textContent.trim(),
              gapCSS: cs.gap,
              gapPx: Math.round((br.left - tr.right) * 10) / 10,
              rightSpace: Math.round((hr.right - br.right) * 10) / 10,
              tW: Math.round(tr.width * 10) / 10,
              tSW: t.scrollWidth,
              tLines: new Set([...r.getClientRects()].map(x => Math.round(x.top))).size,
              bW: Math.round(br.width * 10) / 10,
              fs: getComputedStyle(t).fontSize,
              ls: getComputedStyle(t).letterSpacing,
              ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            };
          });
        });
        console.log(lang.toUpperCase(), w, JSON.stringify(d[0]));
      }
      await done();
    }
  } finally {
    await browser.close();
  }
})();

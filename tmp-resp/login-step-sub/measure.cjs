'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 340, 360, 390, 414, 480, 560, 639, 640, 768];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-login__step-sub' });
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(40);
        const d = await page.evaluate(() => [...document.querySelectorAll('.dg-login__step')].map(s => {
          const l = s.querySelector('.dg-login__step-label');
          const sub = s.querySelector('.dg-login__step-sub');
          const cs = getComputedStyle(sub);
          const range = document.createRange();
          range.selectNodeContents(sub);
          const lines = [...new Set([...range.getClientRects()].map(r => Math.round(r.top)))].length;
          return {
            label: l.textContent.trim(),
            text: sub.textContent.trim(),
            lines,
            h: +sub.getBoundingClientRect().height.toFixed(1),
            w: +sub.getBoundingClientRect().width.toFixed(1),
            fs: cs.fontSize, lh: cs.lineHeight, balance: cs.textWrap,
          };
        }));
        console.log(lang.toUpperCase(), w, d.map(x => `${x.text}:${x.lines}L/${x.h}px/${x.w}px`).join(' | '), 'fs=', d[0].fs);
      }
      await done();
    }
  } finally {
    await browser.close();
  }
})();

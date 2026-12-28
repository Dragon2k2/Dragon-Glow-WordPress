'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 360, 390, 414, 480, 560, 639, 640, 768];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-login__step-label' });
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(40);
        const d = await page.evaluate(() => {
          const q = s => [...document.querySelectorAll(s)];
          const rr = e => { const b = e.getBoundingClientRect(); return { l: +b.left.toFixed(1), r: +b.right.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
          const frame = rr(document.querySelector('.dg-login__frame'));
          const inner = rr(document.querySelector('.dg-login__filigree--inner'));
          const steps = rr(document.querySelector('.dg-login__steps'));
          const items = q('.dg-login__step').map(s => {
            const label = s.querySelector('.dg-login__step-label');
            const lb = rr(label);
            const sb = rr(s);
            const cs = getComputedStyle(label);
            return {
              text: label.textContent.trim(),
              label: lb, step: sb,
              overStep: +(lb.r - sb.r).toFixed(1),
              overFrame: +(lb.r - frame.r).toFixed(1),
              overInner: +(lb.r - inner.r).toFixed(1),
              fs: cs.fontSize, ls: cs.letterSpacing, white: cs.whiteSpace,
              scrollOver: label.scrollWidth - label.clientWidth,
            };
          });
          return { frame, inner, steps, items, docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
        });
        console.log(lang.toUpperCase(), w, JSON.stringify(d));
      }
      await done();
    }
  } finally {
    await browser.close();
  }
})();

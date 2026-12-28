'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-login__step-sub' });
    for (const w of [320, 340, 360]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(40);
      const d = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        return [...document.querySelectorAll('.dg-login__step-sub')].map(e => {
          const cs = getComputedStyle(e);
          ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
          const text = e.textContent.trim();
          const words = text.split(' ');
          return {
            text,
            totalWidth: +ctx.measureText(text).width.toFixed(1),
            wordWidths: words.map(x => [x, +ctx.measureText(x).width.toFixed(1)]),
            boxWidth: +e.getBoundingClientRect().width.toFixed(1),
            lines: [...new Set([...(() => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()]; })()].map(r => Math.round(r.top)))].length,
          };
        });
      });
      console.log(w, JSON.stringify(d));
    }
    await done();
  } finally {
    await browser.close();
  }
})();

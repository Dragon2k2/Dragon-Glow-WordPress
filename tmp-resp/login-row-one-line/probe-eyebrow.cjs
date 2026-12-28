'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [305, 320, 340, 360, 390, 414, 430, 480, 560, 639, 640];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['de', 'en']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/?auth=forgot-password', waitFor: '.dg-login__eyebrow-row' });
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(40);
        const d = await page.evaluate(() => {
          const row = document.querySelector('.dg-login__eyebrow-row');
          const eyebrow = row.querySelector('.dg-account-auth__eyebrow');
          const lines = [...row.querySelectorAll('.dg-login__eyebrow-line')];
          const panel = document.querySelector('.dg-login__panel-col').getBoundingClientRect();
          const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
          const rr = row.getBoundingClientRect(), er = eyebrow.getBoundingClientRect();
          const lr = lines.map(l => l.getBoundingClientRect());
          const rg = document.createRange(); rg.selectNodeContents(eyebrow);
          const ecs = getComputedStyle(eyebrow), rcs = getComputedStyle(row);
          return {
            text: eyebrow.textContent.trim(),
            row: `${rr.left.toFixed(1)}..${rr.right.toFixed(1)} (w${rr.width.toFixed(1)})`,
            eyebrow: `${er.left.toFixed(1)}..${er.right.toFixed(1)} (w${er.width.toFixed(1)})`,
            rowLines: new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size,
            eyebrowOver: eyebrow.scrollWidth - eyebrow.clientWidth,
            gap: rcs.gap, fs: ecs.fontSize, ls: ecs.letterSpacing,
            lineWidths: lr.map(r => r.width.toFixed(1)),
            panelPad: getComputedStyle(document.querySelector('.dg-login__panel-col')).padding,
            panelL: +panel.left.toFixed(1), panelR: +panel.right.toFixed(1),
            frameL: +frame.left.toFixed(1), frameR: +frame.right.toFixed(1),
            clearL: +(rr.left - frame.left).toFixed(1),
            clearR: +(frame.right - rr.right).toFixed(1),
            docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
        console.log(lang.toUpperCase(), w, JSON.stringify(d));
      }
      await done();
    }
  } finally {
    await browser.close();
  }
})();

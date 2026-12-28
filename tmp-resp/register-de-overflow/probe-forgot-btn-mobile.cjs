'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [305, 320, 340, 360, 375, 390, 414, 430, 480, 560, 639, 640];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['de', 'en']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/?auth=forgot-password', waitFor: 'button.dg-login__submit' });
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.addStyleTag({ content: '.dg-login__submit { transition: none !important; }' });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => {
          const btn = document.querySelector('button.dg-login__submit');
          const txt = btn.querySelector('[data-dg-loading-text]');
          const ico = btn.querySelector('.material-symbols-outlined');
          const br = btn.getBoundingClientRect(), tr = txt.getBoundingClientRect(), ir = ico.getBoundingClientRect();
          const cs = getComputedStyle(btn);
          const rg = document.createRange(); rg.selectNodeContents(txt);
          return {
            text: txt.textContent.trim(),
            btn: `${br.width.toFixed(1)}x${br.height.toFixed(1)}`,
            txt: `${tr.width.toFixed(1)}x${tr.height.toFixed(1)}`,
            lines: new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size,
            txtOver: txt.scrollWidth - txt.clientWidth,
            lOver: +(tr.left - br.left).toFixed(1), rOver: +(br.right - tr.right).toFixed(1),
            fs: cs.fontSize, ls: cs.letterSpacing, gap: cs.gap,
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

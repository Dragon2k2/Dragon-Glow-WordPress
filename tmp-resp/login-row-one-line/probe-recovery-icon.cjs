'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 390, 640, 768, 1023, 1024, 1100, 1279, 1280, 1440];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/?auth=reset-complete', waitFor: '.dg-recovery__icon' });
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => {
          const ico = document.querySelector('.dg-recovery__icon');
          const row = document.querySelector('.dg-login__eyebrow-row');
          const head = document.querySelector('.dg-login__head');
          const title = document.querySelector('.dg-login__title');
          const ir = ico.getBoundingClientRect(), rr = row.getBoundingClientRect();
          const hr = head.getBoundingClientRect(), tr = title.getBoundingClientRect();
          const ics = getComputedStyle(ico);
          return {
            iconText: ico.textContent.trim(),
            eyebrow: row.querySelector('.dg-account-auth__eyebrow').textContent.trim(),
            icon: `${ir.left.toFixed(1)}..${ir.right.toFixed(1)} / ${ir.top.toFixed(1)}..${ir.bottom.toFixed(1)} (${ir.width.toFixed(1)}x${ir.height.toFixed(1)})`,
            row: `${rr.left.toFixed(1)}..${rr.right.toFixed(1)} / ${rr.top.toFixed(1)}..${rr.bottom.toFixed(1)}`,
            iconAboveRow: ir.bottom <= rr.top,
            gap: +(rr.top - ir.bottom).toFixed(1),
            centeredIcon: Math.abs((ir.left + ir.right) / 2 - (hr.left + hr.right) / 2) <= 1.5,
            headH: +hr.height.toFixed(1),
            titleTop: +tr.top.toFixed(1),
            fs: ics.fontSize, mb: ics.marginBottom,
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

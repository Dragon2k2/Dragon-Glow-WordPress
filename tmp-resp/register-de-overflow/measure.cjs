'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [1024, 1100, 1152, 1200, 1279, 1280, 1440];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/register/', waitFor: '.dg-account-auth__showcase-header' });
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(60);
        const d = await page.evaluate(() => {
          const q = s => document.querySelector(s);
          const r = s => { const e = q(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
          const doc = document.documentElement;
          const overflowers = [];
          document.querySelectorAll('body *').forEach(e => {
            const b = e.getBoundingClientRect();
            if (b.width > 0 && (b.right > doc.clientWidth + 1 || b.left < -1)) {
              overflowers.push({ tag: e.tagName, cls: (e.className || '').toString().slice(0, 70), l: Math.round(b.left), r: Math.round(b.right) });
            }
          });
          return {
            docW: doc.clientWidth, scrollW: doc.scrollWidth, ovf: doc.scrollWidth - doc.clientWidth,
            bodyH: Math.round(document.body.scrollHeight),
            frame: r('.dg-account-auth__panel-grid'),
            col: r('.dg-account-auth__showcase-col'),
            formCol: r('.dg-account-auth__form-col'),
            panel: r('.dg-account-auth__panel'),
            header: r('.dg-account-auth__showcase-header'),
            privs: r('.dg-account-auth__privileges'),
            foot: r('.dg-login__trust-badges'),
            footer: r('.dg-account-auth__heritage-footer'),
            overflowers: overflowers.slice(0, 12),
            overflowCount: overflowers.length,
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

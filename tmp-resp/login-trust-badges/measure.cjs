'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [768, 924, 1024, 1100, 1152, 1200, 1279, 1280, 1440];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-login__trust-badges' });
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(80);
        const d = await page.evaluate(() => {
          const el = document.querySelector('.dg-login__trust-badges');
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          const kids = [...el.children].map(c => {
            const cr = c.getBoundingClientRect();
            return { cls: c.className, text: c.textContent.trim().slice(0, 40), left: Math.round(cr.left * 10) / 10, right: Math.round(cr.right * 10) / 10, w: Math.round(cr.width * 10) / 10 };
          });
          const panel = document.querySelector('.dg-login__panel-col') || document.querySelector('.dg-account-auth__panel');
          const pr = panel ? panel.getBoundingClientRect() : null;
          return {
            left: Math.round(r.left * 10) / 10,
            right: Math.round(r.right * 10) / 10,
            width: Math.round(r.width * 10) / 10,
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
            fontSize: cs.fontSize,
            letterSpacing: cs.letterSpacing,
            gap: cs.gap,
            padding: cs.padding,
            parentLeft: pr ? Math.round(pr.left * 10) / 10 : null,
            parentRight: pr ? Math.round(pr.right * 10) / 10 : null,
            docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            kids,
          };
        });
        console.log(lang.toUpperCase(), w, JSON.stringify({ left: d.left, right: d.right, width: d.width, sw: d.scrollWidth, cw: d.clientWidth, pad: d.padding, fs: d.fontSize, ls: d.letterSpacing, gap: d.gap, ovf: d.docOverflow, first: d.kids[0], last: d.kids[d.kids.length - 1], parent: [d.parentLeft, d.parentRight] }));
      }
      await done();
    }
  } finally {
    await browser.close();
  }
})();

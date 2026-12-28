'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/register/', waitFor: '.dg-account-auth__showcase-header' });
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.waitForTimeout(80);
    const d = await page.evaluate(() => {
      const out = [];
      const walk = e => {
        const cs = getComputedStyle(e);
        const r = e.getBoundingClientRect();
        if (r.width > 0 && (r.right > 1025 || e.scrollWidth > e.clientWidth + 1)) {
          out.push({
            tag: e.tagName, cls: (e.className || '').toString().slice(0, 70),
            l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width),
            sw: e.scrollWidth, cw: e.clientWidth,
            nowrap: cs.whiteSpace, minW: cs.minWidth, maxW: cs.maxWidth, flex: cs.flex,
            fs: cs.fontSize, ls: cs.letterSpacing,
            text: (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 65),
          });
        }
        for (const c of e.children) walk(c);
      };
      walk(document.body);
      return out;
    });
    for (const row of d) console.log(JSON.stringify(row));
    await done();
  } finally {
    await browser.close();
  }
})();

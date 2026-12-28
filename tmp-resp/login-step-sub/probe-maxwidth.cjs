'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-login__step-sub' });
    for (const mw of [44, 48, 52, 56, 58, 60, 62, 64]) {
      const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__step-sub { max-width: ${mw}px; margin-inline: auto; }
}` });
      const rows = [];
      for (const w of [320, 390, 639]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(25);
        const d = await page.evaluate(() => [...document.querySelectorAll('.dg-login__step-sub')].map(e => {
          const r = document.createRange(); r.selectNodeContents(e);
          const rects = [...r.getClientRects()];
          const lines = [...new Set(rects.map(x => Math.round(x.top)))].length;
          return { lines, w: +e.getBoundingClientRect().width.toFixed(1), h: +e.getBoundingClientRect().height.toFixed(1), over: e.scrollWidth - e.clientWidth };
        }));
        rows.push(`${w}:${d.map(x => `${x.lines}L/${x.h}/ov${x.over}`).join(',')}`);
      }
      console.log(`max-width ${mw}px |`, rows.join(' | '));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-login__frame' });
    for (const c of [
      { name: 'badge 8 / pad 4px 4px / gap 3', fs: 8, pad: '4px 4px', gap: 3 },
      { name: 'badge 8 / pad 3px 4px / gap 3', fs: 8, pad: '3px 4px', gap: 3 },
      { name: 'badge 8.5 / pad 3px 4px / gap 3', fs: 8.5, pad: '3px 4px', gap: 3 },
    ]) {
      const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__member-badge {
    padding:${c.pad}; gap:${c.gap}px; font-size:${c.fs}px; letter-spacing:0.01em; white-space:nowrap;
  }
}` });
      await page.setViewportSize({ width: 320, height: 900 });
      await page.waitForTimeout(30);
      const d = await page.evaluate(() => {
        const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
        const b = document.querySelector('.dg-login__member-badge').getBoundingClientRect();
        return { over: Math.round((b.right - frame.right)*10)/10, w: Math.round(b.width*10)/10 };
      });
      await tag.evaluate(el => el.remove());
      console.log(c.name, JSON.stringify(d));
    }
    await done();
  } finally { await browser.close(); }
})();

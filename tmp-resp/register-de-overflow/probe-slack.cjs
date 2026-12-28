'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/register/', waitFor: '.dg-account-auth__privilege-header' });
    await page.setViewportSize({ width: 1024, height: 900 });
    for (const c of [
      { fs: 10, ls: '0.02em', bfs: 13, bpad: '2px 6px', gap: 12 },
      { fs: 10, ls: '0.01em', bfs: 13, bpad: '2px 6px', gap: 12 },
      { fs: 9.5, ls: '0.04em', bfs: 13, bpad: '2px 6px', gap: 12 },
      { fs: 9.5, ls: '0.03em', bfs: 13, bpad: '2px 6px', gap: 12 },
      { fs: 10, ls: '0.02em', bfs: 12.5, bpad: '2px 5px', gap: 12 },
    ]) {
      const tag = await page.addStyleTag({ content: `
@media (min-width: 1024px) and (max-width: 1279px) {
  html:lang(de) .dg-account-auth__privilege-header { gap:${c.gap}px; }
  html:lang(de) .dg-account-auth__privilege-title { font-size:${c.fs}px; letter-spacing:${c.ls}; }
  html:lang(de) .dg-account-auth__privilege-badge { font-size:${c.bfs}px; padding:${c.bpad}; }
}` });
      const d = await page.evaluate(() => {
        const h = document.querySelector('.dg-account-auth__privilege-header');
        const t = h.querySelector('.dg-account-auth__privilege-title');
        const b = h.querySelector('.dg-account-auth__privilege-badge');
        const r = document.createRange(); r.selectNodeContents(t);
        return {
          ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          gap: Math.round((b.getBoundingClientRect().left - t.getBoundingClientRect().right)*10)/10,
          tW: Math.round(t.getBoundingClientRect().width*10)/10,
          textW: Math.round(r.getBoundingClientRect().width*10)/10,
          bW: Math.round(b.getBoundingClientRect().width*10)/10,
          slack: Math.round((t.getBoundingClientRect().width - r.getBoundingClientRect().width)*10)/10,
        };
      });
      await tag.evaluate(el => el.remove());
      console.log(JSON.stringify(c), JSON.stringify(d));
    }
    await done();
  } finally { await browser.close(); }
})();

'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/register/', waitFor: '.dg-account-auth__privilege-header' });
    const WIDTHS = [1024, 1060, 1100, 1152, 1200, 1240, 1279];
    for (const c of [
      { name: 'title 10/0.01em gap 10 badge 13.5px/6px', fs: 10, ls: '0.01em', gap: 10, bfs: 13.5, bpad: '2px 6px' },
      { name: 'title 10/0.02em gap 10 badge 13.5px/6px', fs: 10, ls: '0.02em', gap: 10, bfs: 13.5, bpad: '2px 6px' },
      { name: 'title 10/0.02em gap 12 badge 13px/6px', fs: 10, ls: '0.02em', gap: 12, bfs: 13, bpad: '2px 6px' },
      { name: 'title 10/0.03em gap 12 badge 13px/6px', fs: 10, ls: '0.03em', gap: 12, bfs: 13, bpad: '2px 6px' },
    ]) {
      const tag = await page.addStyleTag({ content: `
@media (min-width: 1024px) and (max-width: 1279px) {
  html:lang(de) .dg-account-auth__privilege-header { gap:${c.gap}px; }
  html:lang(de) .dg-account-auth__privilege-title { font-size:${c.fs}px; letter-spacing:${c.ls}; }
  html:lang(de) .dg-account-auth__privilege-badge { font-size:${c.bfs}px; padding:${c.bpad}; }
}` });
      const rows = [];
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(40);
        rows.push(await page.evaluate(() => {
          const h = document.querySelector('.dg-account-auth__privilege-header');
          const t = h.querySelector('.dg-account-auth__privilege-title');
          const b = h.querySelector('.dg-account-auth__privilege-badge');
          const tr = t.getBoundingClientRect(), br = b.getBoundingClientRect();
          return {
            ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            gap: Math.round((br.left - tr.right)*10)/10,
            tSW: t.scrollWidth, tW: Math.round(tr.width*10)/10, bW: Math.round(br.width*10)/10,
          };
        }));
      }
      await tag.evaluate(el => el.remove());
      console.log(c.name, JSON.stringify(rows[0]), 'maxOvf=', Math.max(...rows.map(r => r.ovf)));
    }
    await done();
  } finally {
    await browser.close();
  }
})();

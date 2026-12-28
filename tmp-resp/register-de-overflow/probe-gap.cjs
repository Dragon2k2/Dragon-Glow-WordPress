'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const CANDIDATES = [
  { name: 'A title 10px/0.02em, header gap 10px', fs: 10, ls: '0.02em', gap: 10 },
  { name: 'B title 10px/0.03em, header gap 10px', fs: 10, ls: '0.03em', gap: 10 },
  { name: 'C title 10px/0.04em, header gap 10px', fs: 10, ls: '0.04em', gap: 10 },
  { name: 'D title 10.5px/0.02em, header gap 10px', fs: 10.5, ls: '0.02em', gap: 10 },
  { name: 'E title 10px/0.04em, header gap 12px', fs: 10, ls: '0.04em', gap: 12 },
  { name: 'F title 9.5px/0.04em, header gap 12px', fs: 9.5, ls: '0.04em', gap: 12 },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/register/', waitFor: '.dg-account-auth__privilege-header' });
    for (const c of CANDIDATES) {
      await page.addStyleTag({ content: `
@media (min-width: 1024px) and (max-width: 1279px) {
  html:lang(de) .dg-account-auth__privilege-header { gap:${c.gap}px; }
  html:lang(de) .dg-account-auth__privilege-title { font-size:${c.fs}px; letter-spacing:${c.ls}; }
}` });
      await page.setViewportSize({ width: 1024, height: 900 });
      await page.waitForTimeout(60);
      const d = await page.evaluate(() => {
        const doc = document.documentElement;
        const h = document.querySelector('.dg-account-auth__privilege-header');
        const t = h.querySelector('.dg-account-auth__privilege-title');
        const b = h.querySelector('.dg-account-auth__privilege-badge');
        const tr = t.getBoundingClientRect(), br = b.getBoundingClientRect();
        const r = document.createRange(); r.selectNodeContents(t);
        return {
          ovf: doc.scrollWidth - doc.clientWidth,
          panelW: Math.round(document.querySelector('.dg-account-auth__panel').getBoundingClientRect().width),
          gapPx: Math.round((br.left - tr.right) * 10) / 10,
          tW: Math.round(tr.width * 10) / 10, tSW: t.scrollWidth,
          lines: new Set([...r.getClientRects()].map(x => Math.round(x.top))).size,
        };
      });
      console.log(c.name, JSON.stringify(d));
    }
    await done();
  } finally {
    await browser.close();
  }
})();

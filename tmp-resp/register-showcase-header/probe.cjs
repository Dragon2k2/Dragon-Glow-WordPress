'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const CANDIDATES = [
  { name: 'A: eb 9px/0.06em, badge 9px 4px8px/0.03em/5px, title 18px', eb: [9, '0.06em'], badge: [9, '4px 8px', 5, '0.03em'], title: 18 },
  { name: 'B: eb 9.5px/0.07em, badge 9px 4px8px/0.03em/5px, title 19px', eb: [9.5, '0.07em'], badge: [9, '4px 8px', 5, '0.03em'], title: 19 },
  { name: 'C: eb 10px/0.08em, badge 9px 4px8px/0.02em/5px, title 19px', eb: [10, '0.08em'], badge: [9, '4px 8px', 5, '0.02em'], title: 19 },
  { name: 'D: eb 10px/0.05em, badge 10px 4px8px/0.02em/5px, title 20px', eb: [10, '0.05em'], badge: [10, '4px 8px', 5, '0.02em'], title: 20 },
  { name: 'E: eb 9px/0.04em, badge 9px 3px7px/0.02em/4px, title 18px', eb: [9, '0.04em'], badge: [9, '3px 7px', 4, '0.02em'], title: 18 },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/register/', waitFor: '.dg-account-auth__showcase-header' });
      for (const c of CANDIDATES) {
        await page.addStyleTag({ content: `
@media (min-width: 1024px) and (max-width: 1279px) {
  .dg-account-auth__showcase-meta .dg-account-auth__eyebrow { font-size:${c.eb[0]}px; letter-spacing:${c.eb[1]}; }
  .dg-account-auth__member-badge { padding:${c.badge[1]}; font-size:${c.badge[0]}px; letter-spacing:${c.badge[3]}; gap:${c.badge[2]}px; }
  .dg-account-auth__showcase-title { font-size:${c.title}px; }
}` });
        await page.setViewportSize({ width: 1024, height: 900 });
        await page.waitForTimeout(60);
        const d = await page.evaluate(() => {
          const q = s => document.querySelector(s);
          const lineCount = e => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; };
          const eb = q('.dg-account-auth__showcase-meta .dg-account-auth__eyebrow');
          const badge = q('.dg-account-auth__member-badge');
          const title = q('.dg-account-auth__showcase-title');
          const meta = q('.dg-account-auth__showcase-meta');
          const metaR = meta.getBoundingClientRect(), ebR = eb.getBoundingClientRect(), bR = badge.getBoundingClientRect();
          return {
            ebW: Math.round(ebR.width*10)/10, bW: Math.round(bR.width*10)/10,
            metaW: Math.round(metaR.width*10)/10, gap: Math.round((bR.left - ebR.right)*10)/10,
            sameRow: Math.abs(ebR.top - bR.top) < 3,
            titleLines: lineCount(title), ebLines: lineCount(eb),
          };
        });
        console.log(lang.toUpperCase(), c.name, JSON.stringify(d));
      }
      await done();
    }
  } finally {
    await browser.close();
  }
})();

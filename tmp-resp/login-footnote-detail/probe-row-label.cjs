'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const C = [
  { name: 'A 12.5px / 0.04em', fs: 12.5, ls: '0.04em' },
  { name: 'B 12px / 0.04em', fs: 12, ls: '0.04em' },
  { name: 'C 12px / 0.06em', fs: 12, ls: '0.06em' },
  { name: 'D 13px / 0.02em', fs: 13, ls: '0.02em' },
  { name: 'E 13px / 0.04em', fs: 13, ls: '0.04em' },
  { name: 'F 12px / 0.08em', fs: 12, ls: '0.08em' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-account-field__row-label' });
    await page.setViewportSize({ width: 1024, height: 900 });
    for (const c of C) {
      const tag = await page.addStyleTag({ content: `
@media (min-width: 1024px) and (max-width: 1279px) {
  html:lang(de) .dg-account-field__row-label label { font-size:${c.fs}px; letter-spacing:${c.ls}; }
}` });
      await page.waitForTimeout(40);
      const d = await page.evaluate(() => {
        const row = document.querySelector('.dg-account-field__row-label');
        const label = row.querySelector('label');
        const hint = row.querySelector('.dg-account-field__hint');
        const rr = row.getBoundingClientRect(), lr = label.getBoundingClientRect(), hr = hint.getBoundingClientRect();
        const r = document.createRange(); r.selectNodeContents(label);
        return {
          ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          labelW: Math.round(lr.width*10)/10, textW: Math.round(r.getBoundingClientRect().width*10)/10,
          lines: new Set([...r.getClientRects()].map(x=>Math.round(x.top))).size,
          gap: Math.round((hr.left - lr.right)*10)/10,
          slack: Math.round((rr.width - r.getBoundingClientRect().width - hr.width - 8)*10)/10,
        };
      });
      await tag.evaluate(el => el.remove());
      console.log(c.name, JSON.stringify(d));
    }
    await done();
  } finally { await browser.close(); }
})();

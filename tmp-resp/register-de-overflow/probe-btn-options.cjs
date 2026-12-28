'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const OPTIONS = [
  { fs: '16px', ls: '0.2em', gap: '8px' },
  { fs: '15px', ls: '0.2em', gap: '8px' },
  { fs: '15px', ls: '0.16em', gap: '8px' },
  { fs: '14px', ls: '0.2em', gap: '8px' },
  { fs: '14px', ls: '0.16em', gap: '8px' },
  { fs: '14px', ls: '0.14em', gap: '8px' },
  { fs: '14px', ls: '0.12em', gap: '8px' },
  { fs: '13px', ls: '0.15em', gap: '8px' },
  { fs: '13px', ls: '0.12em', gap: '8px' },
  { fs: '15px', ls: '0.14em', gap: '6px' },
  { fs: '14px', ls: '0.18em', gap: '6px' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/?auth=forgot-password', waitFor: '.dg-login__submit' });
    for (const o of OPTIONS) {
      const tag = await page.addStyleTag({ content: `
@media (min-width: 1024px) and (max-width: 1279px) {
  html:lang(de) button.dg-login__submit {
    font-size: ${o.fs};
    letter-spacing: ${o.ls};
    gap: ${o.gap};
  }
}` });
      const rows = [];
      for (const w of [1024, 1080, 1100, 1279]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(25);
        const d = await page.evaluate(() => {
          const btn = document.querySelector('button.dg-login__submit');
          const txt = btn.querySelector('[data-dg-loading-text]');
          const ico = btn.querySelector('.material-symbols-outlined');
          const frame = btn.querySelector('.dg-login__submit-frame').getBoundingClientRect();
          const br = btn.getBoundingClientRect(), tr = txt.getBoundingClientRect(), ir = ico.getBoundingClientRect();
          const rg = document.createRange(); rg.selectNodeContents(txt);
          return {
            lines: new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size,
            insideFrame: tr.left >= frame.left + 2 && tr.right <= frame.right - 2 && tr.top >= frame.top + 2 && tr.bottom <= frame.bottom - 2,
            gap: +(tr.left - ir.right).toFixed(1),
            freeH: +((frame.bottom - frame.top) - tr.height).toFixed(1),
          };
        });
        rows.push(`${w}:L${d.lines}/in${d.insideFrame ? 1 : 0}/g${d.gap}/freeH${d.freeH}`);
      }
      console.log(`fs=${o.fs} ls=${o.ls} gap=${o.gap} |`, rows.join(' | '));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

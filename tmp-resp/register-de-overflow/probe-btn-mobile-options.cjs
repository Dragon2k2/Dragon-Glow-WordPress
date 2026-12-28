'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const OPTIONS = [
  { fs: '16px', ls: '0.2em', gap: '8px' },
  { fs: '14px', ls: '0.16em', gap: '8px' },
  { fs: '13px', ls: '0.14em', gap: '8px' },
  { fs: '12px', ls: '0.12em', gap: '8px' },
  { fs: '12px', ls: '0.1em', gap: '6px' },
  { fs: '11px', ls: '0.1em', gap: '6px' },
  { fs: '11px', ls: '0.08em', gap: '6px' },
  { fs: '10.5px', ls: '0.08em', gap: '6px' },
  { fs: '10px', ls: '0.06em', gap: '6px' },
  { fs: '10px', ls: '0.04em', gap: '6px' },
  { fs: '10px', ls: '0.02em', gap: '4px' },
  { fs: '9.5px', ls: '0.02em', gap: '4px' },
  { fs: '9px', ls: '0.02em', gap: '4px' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/?auth=forgot-password', waitFor: 'button.dg-login__submit' });
    for (const o of OPTIONS) {
      const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) button.dg-login__submit {
    font-size: ${o.fs}; letter-spacing: ${o.ls}; gap: ${o.gap}; transition: none;
  }
}` });
      const rows = [];
      for (const w of [305, 320, 360, 390, 430, 480, 639]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(25);
        const d = await page.evaluate(() => {
          const btn = document.querySelector('button.dg-login__submit');
          const txt = btn.querySelector('[data-dg-loading-text]');
          const ico = btn.querySelector('.material-symbols-outlined');
          const br = btn.getBoundingClientRect(), tr = txt.getBoundingClientRect(), ir = ico.getBoundingClientRect();
          const rg = document.createRange(); rg.selectNodeContents(txt);
          return {
            lines: new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size,
            inside: tr.left >= br.left + 10 && tr.right <= br.right - 10 && tr.top >= br.top + 6 && tr.bottom <= br.bottom - 6,
            gap: +(tr.left - ir.right).toFixed(1),
            icoInside: ir.left >= br.left + 8,
          };
        });
        rows.push(`${w}:L${d.lines}/in${d.inside ? 1 : 0}/g${d.gap}`);
      }
      console.log(`fs=${o.fs} ls=${o.ls} gap=${o.gap} |`, rows.join(' | '));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

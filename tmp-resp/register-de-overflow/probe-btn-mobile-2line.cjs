'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const OPTIONS = [
  { fs: '14px', ls: '0.16em', h: '64px', align: 'text' },
  { fs: '14px', ls: '0.14em', h: '64px', align: 'text' },
  { fs: '13px', ls: '0.14em', h: '60px', align: 'text' },
  { fs: '12px', ls: '0.12em', h: '56px', align: 'text' },
  { fs: '12px', ls: '0.12em', h: '52px', align: 'text' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/?auth=forgot-password', waitFor: 'button.dg-login__submit' });
    for (const o of OPTIONS) {
      const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) button.dg-login__submit {
    font-size: ${o.fs}; letter-spacing: ${o.ls}; height: ${o.h};
    align-items: ${o.align}; padding-block: 8px; transition: none;
  }
  html:lang(de) button.dg-login__submit .material-symbols-outlined { align-self: center; }
}` });
      const rows = [];
      for (const w of [305, 320, 360, 390, 430, 480, 639]) {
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
            inside: tr.left >= frame.left + 2 && tr.right <= frame.right - 2 && tr.top >= frame.top + 2 && tr.bottom <= frame.bottom - 2,
            icoInFrame: ir.top >= frame.top && ir.bottom <= frame.bottom,
            btnH: +br.height.toFixed(1),
          };
        });
        rows.push(`${w}:L${d.lines}/in${d.inside ? 1 : 0}/ico${d.icoInFrame ? 1 : 0}/H${d.btnH}`);
      }
      console.log(`fs=${o.fs} ls=${o.ls} h=${o.h} |`, rows.join(' | '));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

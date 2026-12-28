'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const OPTIONS = [
  { fs: '14px', ls: '0.14em', h: '76px', max: '185px' },
  { fs: '13px', ls: '0.12em', h: '70px', max: '190px' },
  { fs: '13px', ls: '0.1em', h: '68px', max: '195px' },
  { fs: '12px', ls: '0.1em', h: '64px', max: '200px' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/?auth=forgot-password', waitFor: 'button.dg-login__submit' });
    for (const o of OPTIONS) {
      const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) button.dg-login__submit {
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    height: ${o.h};
    padding: 8px 18px;
    transition: none;
  }
  html:lang(de) button.dg-login__submit .material-symbols-outlined {
    font-size: 16px;
    flex: none;
  }
  html:lang(de) button.dg-login__submit [data-dg-loading-text] {
    max-width: ${o.max};
    text-align: center;
    font-size: ${o.fs};
    letter-spacing: ${o.ls};
    line-height: 1.25;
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
          const frame = btn.querySelector('.dg-login__submit-frame').getBoundingClientRect();
          const br = btn.getBoundingClientRect(), tr = txt.getBoundingClientRect(), ir = ico.getBoundingClientRect();
          const rg = document.createRange(); rg.selectNodeContents(txt);
          return {
            lines: new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size,
            inside: tr.left >= frame.left + 2 && tr.right <= frame.right - 2 && tr.top >= frame.top + 2 && tr.bottom <= frame.bottom - 2,
            icoIn: ir.top >= frame.top + 1 && ir.bottom <= frame.bottom - 1,
            txtOver: txt.scrollWidth - txt.clientWidth,
          };
        });
        rows.push(`${w}:L${d.lines}/in${d.inside ? 1 : 0}/ico${d.icoIn ? 1 : 0}/over${d.txtOver}`);
      }
      console.log(`fs=${o.fs} ls=${o.ls} h=${o.h} max=${o.max} |`, rows.join(' | '));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const OPTIONS = [
  { pad: '20px', fs: '11px', ls: '0.01em', hint: '10px' },
  { pad: '18px', fs: '11px', ls: '0.01em', hint: '10px' },
  { pad: '16px', fs: '11px', ls: '0.01em', hint: '10px' },
  { pad: '16px', fs: '11.5px', ls: '0.01em', hint: '10px' },
  { pad: '14px', fs: '11.5px', ls: '0.01em', hint: '10.5px' },
  { pad: '14px', fs: '12px', ls: '0.01em', hint: '10.5px' },
  { pad: '12px', fs: '12px', ls: '0.02em', hint: '11px' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-account-field__row-label' });
    for (const o of OPTIONS) {
      const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__panel-col { padding-left: ${o.pad}; padding-right: ${o.pad}; }
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label {
    flex-direction: row; align-items: baseline; justify-content: space-between; gap: 4px;
  }
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label > label {
    max-width: none; white-space: nowrap; font-size: ${o.fs}; letter-spacing: ${o.ls};
  }
  html:lang(de) .dg-login__panel-col .dg-account-field__hint,
  html:lang(de) .dg-login__panel-col .dg-account-form__link {
    align-self: auto; white-space: nowrap; font-size: ${o.hint};
  }
}` });
      const rows = [];
      for (const w of [320, 360]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(25);
        const d = await page.evaluate(() => {
          const row = document.querySelector('.dg-login__panel-col .dg-account-field__row-label');
          const l = row.querySelector('label'), s = row.querySelector('.dg-account-field__hint');
          const inner = document.querySelector('.dg-login__filigree--inner').getBoundingClientRect();
          return {
            rowW: +row.getBoundingClientRect().width.toFixed(1),
            gap: +(s.getBoundingClientRect().left - l.getBoundingClientRect().right).toFixed(1),
            in: +(inner.right - s.getBoundingClientRect().right).toFixed(1),
            lOver: l.scrollWidth - l.clientWidth,
          };
        });
        rows.push(`${w}:w${d.rowW}/g${d.gap}/in${d.in}/l${d.lOver}`);
      }
      console.log(`pad=${o.pad} label=${o.fs}/${o.ls} hint=${o.hint} |`, rows.join(' | '));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

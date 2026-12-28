'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const OPTIONS = [
  { fs: '12px', ls: '0.02em', side: '11px', gap: '4px' },
  { fs: '11.5px', ls: '0.01em', side: '10.5px', gap: '4px' },
  { fs: '11px', ls: '0.01em', side: '10.5px', gap: '4px' },
  { fs: '11px', ls: '0em', side: '10px', gap: '4px' },
  { fs: '10.5px', ls: '0.01em', side: '10px', gap: '4px' },
  { fs: '10.5px', ls: '0em', side: '10px', gap: '4px' },
  { fs: '10px', ls: '0.01em', side: '10px', gap: '4px' },
  { fs: '10px', ls: '0em', side: '10px', gap: '4px' },
  { fs: '10px', ls: '0.02em', side: '10.5px', gap: '4px' },
  { fs: '10.5px', ls: '0.02em', side: '10.5px', gap: '4px' },
  { fs: '11px', ls: '0.02em', side: '11px', gap: '3px' },
  { fs: '11px', ls: '0.02em', side: '10px', gap: '4px' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-account-field__row-label' });
    for (const o of OPTIONS) {
      const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label {
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
    gap: ${o.gap};
  }
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label > label {
    max-width: none;
    white-space: nowrap;
    font-size: ${o.fs};
    letter-spacing: ${o.ls};
  }
  html:lang(de) .dg-login__panel-col .dg-account-field__hint,
  html:lang(de) .dg-login__panel-col .dg-account-form__link {
    align-self: auto;
    white-space: nowrap;
    font-size: ${o.side};
  }
}` });
      const rows = [];
      for (const w of [320, 360]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(30);
        const d = await page.evaluate(() => {
          const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
          return [...document.querySelectorAll('.dg-login__panel-col .dg-account-field__row-label')].map(row => {
            const l = row.querySelector('label');
            const s = row.querySelector('.dg-account-field__hint, .dg-account-form__link');
            return {
              dir: getComputedStyle(row).flexDirection,
              lOver: l.scrollWidth - l.clientWidth,
              sOver: s.scrollWidth - s.clientWidth,
              gap: +(s.getBoundingClientRect().left - l.getBoundingClientRect().right).toFixed(1),
              rowOver: +(row.getBoundingClientRect().right - frame.right).toFixed(1),
              sRightInside: +(row.getBoundingClientRect().right - s.getBoundingClientRect().right).toFixed(1),
            };
          });
        });
        rows.push(`${w}:[${d.map(x => `l${x.lOver}/s${x.sOver}/g${x.gap}/f${x.rowOver}`).join(' ')}]`);
      }
      console.log(`${o.fs}/${o.ls} side=${o.side} gap=${o.gap} |`, rows.join(' | '));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

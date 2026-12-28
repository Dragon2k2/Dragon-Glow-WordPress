'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const OPTIONS = [
  { label: '11.5px/0.01em', hint: '10px', gap: '4px' },
  { label: '11px/0.01em', hint: '10px', gap: '4px' },
  { label: '11px/0.01em', hint: '9.5px', gap: '4px' },
  { label: '10.5px/0.01em', hint: '10px', gap: '4px' },
  { label: '10.5px/0.02em', hint: '10px', gap: '4px' },
  { label: '11px/0em', hint: '10px', gap: '4px' },
  { label: '11px/0.01em', hint: '10px', gap: '3px' },
  { label: '10px/0.02em', hint: '10px', gap: '4px' },
  { label: '10px/0.01em', hint: '10px', gap: '4px' },
  { label: '10px/0.01em', hint: '9.5px', gap: '4px' },
  { label: '10px/0em', hint: '10px', gap: '4px' },
  { label: '9.5px/0.01em', hint: '10px', gap: '4px' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-account-field__row-label' });
    for (const o of OPTIONS) {
      const [fs, ls] = o.label.split('/');
      const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label {
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
    gap: ${o.gap};
  }
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label > label {
    max-width: none; white-space: nowrap; font-size: ${fs}; letter-spacing: ${ls};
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
          const row = document.querySelectorAll('.dg-login__panel-col .dg-account-field__row-label')[0];
          const l = row.querySelector('label'), s = row.querySelector('.dg-account-field__hint');
          const inner = document.querySelector('.dg-login__filigree--inner').getBoundingClientRect();
          return {
            lOver: l.scrollWidth - l.clientWidth,
            sOver: s.scrollWidth - s.clientWidth,
            gap: +(s.getBoundingClientRect().left - l.getBoundingClientRect().right).toFixed(1),
            sInsideInner: +(inner.right - s.getBoundingClientRect().right).toFixed(1),
          };
        });
        rows.push(`${w}:g${d.gap}/in${d.sInsideInner}/l${d.lOver}/s${d.sOver}`);
      }
      console.log(`${o.label} hint=${o.hint} gap=${o.gap} |`, rows.join(' | '));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

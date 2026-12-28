'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-account-field__row-label' });
    for (const linkFS of ['11px', '10.5px', '10px', '9.5px']) {
      const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label {
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px;
  }
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label > label {
    max-width: none;
    white-space: nowrap;
    font-size: 12px;
    letter-spacing: 0.02em;
  }
  html:lang(de) .dg-login__panel-col .dg-account-field__hint {
    align-self: auto;
    white-space: nowrap;
    font-size: 11px;
  }
  html:lang(de) .dg-login__panel-col .dg-account-form__link {
    align-self: auto;
    white-space: nowrap;
    font-size: ${linkFS};
  }
}` });
      const rows = [];
      for (const w of [320, 360, 390, 414, 639]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(30);
        const d = await page.evaluate(() => {
          const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
          const row1 = document.querySelectorAll('.dg-login__panel-col .dg-account-field__row-label')[0];
          const l1 = row1.querySelector('label'), s1 = row1.querySelector('.dg-account-field__hint');
          const row2 = document.querySelectorAll('.dg-login__panel-col .dg-account-field__row-label')[1];
          const l2 = row2.querySelector('label'), s2 = row2.querySelector('.dg-account-form__link');
          return {
            l1Over: l1.scrollWidth - l1.clientWidth,
            s1Over: s1.scrollWidth - s1.clientWidth,
            l2Over: l2.scrollWidth - l2.clientWidth,
            s2Over: s2.scrollWidth - s2.clientWidth,
            s1RightInside: +(row1.getBoundingClientRect().right - s1.getBoundingClientRect().right).toFixed(1),
            s2RightInside: +(row2.getBoundingClientRect().right - s2.getBoundingClientRect().right).toFixed(1),
            ovfFrame: +(Math.max(row1.getBoundingClientRect().right, row2.getBoundingClientRect().right) - frame.right).toFixed(1),
            docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
        rows.push(`${w}:[${d.l1Over},${d.s1Over},${d.l2Over},${d.s2Over}]in=${d.s1RightInside}/${d.s2RightInside}`);
      }
      console.log(`link ${linkFS} |`, rows.join(' | '));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

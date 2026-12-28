'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-account-field__row-label' });
    for (const opt of [
      { link: '11px', ls: '0em', label: '12px' },
      { link: '10.5px', ls: '0em', label: '12px' },
      { link: '10px', ls: '0em', label: '12px' },
      { link: '11px', ls: '-0.01em', label: '12px' },
      { link: '10.5px', ls: '0.01em', label: '12px' },
      { link: '11px', ls: '0em', label: '11.5px' },
    ]) {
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
    font-size: ${opt.label};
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
    font-size: ${opt.link};
    letter-spacing: ${opt.ls};
  }
}` });
      await page.setViewportSize({ width: 320, height: 900 });
      await page.waitForTimeout(25);
      const d = await page.evaluate(() => [...document.querySelectorAll('.dg-login__panel-col .dg-account-field__row-label')].map(row => {
        const l = row.querySelector('label'), s = row.querySelector('.dg-account-field__hint, .dg-account-form__link');
        return { lOver: l.scrollWidth - l.clientWidth, sOver: s.scrollWidth - s.clientWidth, gap: +(s.getBoundingClientRect().left - l.getBoundingClientRect().right).toFixed(1) };
      }));
      console.log(`label=${opt.label} link=${opt.link}/${opt.ls} |`, d.map(x => `l${x.lOver}/s${x.sOver}/g${x.gap}`).join(' '));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

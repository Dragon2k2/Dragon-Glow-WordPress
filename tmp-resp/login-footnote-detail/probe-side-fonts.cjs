'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-account-field__row-label' });
    for (const c of [
      { fs: 12.5, ls: '0.04em' },
      { fs: 12.5, ls: 'normal' },
      { fs: 13, ls: 'normal' },
    ]) {
      const tag = await page.addStyleTag({ content: `
@media (min-width: 1024px) and (max-width: 1279px) {
  html:lang(de) .dg-login__panel-col .dg-account-field__hint,
  html:lang(de) .dg-login__panel-col .dg-account-form__link {
    font-size:${c.fs}px; letter-spacing:${c.ls};
  }
}` });
      const rows = [];
      for (const w of [1024, 1060, 1100, 1152, 1279]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(30);
        rows.push(await page.evaluate(() => [...document.querySelectorAll('.dg-account-field__row-label')].map(row => {
          const l = row.querySelector('label'), s = row.querySelector('.dg-account-field__hint, .dg-account-form__link');
          const rr = row.getBoundingClientRect(), lr = l.getBoundingClientRect(), sr = s.getBoundingClientRect();
          return {
            fsL: getComputedStyle(l).fontSize, fsS: getComputedStyle(s).fontSize,
            gap: Math.round((sr.left - lr.right)*10)/10,
            inside: sr.right <= rr.right + 0.5,
            ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        })));
      }
      await tag.evaluate(el => el.remove());
      console.log(JSON.stringify(c), 'rows@1024=', JSON.stringify(rows[0]), 'allInside=', rows.every(r => r.every(x => x.inside && x.ovf === 0)));
    }
    await done();
  } finally { await browser.close(); }
})();

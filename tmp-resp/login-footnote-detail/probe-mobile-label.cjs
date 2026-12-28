'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-account-field__row-label' });
    await page.setViewportSize({ width: 320, height: 900 });
    for (const c of [
      { name: 'A 10.5px / 0.02em', fs: 10.5, ls: '0.02em' },
      { name: 'B 11px / 0.02em', fs: 11, ls: '0.02em' },
      { name: 'C 11px / 0.04em', fs: 11, ls: '0.04em' },
      { name: 'D 11.5px / 0.02em', fs: 11.5, ls: '0.02em' },
      { name: 'E 12px / 0.02em', fs: 12, ls: '0.02em' },
      { name: 'F 11px / 0.01em, hint 11px', fs: 11, ls: '0.01em', hint: 11 },
    ]) {
      const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label > label {
    font-size:${c.fs}px; letter-spacing:${c.ls};
  }
  ${c.hint ? `html:lang(de) .dg-login__panel-col .dg-account-field__hint { font-size:${c.hint}px; }` : ''}
}` });
      const rows = [];
      for (const w of [320, 360, 390, 430]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(30);
        rows.push(await page.evaluate(() => {
          const r = document.querySelector('.dg-account-field__row-label');
          const l = r.querySelector('label'), s = r.querySelector('.dg-account-field__hint');
          const panel = document.querySelector('.dg-login__panel-col');
          return {
            ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            labelW: Math.round(l.getBoundingClientRect().width*10)/10,
            gap: Math.round((s.getBoundingClientRect().left - l.getBoundingClientRect().right)*10)/10,
            hintRightInsidePanel: Math.round(panel.getBoundingClientRect().right - s.getBoundingClientRect().right),
          };
        }));
      }
      await tag.evaluate(el => el.remove());
      console.log(c.name, JSON.stringify(rows));
    }
    await done();
  } finally { await browser.close(); }
})();

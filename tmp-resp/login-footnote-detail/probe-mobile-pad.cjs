'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-account-field__row-label' });
    for (const c of [
      { name: 'pad16, label 11/0.02em, side 11.5', pad: 16, fs: 11, ls: '0.02em', side: 11.5 },
      { name: 'pad16, label 11.5/0.02em, side 12', pad: 16, fs: 11.5, ls: '0.02em', side: 12 },
      { name: 'pad16, label 12/0.02em, side 12', pad: 16, fs: 12, ls: '0.02em', side: 12 },
      { name: 'pad18, label 11/0.02em, side 11.5', pad: 18, fs: 11, ls: '0.02em', side: 11.5 },
      { name: 'pad14, label 11.5/0.02em, side 12', pad: 14, fs: 11.5, ls: '0.02em', side: 12 },
    ]) {
      const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__panel-col { padding-left:${c.pad}px; padding-right:${c.pad}px; }
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label > label { font-size:${c.fs}px; letter-spacing:${c.ls}; }
  html:lang(de) .dg-login__panel-col .dg-account-field__hint,
  html:lang(de) .dg-login__panel-col .dg-account-form__link { font-size:${c.side}px; }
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
            rowW: Math.round(r.getBoundingClientRect().width),
            labelW: Math.round(l.getBoundingClientRect().width*10)/10,
            gap: Math.round((s.getBoundingClientRect().left - l.getBoundingClientRect().right)*10)/10,
            insidePanel: Math.round(panel.getBoundingClientRect().right - s.getBoundingClientRect().right - 10),
          };
        }));
      }
      await tag.evaluate(el => el.remove());
      console.log(c.name, JSON.stringify(rows));
    }
    await done();
  } finally { await browser.close(); }
})();

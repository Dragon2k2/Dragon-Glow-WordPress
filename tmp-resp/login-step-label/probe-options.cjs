'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 360, 390, 414];
const OPTIONS = [
  { name: 'baseline 11/0.04em', fs: '11px', ls: '0.04em' },
  { name: 'A 10px/0.02em', fs: '10px', ls: '0.02em' },
  { name: 'B 9.5px/0.02em', fs: '9.5px', ls: '0.02em' },
  { name: 'C 9px/0.02em', fs: '9px', ls: '0.02em' },
  { name: 'D 10px/0em', fs: '10px', ls: '0em' },
  { name: 'E 9.5px/0.01em', fs: '9.5px', ls: '0.01em' },
  { name: 'F 8.5px/0.02em', fs: '8.5px', ls: '0.02em' },
  { name: 'G 9px/0.04em', fs: '9px', ls: '0.04em' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-login__step-label' });
    for (const o of OPTIONS) {
      const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__step-label { font-size: ${o.fs}; letter-spacing: ${o.ls}; }
}` });
      const rows = [];
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => [...document.querySelectorAll('.dg-login__step-label')].map(e => ({
          t: e.textContent.trim(), over: e.scrollWidth - e.clientWidth, sw: e.scrollWidth, cw: e.clientWidth,
        })));
        const max = Math.max(...d.map(x => x.over));
        rows.push(`${w}:max=${max}(${d.map(x => x.over).join(',')})`);
      }
      console.log(o.name, '|', rows.join(' | '));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

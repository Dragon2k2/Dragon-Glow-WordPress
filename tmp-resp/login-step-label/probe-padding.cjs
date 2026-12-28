'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const OPTIONS = [
  { name: 'A: 10px/0.02em, step pad 8px 2px, steps gap 4px', fs: '10px', ls: '0.02em', pad: '8px 2px', gap: '4px' },
  { name: 'B: 10px/0.02em, step pad 8px 3px, steps gap 4px', fs: '10px', ls: '0.02em', pad: '8px 3px', gap: '4px' },
  { name: 'C: 10px/0.02em, step pad 8px 3px, steps gap 5px', fs: '10px', ls: '0.02em', pad: '8px 3px', gap: '5px' },
  { name: 'D: 9.5px/0.02em, step pad 8px 3px, steps gap 5px', fs: '9.5px', ls: '0.02em', pad: '8px 3px', gap: '5px' },
  { name: 'E: 9px/0.02em, step pad 8px 3px, steps gap 5px', fs: '9px', ls: '0.02em', pad: '8px 3px', gap: '5px' },
  { name: 'F: 10px/0em, step pad 8px 3px, steps gap 4px', fs: '10px', ls: '0em', pad: '8px 3px', gap: '4px' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-login__step-label' });
    for (const o of OPTIONS) {
      const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__steps { gap: ${o.gap}; }
  html:lang(de) .dg-login__step { padding: ${o.pad}; }
  html:lang(de) .dg-login__step-label { font-size: ${o.fs}; letter-spacing: ${o.ls}; }
}` });
      const rows = [];
      for (const w of [320, 360, 390]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => [...document.querySelectorAll('.dg-login__step-label')].map(e => ({
          over: e.scrollWidth - e.clientWidth,
          h: Math.round(e.getBoundingClientRect().height * 10) / 10,
          subH: Math.round(e.parentElement.querySelector('.dg-login__step-sub').getBoundingClientRect().height * 10) / 10,
        })));
        rows.push(`${w}:${d.map(x => x.over).join(',')}(h=${d[2].h},sub=${d[2].subH})`);
      }
      console.log(o.name, '|', rows.join(' | '));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

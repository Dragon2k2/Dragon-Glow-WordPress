'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const OPTIONS = [
  { fs: '9px', ls: '0.01em', pad: '8px 3px', gap: '5px' },
  { fs: '9px', ls: '0em', pad: '8px 3px', gap: '5px' },
  { fs: '9px', ls: '0.01em', pad: '8px 2px', gap: '5px' },
  { fs: '9px', ls: '0.02em', pad: '8px 2px', gap: '5px' },
  { fs: '9.5px', ls: '0.01em', pad: '8px 2px', gap: '5px' },
  { fs: '9.5px', ls: '0.02em', pad: '8px 2px', gap: '5px' },
  { fs: '10px', ls: '0.01em', pad: '8px 2px', gap: '5px' },
  { fs: '10px', ls: '0.02em', pad: '8px 2px', gap: '5px' },
  { fs: '10px', ls: '0.01em', pad: '8px 2px', gap: '4px' },
  { fs: '10px', ls: '0.02em', pad: '8px 1px', gap: '5px' },
  { fs: '10px', ls: '0.02em', pad: '8px 2px', gap: '4px' },
  { fs: '10px', ls: '0.03em', pad: '8px 1px', gap: '4px' },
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
      await page.setViewportSize({ width: 320, height: 900 });
      await page.waitForTimeout(30);
      const d = await page.evaluate(() => [...document.querySelectorAll('.dg-login__step')].map(s => {
        const l = s.querySelector('.dg-login__step-label');
        const sub = s.querySelector('.dg-login__step-sub');
        return { t: l.textContent.trim(), over: l.scrollWidth - l.clientWidth, subH: Math.round(sub.getBoundingClientRect().height * 10) / 10 };
      }));
      console.log(`${o.fs}/${o.ls} pad=${o.pad} gap=${o.gap} |`, d.map(x => `${x.t.split(' ')[0]}:${x.over}/sub${x.subH}`).join(' '));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 340, 360, 390, 414, 480, 560, 639];
const OPTIONS = [
  { name: 'A: DE step pad 8px 1px (font 11px unchanged)', css: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__step { padding: 8px 1px; }
}` },
  { name: 'B: DE step-label/sub font 12px, pad 8px 1px', css: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__step { padding: 8px 1px; }
  html:lang(de) .dg-login__step-label { font-size: 10px; letter-spacing: 0.01em; }
  html:lang(de) .dg-login__step-sub { font-size: 12px; }
}` },
  { name: 'C: DE steps gap 4px, step pad 8px 2px', css: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__steps { gap: 4px; }
  html:lang(de) .dg-login__step { padding: 8px 2px; }
}` },
  { name: 'D: DE sub 12px, steps gap 4px, step pad 8px 2px, label 10px/0.01em', css: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__steps { gap: 4px; }
  html:lang(de) .dg-login__step { padding: 8px 2px; }
  html:lang(de) .dg-login__step-label { font-size: 10px; letter-spacing: 0.01em; }
  html:lang(de) .dg-login__step-sub { font-size: 12px; }
}` },
  { name: 'E: force 2 lines via max-width 52px on DE sub', css: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__step-sub { max-width: 52px; margin-inline: auto; }
}` },
  { name: 'F: force 2 lines via max-width 60px on DE sub', css: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__step-sub { max-width: 60px; margin-inline: auto; }
}` },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-login__step-sub' });
    for (const o of OPTIONS) {
      const tag = await page.addStyleTag({ content: o.css });
      const rows = [];
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(30);
        const d = await page.evaluate(() => [...document.querySelectorAll('.dg-login__step')].map(s => {
          const l = s.querySelector('.dg-login__step-label');
          const sub = s.querySelector('.dg-login__step-sub');
          const range = document.createRange(); range.selectNodeContents(sub);
          const lines = [...new Set([...range.getClientRects()].map(r => Math.round(r.top)))].length;
          return { lOver: l.scrollWidth - l.clientWidth, lines: `${lines}L`, h: +sub.getBoundingClientRect().height.toFixed(1) };
        }));
        rows.push(`${w}:[${d.map(x => `${x.lines}/${x.h}/l${x.lOver}`).join(' ')}]`);
      }
      console.log(o.name, '|', rows.join(' | '));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

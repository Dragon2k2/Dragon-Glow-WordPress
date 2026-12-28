'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 360, 390, 414];

const OPTIONS = [
  { name: 'baseline', css: '' },
  {
    name: 'E: eyebrow smaller (8px/0.04em), badge 8px/4px8px/0.02em keep row',
    css: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__eyebrow { font-size: 8px; letter-spacing: 0.04em; }
  html:lang(de) .dg-login__member-badge { font-size: 8px; padding: 4px 8px; gap: 5px; letter-spacing: 0.02em; }
}`,
  },
  {
    name: 'F: badge own row align-start, 8px/4px8px',
    css: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__eyebrow-row { flex-wrap: wrap; }
  html:lang(de) .dg-login__member-badge { font-size: 8px; padding: 4px 8px; gap: 5px; letter-spacing: 0.02em; margin-right: auto; }
}`,
  },
  {
    name: 'G: badge own row align-start, 9px/4px9px',
    css: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__eyebrow-row { flex-wrap: wrap; }
  html:lang(de) .dg-login__member-badge { font-size: 9px; padding: 4px 9px; gap: 5px; letter-spacing: 0.02em; margin-right: auto; }
}`,
  },
  {
    name: 'H: badge own row align-end (right), 9px/4px10px',
    css: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__eyebrow-row { flex-wrap: wrap; }
  html:lang(de) .dg-login__member-badge { font-size: 9px; padding: 4px 10px; gap: 5px; letter-spacing: 0.02em; }
}`,
  },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-login__member-badge' });
    for (const opt of OPTIONS) {
      const tag = opt.css ? await page.addStyleTag({ content: opt.css }) : null;
      const rows = [];
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(40);
        const d = await page.evaluate(() => {
          const r = s => { const b = document.querySelector(s).getBoundingClientRect(); return { l: +b.left.toFixed(1), r: +b.right.toFixed(1), t: +b.top.toFixed(1), b: +b.bottom.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
          const row = r('.dg-login__eyebrow-row');
          const eb = r('.dg-login__eyebrow');
          const badge = r('.dg-login__member-badge');
          const inner = r('.dg-login__filigree--inner');
          const outer = r('.dg-login__filigree--outer');
          const title = r('.dg-login__title');
          const show = r('.dg-login__showcase');
          return {
            sameRow: Math.abs(eb.t - badge.t) < 3,
            gapInner: +(inner.r - badge.r).toFixed(1),
            gapOuter: +(outer.r - badge.r).toFixed(1),
            gapShow: +(show.r - badge.r).toFixed(1),
            badgeLeft: badge.l, badgeW: badge.w,
            gapTitle: +(title.t - badge.b).toFixed(1),
            rowH: row.h,
          };
        });
        rows.push(`${w}:${d.sameRow ? 'ROW' : 'STACK'} in=${d.gapInner} out=${d.gapOuter} show=${d.gapShow} bL=${d.badgeLeft} w=${d.badgeW} titleGap=${d.gapTitle}`);
      }
      console.log(opt.name, '|', rows.join(' | '));
      if (tag) await tag.evaluate(el => el.remove());
    }
    await done();
  } finally {
    await browser.close();
  }
})();

'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 360, 390, 414, 480, 560, 639];

const OPTIONS = [
  {
    name: 'baseline',
    stack: false,
    size: '7.5px', pad: '4px', gap: '4px', ls: '0.01em',
  },
  {
    name: 'A: stack, 8px/5px8px, 0.02em',
    stack: true,
    size: '8px', pad: '4px 8px', gap: '5px', ls: '0.02em',
  },
  {
    name: 'B: stack, 9px/4px9px, 0.02em',
    stack: true,
    size: '9px', pad: '4px 9px', gap: '5px', ls: '0.02em',
  },
  {
    name: 'C: stack, 9px/4px10px 4px8px, 0.03em',
    stack: true,
    size: '9px', pad: '4px 10px 4px 8px', gap: '5px', ls: '0.03em',
  },
  {
    name: 'D: keep row, badge 7px/3px4px',
    stack: false,
    size: '7px', pad: '3px 4px', gap: '3px', ls: '0.01em',
  },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-login__member-badge' });
      for (const opt of OPTIONS) {
        const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__showcase-top {
    flex-direction: column;
    align-items: flex-start;
    gap: ${opt.stack ? '8px' : '4px'};
  }
  html:lang(de) .dg-login__member-badge {
    font-size: ${opt.size};
    padding: ${opt.pad};
    gap: ${opt.gap};
    letter-spacing: ${opt.ls};
  }
}` });
        const rows = [];
        for (const w of WIDTHS) {
          await page.setViewportSize({ width: w, height: 900 });
          await page.waitForTimeout(40);
          const d = await page.evaluate(() => {
            const r = s => { const b = document.querySelector(s).getBoundingClientRect(); return { l: +b.left.toFixed(1), r: +b.right.toFixed(1), t: +b.top.toFixed(1), b: +b.bottom.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
            const top = r('.dg-login__showcase-top');
            const eb = r('.dg-login__eyebrow');
            const badge = r('.dg-login__member-badge');
            const inner = r('.dg-login__filigree--inner');
            const outer = r('.dg-login__filigree--outer');
            return {
              sameRow: Math.abs(eb.t - badge.t) < 3,
              gapInner: +(inner.r - badge.r).toFixed(1),
              gapOuter: +(outer.r - badge.r).toFixed(1),
              gapEbBadge: +(badge.l - eb.r).toFixed(1),
              badgeW: badge.w, badgeH: badge.h,
              topH: top.h,
            };
          });
          rows.push(`${w}:${d.sameRow ? 'ROW' : 'STACK'} in=${d.gapInner} out=${d.gapOuter} eb=${d.gapEbBadge} b=${d.badgeW}x${d.badgeH} topH=${d.topH}`);
        }
        console.log(lang.toUpperCase(), opt.name, '|', rows.join(' | '));
        await tag.evaluate(el => el.remove());
      }
      await done();
    }
  } finally {
    await browser.close();
  }
})();

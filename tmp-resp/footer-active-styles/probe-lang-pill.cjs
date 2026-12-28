/* Measure .dg-language-switch flag / label / border geometry on localhost.
   One page load per language, resize in place (CLAUDE.md §F.3). */
'use strict';
const { chromium } = require('playwright');
const { openPage, sweepWidths } = require('../lib/target.cjs');

const WIDTHS = [320, 340, 359, 360, 375, 390, 414, 500, 639, 640, 768, 1024, 1280];

(async () => {
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, width: 320, path: '/' });
      const rows = await sweepWidths(page, WIDTHS, () => {
        const s = document.querySelector('details.dg-language > summary.dg-language-switch');
        if (!s) return { missing: true };
        const f = s.querySelector('img.dg-language-switch__flag');
        const l = s.querySelector('span.dg-language-switch__label');
        const sr = s.getBoundingClientRect(), fr = f.getBoundingClientRect(), lr = l.getBoundingClientRect();
        const cs = getComputedStyle(s), fcs = getComputedStyle(f), lcs = getComputedStyle(l);
        return {
          sw: +sr.width.toFixed(2), sh: +sr.height.toFixed(2),
          flagW: +fr.width.toFixed(2), flagH: +fr.height.toFixed(2),
          labelW: +lr.width.toFixed(2), fs: lcs.fontSize,
          pad: `${cs.paddingTop}/${cs.paddingRight}/${cs.paddingBottom}/${cs.paddingLeft}`,
          gap: cs.gap, just: cs.justifyContent, bw: cs.borderTopWidth,
          flagL: +(fr.left - sr.left).toFixed(2),
          labR: +(sr.right - lr.right).toFixed(2),
          between: +(lr.left - fr.right).toFixed(2),
          ver: ([...document.styleSheets].map((x) => x.href).filter(Boolean).find((h) => /header-nav\.css/.test(h)) || ''),
        };
      });
      for (const d of rows) {
        console.log(lang.toUpperCase(), d.width, JSON.stringify(d));
      }
      await done();
    }
  } finally {
    if (browser) await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });

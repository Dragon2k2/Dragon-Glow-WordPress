/* Verify .dg-language-switch flag & label breathing room on localhost.
   One load per language, sweepWidths in place (CLAUDE.md §F.3). */
'use strict';
const { chromium } = require('playwright');
const { openPage, sweepWidths } = require('../lib/target.cjs');

const VERSION = '1.20.71';
const WIDTHS = [320, 340, 359, 360, 375, 390, 414, 500, 639, 640, 768, 1024, 1280];
let pass = 0, fail = 0;
function check(ok, name, detail) {
  if (ok) pass++;
  else { fail++; console.log('FAIL', name, detail); }
}

(async () => {
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, width: 320, path: '/' });
      const rows = await sweepWidths(page, WIDTHS, () => {
        const s = document.querySelector('details.dg-language > summary.dg-language-switch');
        const f = s.querySelector('img.dg-language-switch__flag');
        const l = s.querySelector('span.dg-language-switch__label');
        const sr = s.getBoundingClientRect(), fr = f.getBoundingClientRect(), lr = l.getBoundingClientRect();
        const cs = getComputedStyle(s);
        return {
          sw: +sr.width.toFixed(2),
          flagL: +(fr.left - sr.left).toFixed(2),
          labR: +(sr.right - lr.right).toFixed(2),
          between: +(lr.left - fr.right).toFixed(2),
          pad: cs.paddingInlineStart,
          just: cs.justifyContent,
          ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ver: ([...document.styleSheets].map((x) => x.href).filter(Boolean).find((h) => /header-nav\.css/.test(h)) || ''),
        };
      });
      for (const d of rows) {
        const minInset = d.width < 360 ? 4.5 : 4.5;
        check(d.flagL >= minInset && d.labR >= minInset && Math.abs(d.flagL - d.labR) <= 1,
          `${lang}@${d.width} pill breathing room`, JSON.stringify(d));
        check(d.between >= 4 && d.ver.includes(`ver=${VERSION}`),
          `${lang}@${d.width} gap, version`, JSON.stringify(d));
        console.log(`${lang.toUpperCase()} ${d.width} sw=${d.sw} flagL=${d.flagL} labR=${d.labR} between=${d.between} ovf=${d.ovf}`);
      }
      await done();
    }

    const { page, done } = await openPage(browser, { lang: 'de', width: 390, reducedMotion: 'reduce', path: '/' });
    const rm = await page.evaluate(() => {
      const s = document.querySelector('details.dg-language > summary.dg-language-switch');
      const sr = s.getBoundingClientRect();
      const f = s.querySelector('img.dg-language-switch__flag').getBoundingClientRect();
      const l = s.querySelector('span.dg-language-switch__label').getBoundingClientRect();
      return { flagL: +(f.left - sr.left).toFixed(2), labR: +(sr.right - l.right).toFixed(2), ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    check(rm.flagL >= 4.5 && rm.labR >= 4.5 && rm.ovf === 0, 'DE 390 reduced-motion pill', JSON.stringify(rm));
    await done();
  } finally {
    if (browser) await browser.close();
  }
  console.log(`\n${pass} PASS, ${fail} FAIL`);
  if (fail) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });

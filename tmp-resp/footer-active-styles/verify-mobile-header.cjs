/* Verify EN/DE mobile header parity and enlarged brand group on localhost.
   Resize in place (1 page load per language) per CLAUDE.md §F.3. */
'use strict';
const { chromium } = require('playwright');
const { openPage, sweepWidths } = require('../lib/target.cjs');

const VERSION = '1.20.68';
const WIDTHS = [320, 340, 359, 360, 375, 390, 414, 500, 639];
let pass = 0, fail = 0;
function check(ok, name, detail) {
  if (ok) { pass++; } else { fail++; console.log('FAIL', name, detail); }
}

(async () => {
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, width: 320, path: '/' });
      const rows = await sweepWidths(page, WIDTHS, () => {
        const g = (s) => document.querySelector(s);
        const bx = (s) => { const r = g(s).getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), r: +r.right.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; };
        const c = g('.dg-nav-container'), cr = c.getBoundingClientRect();
        const pr = parseFloat(getComputedStyle(c).paddingRight) || 0;
        const br = bx('.dg-nav-brand-group'), au = bx('.dg-nav-auth-group');
        const lo = bx('.dg-nav-brand__mark'), nm = bx('.dg-nav-brand-name');
        const cs = [...document.styleSheets].map((s) => s.href).filter(Boolean).find((h) => /header-nav\.css/.test(h)) || '';
        return {
          wrap: getComputedStyle(c).flexWrap,
          headH: +cr.height.toFixed(1),
          logoW: lo.w, nameW: nm.w, brandW: br.w, authW: au.w,
          gap: +(au.x - br.r).toFixed(1),
          auR: au.r, innerR: +(cr.right - pr).toFixed(1),
          row: Math.abs(au.y - br.y) > 10 ? 2 : 1,
          ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ver: cs,
        };
      });
      for (const d of rows) {
        const w = d.width;
        const minName = w < 360 ? 102 : 127;
        const minBrand = w < 360 ? 150 : 179;
        check(d.wrap === 'nowrap' && d.row === 1 && d.headH <= 78 && d.gap >= 5,
          `${lang}@${w} single-row header`, JSON.stringify(d));
        check(d.logoW >= 44 && d.nameW >= minName && d.brandW >= minBrand,
          `${lang}@${w} enlarged brand group`, JSON.stringify(d));
        check(d.auR <= d.innerR + 0.6 && d.ovf === 0,
          `${lang}@${w} right gutter + no overflow`, JSON.stringify(d));
        check(d.ver.includes(`ver=${VERSION}`), `${lang}@${w} asset version`, d.ver);
        console.log(`${lang.toUpperCase()} ${w} headH=${d.headH} logo=${d.logoW} name=${d.nameW} brand=${d.brandW} auth=${d.authW} gap=${d.gap} auR=${d.auR}/${d.innerR} ovf=${d.ovf}`);
      }
      await done();
    }

    const { page, done } = await openPage(browser, { lang: 'de', width: 320, reducedMotion: 'reduce', path: '/' });
    const rm = await page.evaluate(() => {
      const g = (s) => document.querySelector(s);
      const br = g('.dg-nav-brand-group').getBoundingClientRect();
      const au = g('.dg-nav-auth-group').getBoundingClientRect();
      return { wrap: getComputedStyle(g('.dg-nav-container')).flexWrap, logoW: g('.dg-nav-brand__mark').getBoundingClientRect().width, row: Math.abs(au.y - br.y) > 10 ? 2 : 1, ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    check(rm.wrap === 'nowrap' && rm.row === 1 && rm.logoW >= 44 && rm.ovf === 0, 'DE 320 reduced-motion header', JSON.stringify(rm));
    await done();
  } finally {
    if (browser) await browser.close();
  }
  console.log(`\n${pass} PASS, ${fail} FAIL`);
  if (fail) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });

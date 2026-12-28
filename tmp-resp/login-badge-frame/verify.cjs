'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 360, 390, 414, 480, 560, 639, 640, 768, 1024, 1100, 1280, 1440];
let fails = 0;
function check(ok, label, detail) {
  if (!ok) { fails++; console.log('FAIL', label, detail); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-login__member-badge' });
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(40);
        const d = await page.evaluate(() => {
          const r = s => { const b = document.querySelector(s).getBoundingClientRect(); return { l: +b.left.toFixed(1), r: +b.right.toFixed(1), t: +b.top.toFixed(1), b: +b.bottom.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
          const badge = r('.dg-login__member-badge');
          const inner = r('.dg-login__filigree--inner');
          const outer = r('.dg-login__filigree--outer');
          const frame = r('.dg-login__frame');
          const eb = r('.dg-login__eyebrow');
          const dot = r('.dg-login__pulse-dot');
          const cs = getComputedStyle(document.querySelector('.dg-login__member-badge'));
          return {
            badge, inner, outer, frame, eb, dot,
            gapInner: +(inner.r - badge.r).toFixed(1),
            gapOuter: +(outer.r - badge.r).toFixed(1),
            gapFrame: +(frame.r - badge.r).toFixed(1),
            sameRow: Math.abs(eb.t - badge.t) < 3,
            docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            fs: cs.fontSize, pad: cs.padding, gap: cs.gap, ls: cs.letterSpacing,
            dotVisible: dot.w > 0 && dot.r < badge.r,
          };
        });
        const mobile = w < 640;
        if (lang === 'de' && mobile) {
          check(d.gapInner >= 8, `${lang}@${w} gapInner >= 8`, d.gapInner);
          check(d.gapOuter >= 14, `${lang}@${w} gapOuter >= 14`, d.gapOuter);
          check(d.gapFrame >= 20, `${lang}@${w} gapFrame >= 20`, d.gapFrame);
        } else if (mobile) {
          // EN mobile baseline: badge stays on the eyebrow row, no overflow past the inner filigree at ≥360px.
          check(d.sameRow, `${lang}@${w} sameRow`, d.sameRow);
          check(d.gapInner >= -1, `${lang}@${w} gapInner >= -1`, d.gapInner);
        } else {
          check(d.gapInner >= 12, `${lang}@${w} gapInner >= 12`, d.gapInner);
        }
        check(d.docOverflow === 0, `${lang}@${w} docOverflow`, d.docOverflow);
        check(d.dotVisible, `${lang}@${w} dot inside badge`, JSON.stringify(d.dot));
        console.log(`${lang.toUpperCase()} ${w} gapInner=${d.gapInner} gapOuter=${d.gapOuter} gapFrame=${d.gapFrame} sameRow=${d.sameRow} fs=${d.fs} pad=${d.pad} gap=${d.gap} ls=${d.ls} ovf=${d.docOverflow}`);
      }
      await done();
    }

    // reduced motion (DE 320)
    const ctx = await browser.newContext({ viewport: { width: 320, height: 900 }, reducedMotion: 'reduce', locale: 'de-DE' });
    const page = await ctx.newPage();
    await page.goto(baseURL + '/login/?dg_lang=de', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.dg-login__member-badge');
    const rm = await page.evaluate(() => {
      const b = document.querySelector('.dg-login__member-badge').getBoundingClientRect();
      const inner = document.querySelector('.dg-login__filigree--inner').getBoundingClientRect();
      return { gapInner: +(inner.right - b.right).toFixed(1), dotAnimation: getComputedStyle(document.querySelector('.dg-login__pulse-dot')).animationName };
    });
    check(rm.gapInner >= 8, 'reduced-motion gapInner', rm.gapInner);
    console.log('REDUCED-MOTION', JSON.stringify(rm));
    await ctx.close();
  } finally {
    await browser.close();
  }
  console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILS`);
  process.exit(fails ? 1 : 0);
})();

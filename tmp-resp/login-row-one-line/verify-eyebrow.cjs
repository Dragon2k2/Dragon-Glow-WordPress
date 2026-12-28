'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [305, 320, 340, 360, 390, 414, 430, 480, 560, 639, 640, 768, 1024, 1279, 1280, 1440];
let fails = 0;
function check(ok, label, detail) {
  if (!ok) { fails++; console.log('FAIL', label, detail); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const path of ['/login/?auth=forgot-password', '/login/']) {
      for (const lang of ['de', 'en']) {
        const { page, done } = await openPage(browser, { lang, path, waitFor: '.dg-login__eyebrow-row' });
        let lastVer = '';
        for (const w of WIDTHS) {
          await page.setViewportSize({ width: w, height: 900 });
          await page.waitForTimeout(35);
          const d = await page.evaluate(() => {
            const row = document.querySelector('.dg-login__eyebrow-row');
            const eb = row.querySelector('.dg-account-auth__eyebrow');
            const lines = [...row.querySelectorAll('.dg-login__eyebrow-line')];
            const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
            const rr = row.getBoundingClientRect(), er = eb.getBoundingClientRect();
            const ecs = getComputedStyle(eb);
            const rg = document.createRange(); rg.selectNodeContents(eb);
            return {
              txt: eb.textContent.trim(),
              w: +rr.width.toFixed(1),
              clearL: +(rr.left - frame.left).toFixed(1),
              clearR: +(frame.right - rr.right).toFixed(1),
              lines: new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size,
              over: eb.scrollWidth - eb.clientWidth,
              fs: ecs.fontSize, ls: ecs.letterSpacing,
              lineW: +lines[0].getBoundingClientRect().width.toFixed(1),
              gap: getComputedStyle(row).gap,
              centered: Math.abs((rr.left - frame.left) - (frame.right - rr.right)) <= 1.5,
              docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
              ver: (performance.getEntriesByType('resource').find(e => e.name.includes('login.css')) || {}).name || '',
            };
          });
          check(d.clearL >= 8 && d.clearR >= 8, `${path} ${lang}@${w} frame clearance`, `L${d.clearL}/R${d.clearR}`);
          check(d.lines === 1, `${path} ${lang}@${w} eyebrow lines`, d.lines);
          check(d.over === 0, `${path} ${lang}@${w} eyebrow no clip`, d.over);
          check(d.docOvf === 0, `${path} ${lang}@${w} docOverflow`, d.docOvf);
          if (w >= 360 && w <= 1023) check(d.centered, `${path} ${lang}@${w} centered`, `L${d.clearL}/R${d.clearR}`);
          if (w <= 639) {
            check(d.fs === '12px' && d.ls === '0.96px' && d.lineW === 16 && d.gap === '4px', `${path} ${lang}@${w} shared mobile sizing`, JSON.stringify(d));
          } else {
            check(d.fs === '12px' && d.ls === '2.88px' && d.lineW === 24, `${path} ${lang}@${w} untouched sizing`, JSON.stringify(d));
          }
          lastVer = d.ver;
          console.log(`${path} ${lang.toUpperCase()} ${w} "${d.txt}" w${d.w}/L${d.clearL}/R${d.clearR}/fs${d.fs}/ls${d.ls}/line${d.lineW} ovf=${d.docOvf}`);
        }
        check(lastVer.includes('ver=1.20.61'), `${path} ${lang} login.css version`, lastVer);
        await done();
      }
    }
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/?auth=forgot-password', reducedMotion: 'reduce', waitFor: '.dg-login__eyebrow-row' });
    await page.setViewportSize({ width: 320, height: 900 });
    await page.waitForTimeout(60);
    const rm = await page.evaluate(() => {
      const row = document.querySelector('.dg-login__eyebrow-row');
      const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
      const rr = row.getBoundingClientRect();
      return { clearL: +(rr.left - frame.left).toFixed(1), clearR: +(frame.right - rr.right).toFixed(1), ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    check(rm.clearL >= 8 && rm.clearR >= 8 && rm.ovf === 0, 'reduced-motion 320', rm);
    console.log('REDUCED-MOTION', JSON.stringify(rm));
    await done();
  } finally {
    await browser.close();
  }
  console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILS`);
  process.exit(fails ? 1 : 0);
})();

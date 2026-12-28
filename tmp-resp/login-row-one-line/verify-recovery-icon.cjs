'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 390, 640, 768, 1023, 1024, 1100, 1279, 1280, 1440];
const PATHS = ['/login/?auth=reset-complete', '/login/?auth=check-email', '/login/?auth=invalid-link'];
let fails = 0;
function check(ok, label, detail) {
  if (!ok) { fails++; console.log('FAIL', label, detail); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const path of PATHS) {
      for (const lang of ['en', 'de']) {
        const { page, done } = await openPage(browser, { lang, path, waitFor: '.dg-login__eyebrow-row' });
        let lastVer = '';
        for (const w of WIDTHS) {
          await page.setViewportSize({ width: w, height: 900 });
          await page.waitForTimeout(35);
          const d = await page.evaluate(() => {
            const ico = document.querySelector('.dg-recovery__icon');
            const row = document.querySelector('.dg-login__eyebrow-row');
            const head = document.querySelector('.dg-login__head');
            const eb = row.querySelector('.dg-account-auth__eyebrow');
            const ir = ico ? ico.getBoundingClientRect() : null;
            const rr = row.getBoundingClientRect(), hr = head.getBoundingClientRect();
            const rg = document.createRange(); rg.selectNodeContents(eb);
            return {
              hasIcon: !!ico,
              iconText: ico ? ico.textContent.trim() : '',
              above: ico ? ir.bottom <= rr.top : null,
              gap: ico ? +(rr.top - ir.bottom).toFixed(1) : null,
              icoCenterDelta: ico ? +((ir.left + ir.right) / 2 - (hr.left + hr.right) / 2).toFixed(1) : null,
              rowCenterDelta: +((rr.left + rr.right) / 2 - (hr.left + hr.right) / 2).toFixed(1),
              eyebrowLines: new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size,
              docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
              ver: (performance.getEntriesByType('resource').find(e => e.name.includes('login.css')) || {}).name || '',
            };
          });
          check(d.eyebrowLines === 1 && d.docOvf === 0, `${path} ${lang}@${w} eyebrow/ovf`, JSON.stringify(d));
          if (d.hasIcon) {
            check(d.above && d.gap >= 8, `${path} ${lang}@${w} icon above row`, JSON.stringify(d));
            check(Math.abs(d.icoCenterDelta) <= 1.5 && Math.abs(d.rowCenterDelta) <= 1.5, `${path} ${lang}@${w} centered`, JSON.stringify(d));
          } else {
            check(Math.abs(d.rowCenterDelta) <= 1.5, `${path} ${lang}@${w} centered (no icon)`, JSON.stringify(d));
          }
          lastVer = d.ver;
          console.log(`${path} ${lang.toUpperCase()} ${w} icon=${d.iconText || '-'} above=${d.above} gap=${d.gap} c=${d.icoCenterDelta}/${d.rowCenterDelta} ovf=${d.docOvf}`);
        }
        check(lastVer.includes('ver=1.20.62'), `${path} ${lang} login.css version`, lastVer);
        await done();
      }
    }
    const rm = await openPage(browser, { lang: 'de', path: '/login/?auth=reset-complete', reducedMotion: 'reduce', waitFor: '.dg-recovery__icon' });
    await rm.page.setViewportSize({ width: 1024, height: 900 });
    await rm.page.waitForTimeout(60);
    const r = await rm.page.evaluate(() => {
      const ir = document.querySelector('.dg-recovery__icon').getBoundingClientRect();
      const rr = document.querySelector('.dg-login__eyebrow-row').getBoundingClientRect();
      const hr = document.querySelector('.dg-login__head').getBoundingClientRect();
      return { above: ir.bottom <= rr.top, gap: +(rr.top - ir.bottom).toFixed(1), centered: Math.abs((ir.left + ir.right) / 2 - (hr.left + hr.right) / 2) <= 1.5 };
    });
    check(r.above && r.gap >= 8 && r.centered, 'reduced-motion 1024', r);
    console.log('REDUCED-MOTION', JSON.stringify(r));
    await rm.done();
  } finally {
    await browser.close();
  }
  console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILS`);
  process.exit(fails ? 1 : 0);
})();

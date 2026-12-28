'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 340, 360, 390, 430, 480, 560, 639, 640, 768, 1024, 1280, 1440];
const PATH = '/register/?redirect_to=https%3A%2F%2Fdragonglow.freehosting.dev%2Flogin%2F%3Fdg_lang%3Dde%26i%3D1';
let fails = 0;
function check(ok, label, detail) { if (!ok) { fails++; console.log('FAIL', label, detail); } }

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['de', 'en']) {
      const { page, done } = await openPage(browser, { lang, path: PATH, waitFor: '.dg-register-form__divider-text' });
      let ver = '';
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => {
          const panel = document.querySelector('.dg-account-auth__panel-grid');
          const pcs = getComputedStyle(panel), pa = panel.getBoundingClientRect();
          const innerLeft = pa.left + parseFloat(pcs.paddingLeft), innerRight = pa.right - parseFloat(pcs.paddingRight);
          const el = document.querySelector('.dg-register-form__divider-text');
          const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
          const div = document.querySelector('.dg-register-form__divider').getBoundingClientRect();
          return {
            w: +r.width.toFixed(1),
            leftGap: +(r.left - innerLeft).toFixed(1),
            rightGap: +(innerRight - r.right).toFixed(1),
            withinDivider: r.left >= div.left - 1.5 && r.right <= div.right + 1.5,
            fs: cs.fontSize, ls: cs.letterSpacing, pad: cs.paddingLeft,
            docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ver: (performance.getEntriesByType('resource').find(e => e.name.includes('style.css')) || {}).name || '',
          };
        });
        const within = w < 640 ? d.leftGap >= 0 && d.rightGap >= 0 : d.withinDivider;
        check(within, `${lang}@${w} divider within frame`, JSON.stringify(d));
        if (w < 640 && !(lang === 'de' && w === 639)) check(d.docOvf === 0, `${lang}@${w} docOvf`, JSON.stringify(d));
        ver = d.ver;
        console.log(`${lang.toUpperCase()} ${w} w=${d.w} gap=${d.leftGap}/${d.rightGap} fs=${d.fs} ls=${d.ls} ovf=${d.docOvf}`);
      }
      check(ver.includes('ver=1.20.66'), `${lang} style.css version`, ver);
      await done();
    }
    const rm = await openPage(browser, { lang: 'de', path: PATH, reducedMotion: 'reduce', waitFor: '.dg-register-form__divider-text' });
    await rm.page.setViewportSize({ width: 320, height: 900 });
    await rm.page.waitForTimeout(50);
    const r = await rm.page.evaluate(() => {
      const panel = document.querySelector('.dg-account-auth__panel-grid'), pcs = getComputedStyle(panel), pa = panel.getBoundingClientRect();
      const r = document.querySelector('.dg-register-form__divider-text').getBoundingClientRect();
      return { leftGap: +(r.left - pa.left - parseFloat(pcs.paddingLeft)).toFixed(1), rightGap: +(pa.right - parseFloat(pcs.paddingRight) - r.right).toFixed(1), ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    check(r.leftGap >= 0 && r.rightGap >= 0 && r.ovf === 0, 'reduced-motion 320', r);
    console.log('REDUCED-MOTION', JSON.stringify(r));
    await rm.done();
  } finally { await browser.close(); }
  console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILS`);
  process.exit(fails ? 1 : 0);
})();

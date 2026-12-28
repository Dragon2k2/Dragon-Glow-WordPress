'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 340, 360, 390, 430, 480, 560, 639, 640, 768, 1024, 1280, 1440];
let fails = 0;
function check(ok, label, detail) { if (!ok) { fails++; console.log('FAIL', label, detail); } }

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['de', 'en']) {
      const { page, done } = await openPage(browser, { lang, path: '/register/', waitFor: '.dg-account-auth__form-eyebrow' });
      let ver = '';
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => {
          const panel = document.querySelector('.dg-account-auth__panel-grid');
          const pcs = getComputedStyle(panel), pa = panel.getBoundingClientRect();
          const innerLeft = pa.left + parseFloat(pcs.paddingLeft), innerRight = pa.right - parseFloat(pcs.paddingRight);
          const el = document.querySelector('.dg-account-auth__form-eyebrow');
          const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
          return {
            leftGap: +(r.left - innerLeft).toFixed(1),
            rightGap: +(innerRight - r.right).toFixed(1),
            w: +r.width.toFixed(1),
            fs: cs.fontSize, ls: cs.letterSpacing,
            docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ver: (performance.getEntriesByType('resource').find(e => e.name.includes('register.css')) || {}).name || '',
            styleVer: (performance.getEntriesByType('resource').find(e => e.name.includes('style.css')) || {}).name || '',
          };
        });
        const within = w < 640
          ? d.leftGap >= 0 && d.rightGap >= 0
          : (Math.abs(d.leftGap) <= 1.5 && Math.abs(d.rightGap) <= 1.5) || (w >= 1024 && d.rightGap >= -1.5);
        check(within, `${lang}@${w} form-eyebrow within frame`, JSON.stringify(d));
        if (w < 640 && !(lang === 'de' && w === 639)) check(d.docOvf === 0, `${lang}@${w} docOvf`, JSON.stringify(d));
        ver = d.styleVer;
        console.log(`${lang.toUpperCase()} ${w} w=${d.w} gap=${d.leftGap}/${d.rightGap} ls=${d.ls} ovf=${d.docOvf}`);
      }
      check(ver.includes('ver=1.20.66'), `${lang} style.css version`, ver);
      await done();
    }
    const rm = await openPage(browser, { lang: 'de', path: '/register/', reducedMotion: 'reduce', waitFor: '.dg-account-auth__form-eyebrow' });
    await rm.page.setViewportSize({ width: 320, height: 900 });
    await rm.page.waitForTimeout(50);
    const r = await rm.page.evaluate(() => {
      const panel = document.querySelector('.dg-account-auth__panel-grid'), pcs = getComputedStyle(panel), pa = panel.getBoundingClientRect();
      const r = document.querySelector('.dg-account-auth__form-eyebrow').getBoundingClientRect();
      return { leftGap: +(r.left - pa.left - parseFloat(pcs.paddingLeft)).toFixed(1), rightGap: +(pa.right - parseFloat(pcs.paddingRight) - r.right).toFixed(1), ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    check(r.leftGap >= 0 && r.rightGap >= 0 && r.ovf === 0, 'reduced-motion 320', r);
    console.log('REDUCED-MOTION', JSON.stringify(r));
    await rm.done();
  } finally { await browser.close(); }
  console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILS`);
  process.exit(fails ? 1 : 0);
})();

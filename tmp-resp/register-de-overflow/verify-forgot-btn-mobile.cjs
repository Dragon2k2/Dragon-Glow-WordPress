'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [305, 320, 340, 360, 375, 390, 414, 430, 480, 560, 639, 640, 768, 1024, 1279, 1280, 1440];
let fails = 0;
function check(ok, label, detail) {
  if (!ok) { fails++; console.log('FAIL', label, detail); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['de', 'en']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/?auth=forgot-password', waitFor: 'button.dg-login__submit' });
      let lastVer = '';
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.addStyleTag({ content: '.dg-login__submit { transition: none !important; }' });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => {
          const btn = document.querySelector('button.dg-login__submit');
          const txt = btn.querySelector('[data-dg-loading-text]');
          const ico = btn.querySelector('.material-symbols-outlined');
          const frame = btn.querySelector('.dg-login__submit-frame').getBoundingClientRect();
          const br = btn.getBoundingClientRect(), tr = txt.getBoundingClientRect(), ir = ico.getBoundingClientRect();
          const cs = getComputedStyle(btn), tcs = getComputedStyle(txt);
          const rg = document.createRange(); rg.selectNodeContents(txt);
          return {
            lines: new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size,
            inText: tr.left >= frame.left + 2 && tr.right <= frame.right - 2 && tr.top >= frame.top + 2 && tr.bottom <= frame.bottom - 2,
            inIco: ir.top >= frame.top + 1 && ir.bottom <= frame.bottom - 1 && ir.left >= frame.left + 1 && ir.right <= frame.right - 1,
            txtOver: txt.scrollWidth - txt.clientWidth,
            btnH: +br.height.toFixed(1),
            dir: cs.flexDirection, fs: tcs.fontSize, ls: tcs.letterSpacing,
            docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ver: (performance.getEntriesByType('resource').find(e => e.name.includes('login.css')) || {}).name || '',
          };
        });
        if (lang === 'en' && w >= 320) {
          check(d.inText && d.inIco, `${lang}@${w} inside gold frame`);
        }
        if (lang === 'de' && w <= 639) {
          check(d.inText && d.inIco, `de@${w} inside gold frame`);
          check(d.dir === 'column' && d.btnH === 68 && d.lines === 2 && d.fs === '13px' && d.ls === '1.3px', `de@${w} stacked layout`, JSON.stringify(d));
        } else if (lang === 'de' && w >= 1024 && w <= 1279) {
          check(d.inText && d.inIco, `de@${w} inside gold frame`);
          check(d.dir === 'row' && d.lines === 1 && d.btnH === 48 && d.fs === '14px' && d.ls === '2.24px', `de@${w} laptop layout`, JSON.stringify(d));
        } else {
          check(d.dir === 'row' && d.lines === 1 && d.fs === '16px' && d.ls === '3.2px', `${lang}@${w} untouched layout`, JSON.stringify(d));
        }
        lastVer = d.ver;
        console.log(`${lang.toUpperCase()} ${w} L${d.lines}/in${d.inText ? 1 : 0}/ico${d.inIco ? 1 : 0}/H${d.btnH}/${d.dir} fs=${d.fs} ls=${d.ls} ovf=${d.docOvf}`);
      }
      check(lastVer.includes('ver=1.20.61'), `${lang} login.css version`, lastVer);
      await done();
    }
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/?auth=forgot-password', reducedMotion: 'reduce', waitFor: 'button.dg-login__submit' });
    await page.setViewportSize({ width: 320, height: 900 });
    await page.waitForTimeout(60);
    const rm = await page.evaluate(() => {
      const btn = document.querySelector('button.dg-login__submit');
      const txt = btn.querySelector('[data-dg-loading-text]');
      const frame = btn.querySelector('.dg-login__submit-frame').getBoundingClientRect();
      const tr = txt.getBoundingClientRect();
      return {
        inside: tr.left >= frame.left + 2 && tr.right <= frame.right - 2 && tr.top >= frame.top + 2 && tr.bottom <= frame.bottom - 2,
        h: btn.getBoundingClientRect().height,
        ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    check(rm.inside && rm.h === 68 && rm.ovf === 0, 'reduced-motion 320', rm);
    console.log('REDUCED-MOTION', JSON.stringify(rm));

    // Loading state must keep the height and hide the label + icon.
    await page.evaluate(() => document.querySelector('button.dg-login__submit').classList.add('dg-loading'));
    const ld = await page.evaluate(() => {
      const btn = document.querySelector('button.dg-login__submit');
      return {
        h: btn.getBoundingClientRect().height,
        txtOp: getComputedStyle(btn.querySelector('[data-dg-loading-text]')).opacity,
        icoOp: getComputedStyle(btn.querySelector('.material-symbols-outlined')).opacity,
      };
    });
    check(ld.h === 68 && ld.txtOp === '0' && ld.icoOp === '0', 'loading state', ld);
    console.log('LOADING', JSON.stringify(ld));
    await done();
  } finally {
    await browser.close();
  }
  console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILS`);
  process.exit(fails ? 1 : 0);
})();

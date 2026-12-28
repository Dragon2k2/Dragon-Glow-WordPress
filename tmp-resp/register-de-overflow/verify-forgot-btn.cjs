'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [1023, 1024, 1040, 1060, 1080, 1100, 1152, 1200, 1279, 1280, 1440];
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
        // Neutralise the 0.3s `transition: all` so each reading is the settled CSS target.
        await page.addStyleTag({ content: '.dg-login__submit { transition: none !important; }' });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => {
          const btn = document.querySelector('button.dg-login__submit');
          const txt = btn.querySelector('[data-dg-loading-text]');
          const ico = btn.querySelector('.material-symbols-outlined');
          const frame = btn.querySelector('.dg-login__submit-frame').getBoundingClientRect();
          const br = btn.getBoundingClientRect(), tr = txt.getBoundingClientRect(), ir = ico.getBoundingClientRect();
          const cs = getComputedStyle(btn);
          const rg = document.createRange(); rg.selectNodeContents(txt);
          return {
            text: txt.textContent.trim(),
            lines: new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size,
            insideFrame: tr.left >= frame.left + 2 && tr.right <= frame.right - 2 && tr.top >= frame.top + 2 && tr.bottom <= frame.bottom - 2,
            icoInside: ir.left >= frame.left + 1 && ir.right <= frame.right - 1,
            gap: +(tr.left - ir.right).toFixed(1),
            fs: cs.fontSize, ls: cs.letterSpacing,
            txtOver: txt.scrollWidth - txt.clientWidth,
            btnH: +br.height.toFixed(1),
            docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ver: (performance.getEntriesByType('resource').find(e => e.name.includes('login.css')) || {}).name || '',
          };
        });
        check(d.lines === 1, `${lang}@${w} lines`, d.lines);
        check(d.insideFrame, `${lang}@${w} text inside gold frame`);
        check(d.icoInside, `${lang}@${w} icon inside frame`);
        check(d.gap >= 4, `${lang}@${w} icon-text gap`, d.gap);
        check(d.txtOver === 0, `${lang}@${w} text clip`, d.txtOver);
        check(d.btnH === 48, `${lang}@${w} button height`, d.btnH);
        check(d.docOvf === 0, `${lang}@${w} docOverflow`, d.docOvf);
        if (lang === 'de' && w >= 1024 && w <= 1279) {
          check(d.fs === '14px' && d.ls === '2.24px', `de@${w} button fs/ls`, `${d.fs}/${d.ls}`);
        } else {
          check(d.fs === '16px' && d.ls === '3.2px', `${lang}@${w} untouched fs/ls`, `${d.fs}/${d.ls}`);
        }
        lastVer = d.ver;
        console.log(`${lang.toUpperCase()} ${w} "${d.text}" L${d.lines}/in${d.insideFrame ? 1 : 0}/g${d.gap} fs=${d.fs} ls=${d.ls} ovf=${d.docOvf}`);
      }
      check(lastVer.includes('ver=1.20.61'), `${lang} login.css version`, lastVer);
      await done();
    }
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/?auth=forgot-password', reducedMotion: 'reduce', waitFor: 'button.dg-login__submit' });
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.waitForTimeout(60);
    const rm = await page.evaluate(() => {
      const btn = document.querySelector('button.dg-login__submit');
      const txt = btn.querySelector('[data-dg-loading-text]');
      const frame = btn.querySelector('.dg-login__submit-frame').getBoundingClientRect();
      const tr = txt.getBoundingClientRect();
      const rg = document.createRange(); rg.selectNodeContents(txt);
      return {
        lines: new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size,
        inside: tr.left >= frame.left + 2 && tr.right <= frame.right - 2,
        fs: getComputedStyle(btn).fontSize,
        ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    check(rm.lines === 1 && rm.inside && rm.fs === '14px' && rm.ovf === 0, 'reduced-motion 1024', rm);
    console.log('REDUCED-MOTION', JSON.stringify(rm));
    await done();
  } finally {
    await browser.close();
  }
  console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILS`);
  process.exit(fails ? 1 : 0);
})();

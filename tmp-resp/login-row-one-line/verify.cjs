'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 340, 360, 390, 414, 480, 560, 639, 640, 768];
let fails = 0;
function check(ok, label, detail) {
  if (!ok) { fails++; console.log('FAIL', label, detail); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-account-field__row-label' });
      let lastVer = '';
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => {
          const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
          const inner = document.querySelector('.dg-login__filigree--inner').getBoundingClientRect();
          const rows = [...document.querySelectorAll('.dg-login__panel-col .dg-account-field__row-label')].map(row => {
            const l = row.querySelector('label');
            const s = row.querySelector('.dg-account-field__hint, .dg-account-form__link');
            const lr = l.getBoundingClientRect(), sr = s.getBoundingClientRect();
            return {
              label: l.textContent.trim(), side: s.textContent.trim(),
              dir: getComputedStyle(row).flexDirection,
              lOver: l.scrollWidth - l.clientWidth,
              sOver: s.scrollWidth - s.clientWidth,
              sameRow: Math.abs(lr.top - sr.top) < 3 || Math.abs(lr.bottom - sr.bottom) < 3,
              gap: +(sr.left - lr.right).toFixed(1),
              lLines: [...new Set([...(() => { const r = document.createRange(); r.selectNodeContents(l); return [...r.getClientRects()]; })()].map(r => Math.round(r.top)))].length,
              insideFrame: sr.right <= frame.right,
              insideInner: sr.right <= inner.right,
              frameDelta: +(frame.right - sr.right).toFixed(1),
              lFS: getComputedStyle(l).fontSize, sFS: getComputedStyle(s).fontSize,
            };
          });
          return {
            rows, innerRight: +inner.right.toFixed(1), frameRight: +frame.right.toFixed(1),
            docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ver: [...document.styleSheets].map(s => s.href).find(h => h && h.includes('login.css')),
          };
        });
        for (const r of d.rows) {
          check(r.dir === 'row', `${lang}@${w} "${r.label}" direction`, r.dir);
          check(r.sameRow, `${lang}@${w} "${r.label}" same row`);
          check(r.lLines === 1, `${lang}@${w} "${r.label}" label 1 line`, r.lLines);
          check(r.lOver === 0, `${lang}@${w} "${r.label}" label clip`, r.lOver);
          check(r.gap >= 3, `${lang}@${w} "${r.label}" gap`, r.gap);
          check(r.insideInner, `${lang}@${w} "${r.side}" inside inner filigree`, r.frameDelta);
        }
        check(d.docOverflow === 0, `${lang}@${w} docOverflow`, d.docOverflow);
        lastVer = d.ver;
        console.log(`${lang.toUpperCase()} ${w} ${d.rows.map(r => `"${r.label}"+${r.side}:${r.dir}/1L/g${r.gap}`).join(' | ')} fs=${d.rows[0].lFS}/${d.rows[0].sFS} ovf=${d.docOverflow}`);
      }
      check(lastVer && lastVer.includes('ver=1.20.61'), `${lang} login.css version`, lastVer);
      await done();
    }
  } finally {
    await browser.close();
  }
  console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILS`);
  process.exit(fails ? 1 : 0);
})();

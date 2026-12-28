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
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-login__step-sub' });
      let lastVer = '';
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => {
          const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
          const inner = document.querySelector('.dg-login__filigree--inner').getBoundingClientRect();
          const items = [...document.querySelectorAll('.dg-login__step')].map(s => {
            const l = s.querySelector('.dg-login__step-label');
            const sub = s.querySelector('.dg-login__step-sub');
            const range = document.createRange(); range.selectNodeContents(sub);
            return {
              label: l.textContent.trim(),
              sub: sub.textContent.trim(),
              lOver: l.scrollWidth - l.clientWidth,
              sOver: sub.scrollWidth - sub.clientWidth,
              lines: [...new Set([...range.getClientRects()].map(r => Math.round(r.top)))].length,
              h: +sub.getBoundingClientRect().height.toFixed(1),
              r: +sub.getBoundingClientRect().right.toFixed(1),
            };
          });
          return {
            items, innerRight: +inner.right.toFixed(1), frameRight: +frame.right.toFixed(1),
            docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ver: [...document.styleSheets].map(s => s.href).find(h => h && h.includes('login.css')),
          };
        });
        for (const it of d.items) {
          check(it.lOver === 0, `${lang}@${w} "${it.label}" label clip`, it.lOver);
          check(it.sOver === 0, `${lang}@${w} "${it.sub}" sub clip`, it.sOver);
          check(it.r <= d.innerRight, `${lang}@${w} "${it.sub}" inside inner`, `${it.r} > ${d.innerRight}`);
          if (lang === 'de' && w < 640) {
            check(it.lines === 2, `${lang}@${w} "${it.sub}" 2 lines`, `${it.lines}L`);
            check(it.h === 26.4, `${lang}@${w} "${it.sub}" height`, it.h);
          }
        }
        check(d.docOverflow === 0, `${lang}@${w} docOverflow`, d.docOverflow);
        lastVer = d.ver;
        console.log(`${lang.toUpperCase()} ${w} ${d.items.map(x => `${x.sub.split(' ').slice(-1)[0]}:${x.lines}L/ov${x.sOver}`).join(' ')} lOver=[${d.items.map(x => x.lOver).join(',')}] ovf=${d.docOverflow}`);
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

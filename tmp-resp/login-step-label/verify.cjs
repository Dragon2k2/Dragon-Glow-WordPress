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
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-login__step-label' });
      let lastVer = '';
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => {
          const labels = [...document.querySelectorAll('.dg-login__step-label')];
          const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
          const inner = document.querySelector('.dg-login__filigree--inner').getBoundingClientRect();
          const steps = document.querySelector('.dg-login__steps').getBoundingClientRect();
          return {
            labels: labels.map(e => ({
              t: e.textContent.trim(),
              over: e.scrollWidth - e.clientWidth,
              r: +e.getBoundingClientRect().right.toFixed(1),
              h: +e.getBoundingClientRect().height.toFixed(1),
              fs: getComputedStyle(e).fontSize,
              ls: getComputedStyle(e).letterSpacing,
            })),
            gapInner: +(inner.right - steps.right).toFixed(1),
            innerRight: +inner.right.toFixed(1),
            gapFrame: +(frame.right - steps.right).toFixed(1),
            docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ver: [...document.styleSheets].map(s => s.href).find(h => h && h.includes('login.css')),
          };
        });
        for (const l of d.labels) {
          check(l.over === 0, `${lang}@${w} "${l.t}" clip`, l.over);
          check(l.r <= d.innerRight, `${lang}@${w} "${l.t}" inside inner`, `${l.r} > ${d.innerRight}`);
          check(l.h <= 19, `${lang}@${w} "${l.t}" one line`, l.h);
        }
        check(d.gapInner >= 0, `${lang}@${w} steps inside inner`, d.gapInner);
        check(d.docOverflow === 0, `${lang}@${w} docOverflow`, d.docOverflow);
        if (lang === 'de' && w < 640) check(d.labels[2].fs === '9px', `${lang}@${w} DE label fs`, d.labels[2].fs);
        if (lang === 'en' && w < 640) check(d.labels[2].fs === '11px', `${lang}@${w} EN unchanged fs`, d.labels[2].fs);
        lastVer = d.ver;
        console.log(`${lang.toUpperCase()} ${w} over=[${d.labels.map(l => l.over).join(',')}] fs=${d.labels[2].fs} ls=${d.labels[2].ls} gapInner=${d.gapInner} ovf=${d.docOverflow}`);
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

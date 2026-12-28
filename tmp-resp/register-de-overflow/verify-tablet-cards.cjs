'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 390, 640, 700, 767, 768, 800, 900, 1023, 1024, 1100, 1280, 1440];
let fails = 0;
function check(ok, label, detail) { if (!ok) { fails++; console.log('FAIL', label, detail); } }

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/register/', waitFor: '.dg-account-auth__privileges' });
      let ver = '';
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(30);
        const d = await page.evaluate(() => {
          const panel = document.querySelector('.dg-account-auth__panel-grid');
          const pcs = getComputedStyle(panel), pa = panel.getBoundingClientRect();
          const innerLeft = pa.left + parseFloat(pcs.paddingLeft), innerRight = pa.right - parseFloat(pcs.paddingRight);
          const priv = document.querySelector('.dg-account-auth__privileges');
          const cards = [...document.querySelectorAll('.dg-account-auth__privilege-card')];
          return {
            dir: getComputedStyle(priv).flexDirection,
            privW: +priv.getBoundingClientRect().width.toFixed(1),
            privLeftGap: +(priv.getBoundingClientRect().left - innerLeft).toFixed(1),
            privRightGap: +(innerRight - priv.getBoundingClientRect().right).toFixed(1),
            cards: cards.map(c => {
              const r = c.getBoundingClientRect();
              return { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), ovf: c.scrollWidth > c.clientWidth + 1 };
            }),
            textOvf: [...document.querySelectorAll('.dg-account-auth__privilege-title, .dg-account-auth__privilege-text, .dg-account-auth__privilege-badge')].some(e => e.scrollWidth > e.clientWidth + 1),
            docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ver: (performance.getEntriesByType('resource').find(e => e.name.includes('register.css')) || {}).name || '',
          };
        });
        const sameW = d.cards.every(c => Math.abs(c.w - d.cards[0].w) <= 1);
        const sameH = d.cards.every(c => Math.abs(c.h - d.cards[0].h) <= 1);
        const sameX = d.cards.every(c => Math.abs(c.x - d.cards[0].x) <= 1);
        if (w >= 768 && w <= 1023) {
          check(sameW && sameH && sameX && !d.cards.some(c => c.ovf) && !d.textOvf, `${lang}@${w} tablet cards identical`, JSON.stringify(d));
          check(Math.abs(d.privLeftGap) <= 1.5 && Math.abs(d.privRightGap) <= 1.5, `${lang}@${w} tablet privileges within frame`, JSON.stringify(d));
          check(d.docOvf === 0, `${lang}@${w} tablet docOvf`, JSON.stringify(d));
          console.log(`${lang.toUpperCase()} ${w} IDENTICAL w=${d.cards[0].w} h=${d.cards[0].h} x=${d.cards[0].x} ovf=${d.docOvf}`);
        } else {
          check(!d.cards.some(c => c.ovf) && !d.textOvf, `${lang}@${w} cards intact`, JSON.stringify(d));
          console.log(`${lang.toUpperCase()} ${w} dir=${d.dir} widths=${d.cards.map(c => c.w).join(',')} heights=${d.cards.map(c => c.h).join(',')} ovf=${d.docOvf}`);
        }
        ver = d.ver;
      }
      check(ver.includes('ver=1.20.66'), `${lang} register.css version`, ver);
      await done();
    }
    const rm = await openPage(browser, { lang: 'de', path: '/register/', reducedMotion: 'reduce', waitFor: '.dg-account-auth__privileges' });
    await rm.page.setViewportSize({ width: 768, height: 900 });
    await rm.page.waitForTimeout(50);
    const r = await rm.page.evaluate(() => {
      const c = [...document.querySelectorAll('.dg-account-auth__privilege-card')].map(x => { const r = x.getBoundingClientRect(); return `${r.width.toFixed(1)}x${r.height.toFixed(1)}`; });
      return { cards: c, equal: new Set(c).size === 1 };
    });
    check(r.equal, 'reduced-motion 768', r);
    console.log('REDUCED-MOTION', JSON.stringify(r));
    await rm.done();
  } finally { await browser.close(); }
  console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILS`);
  process.exit(fails ? 1 : 0);
})();

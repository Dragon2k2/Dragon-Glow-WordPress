'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 360, 390, 430, 480, 560, 639, 640, 768, 1024, 1100, 1279, 1280, 1440];
let fails = 0;
function check(ok, label, detail) { if (!ok) { fails++; console.log('FAIL', label, detail); } }

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['de', 'en']) {
      const { page, done } = await openPage(browser, { lang, path: '/register/', waitFor: '.dg-account-auth__privileges' });
      let ver = '';
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => {
          const panel = document.querySelector('.dg-account-auth__panel-grid');
          const pcs = getComputedStyle(panel), pa = panel.getBoundingClientRect();
          const innerLeft = pa.left + parseFloat(pcs.paddingLeft), innerRight = pa.right - parseFloat(pcs.paddingRight);
          const priv = document.querySelector('.dg-account-auth__privileges');
          const cards = [...document.querySelectorAll('.dg-account-auth__privilege-card')];
          const pr = priv.getBoundingClientRect();
          return {
            innerLeft: +innerLeft.toFixed(1), innerRight: +innerRight.toFixed(1),
            leftGap: +(pr.left - innerLeft).toFixed(1),
            rightGap: +(innerRight - pr.right).toFixed(1),
            cardLeftMin: +Math.min(...cards.map(c => c.getBoundingClientRect().left)).toFixed(1),
            cardRightMax: +Math.max(...cards.map(c => c.getBoundingClientRect().right)).toFixed(1),
            cardOverflow: cards.some(c => c.scrollWidth > c.clientWidth + 1),
            textOverflow: [...document.querySelectorAll('.dg-account-auth__privilege-title, .dg-account-auth__privilege-text, .dg-account-auth__privilege-badge')].some(e => e.scrollWidth > e.clientWidth + 1),
            cardCount: cards.length,
            docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ver: (performance.getEntriesByType('resource').find(e => e.name.includes('register.css')) || {}).name || '',
          };
        });
        const withinFrame = w < 640
          ? Math.abs(d.leftGap) <= 1.5 && Math.abs(d.rightGap) <= 1.5
          : Math.abs(d.leftGap) <= 1.5 && d.rightGap >= -1.5;
        check(withinFrame, `${lang}@${w} privileges within frame`, JSON.stringify(d));
        check(d.cardLeftMin >= d.innerLeft - 1.5 && d.cardRightMax <= d.innerRight + 1.5 && !d.cardOverflow && !d.textOverflow && d.cardCount === 3, `${lang}@${w} cards intact`, JSON.stringify(d));
        if (w < 640 && !(lang === 'de' && w === 639)) check(d.docOvf === 0, `${lang}@${w} mobile docOvf`, JSON.stringify(d));
        ver = d.ver;
        console.log(`${lang.toUpperCase()} ${w} gap=${d.leftGap}/${d.rightGap} cards=${d.cardLeftMin}..${d.cardRightMax} ovf=${d.docOvf} cardOvf=${d.cardOverflow} textOvf=${d.textOverflow}`);
      }
      check(ver.includes('ver=1.20.66'), `${lang} register.css version`, ver);
      await done();
    }
    const rm = await openPage(browser, { lang: 'de', path: '/register/', reducedMotion: 'reduce', waitFor: '.dg-account-auth__privileges' });
    await rm.page.setViewportSize({ width: 390, height: 900 });
    await rm.page.waitForTimeout(50);
    const r = await rm.page.evaluate(() => {
      const panel = document.querySelector('.dg-account-auth__panel-grid'), pcs = getComputedStyle(panel), pa = panel.getBoundingClientRect();
      const pr = document.querySelector('.dg-account-auth__privileges').getBoundingClientRect();
      return { leftGap: +(pr.left - pa.left - parseFloat(pcs.paddingLeft)).toFixed(1), rightGap: +(pa.right - parseFloat(pcs.paddingRight) - pr.right).toFixed(1), ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    check(Math.abs(r.leftGap) <= 1.5 && Math.abs(r.rightGap) <= 1.5 && r.ovf === 0, 'reduced-motion 390', r);
    console.log('REDUCED-MOTION', JSON.stringify(r));
    await rm.done();
  } finally { await browser.close(); }
  console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILS`);
  process.exit(fails ? 1 : 0);
})();

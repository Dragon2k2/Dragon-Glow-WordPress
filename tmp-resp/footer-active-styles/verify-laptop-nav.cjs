'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [1024, 1050, 1100, 1152, 1200, 1279, 1280, 1440];
let fails = 0;
function check(ok, label, detail) { if (!ok) { fails++; console.log('FAIL', label, detail); } }

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['de', 'en']) {
      const { page, done } = await openPage(browser, { lang, path: '/', waitFor: '.dg-nav-brand-group' });
      let ver = '';
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(30);
        const d = await page.evaluate(() => {
          const box = s => { const r = document.querySelector(s).getBoundingClientRect(); return { l: +r.left.toFixed(1), r: +r.right.toFixed(1) }; };
          const br = box('.dg-nav-brand-group'), nav = box('.dg-nav-primary'), au = box('.dg-nav-auth-group');
          const items = [...document.querySelectorAll('.dg-nav-primary > ul > li > a')].map(a => a.getBoundingClientRect());
          const itemOvf = items.some((r, i) => i > 0 && r.left < items[i - 1].right);
          return {
            b2n: +(nav.l - br.r).toFixed(1),
            n2a: +(au.l - nav.r).toFixed(1),
            authRight: au.r,
            itemOverlap: itemOvf,
            headerH: +document.querySelector('.header-nav').getBoundingClientRect().height.toFixed(1),
            ver: (performance.getEntriesByType('resource').find(e => e.name.includes('header-nav.css')) || {}).name || '',
          };
        });
        if (w >= 1024 && w <= 1279 && lang === 'de') {
          check(d.b2n >= 24 && d.n2a >= 24 && !d.itemOverlap, `${lang}@${w} laptop gaps`, JSON.stringify(d));
        } else {
          check(d.b2n >= 24 && d.n2a >= 24 && !d.itemOverlap, `${lang}@${w} gaps`, JSON.stringify(d));
        }
        ver = d.ver;
        console.log(`${lang.toUpperCase()} ${w} b2n=${d.b2n} n2a=${d.n2a} headerH=${d.headerH} overlap=${d.itemOverlap}`);
      }
      check(ver.includes('ver=1.20.68'), `${lang} header-nav.css version`, ver);
      await done();
    }
    const rm = await openPage(browser, { lang: 'de', path: '/', reducedMotion: 'reduce', waitFor: '.dg-nav-brand-group' });
    await rm.page.setViewportSize({ width: 1024, height: 900 });
    await rm.page.waitForTimeout(50);
    const r = await rm.page.evaluate(() => {
      const box = s => document.querySelector(s).getBoundingClientRect();
      return { b2n: +(box('.dg-nav-primary').left - box('.dg-nav-brand-group').right).toFixed(1), n2a: +(box('.dg-nav-auth-group').left - box('.dg-nav-primary').right).toFixed(1) };
    });
    check(r.b2n >= 24 && r.n2a >= 24, 'reduced-motion 1024', r);
    console.log('REDUCED-MOTION', JSON.stringify(r));
    await rm.done();
  } finally { await browser.close(); }
  console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILS`);
  process.exit(fails ? 1 : 0);
})();

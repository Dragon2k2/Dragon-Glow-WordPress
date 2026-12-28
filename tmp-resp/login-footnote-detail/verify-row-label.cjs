'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const LAPTOP = [1024, 1060, 1100, 1152, 1200, 1240, 1279];
const ALL = [320, 390, 640, 768, 1024, 1060, 1100, 1152, 1200, 1240, 1279, 1280, 1440];
const fails = [];
const check = (cond, label) => { if (!cond) fails.push(label); };

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-account-field__row-label' });
      const rows = await sweepWidths(page, ALL, () => {
        const row = document.querySelector('.dg-account-field__row-label');
        const label = row.querySelector('label');
        const hint = row.querySelector('.dg-account-field__hint');
        const rr = row.getBoundingClientRect(), lr = label.getBoundingClientRect(), hr = hint.getBoundingClientRect();
        const r = document.createRange(); r.selectNodeContents(label);
        const labelRects = [...r.getClientRects()];
        return {
          ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          lines: new Set(labelRects.map(x => Math.round(x.top))).size,
          gap: Math.round((hr.left - lr.right) * 10) / 10,
          hintTopDelta: Math.round((hr.top - lr.top) * 10) / 10,
          labelFS: getComputedStyle(label).fontSize,
          labelLS: getComputedStyle(label).letterSpacing,
          hintFS: getComputedStyle(hint).fontSize,
          insideRow: hr.right <= rr.right + 0.5 && lr.left >= rr.left - 0.5,
          ver: (performance.getEntriesByType('resource').find(e => e.name.includes('login.css')) || {}).name || '',
        };
      });
      for (const r of rows) {
        console.log(lang.toUpperCase(), r.width, JSON.stringify(r));
        check(r.ovf === 0, `${lang}@${r.width} ovf=${r.ovf}`);
        check(r.lines === 1 || (r.width <= 639 && lang === 'de'), `${lang}@${r.width} label lines=${r.lines}`);
        check(r.insideRow || (r.width <= 390 && lang === 'en') || (r.width <= 639 && lang === 'de'), `${lang}@${r.width} item outside row`);
        if (LAPTOP.includes(r.width)) {
          check(r.gap >= 8, `${lang}@${r.width} gap=${r.gap}`);
          if (lang === 'de') {
            check(r.labelFS === '12.5px', `${lang}@${r.width} labelFS=${r.labelFS}`);
            check(r.labelLS === '0.5px', `${lang}@${r.width} labelLS=${r.labelLS}`);
          } else {
            check(r.labelFS === '14px' && r.hintFS === '15px', `${lang}@${r.width} EN untouched`);
          }
        }
        if (r.width >= 1280 && lang === 'de') {
          check(r.labelFS === '14px' && r.labelLS === '0.56px', `${lang}@${r.width} desktop untouched`);
        }
      }
      check(rows.every(r => r.ver.includes('ver=')), `${lang} login.css version`);
      await done();
    }
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', reducedMotion: 'reduce', waitFor: '.dg-account-field__row-label' });
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.waitForTimeout(60);
    const rm = await page.evaluate(() => {
      const row = document.querySelector('.dg-account-field__row-label');
      const label = row.querySelector('label'), hint = row.querySelector('.dg-account-field__hint');
      const r = document.createRange(); r.selectNodeContents(label);
      return {
        ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        lines: new Set([...r.getClientRects()].map(x => Math.round(x.top))).size,
        gap: Math.round((hint.getBoundingClientRect().left - label.getBoundingClientRect().right)*10)/10,
        labelFS: getComputedStyle(label).fontSize,
      };
    });
    console.log('REDUCED-MOTION', JSON.stringify(rm));
    check(rm.ovf === 0 && rm.lines === 1 && rm.gap >= 8 && rm.labelFS === '12.5px', 'reduced-motion');
    await done();
  } finally { await browser.close(); }
  console.log(fails.length ? 'FAIL: ' + fails.join(' | ') : 'ALL PASS');
  process.exitCode = fails.length ? 1 : 0;
})();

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
        const doc = document.documentElement;
        return {
          ovf: doc.scrollWidth - doc.clientWidth,
          pairs: [...document.querySelectorAll('.dg-account-field__row-label')].map(row => {
            const l = row.querySelector('label');
            const s = row.querySelector('.dg-account-field__hint, .dg-account-form__link');
            const rr = row.getBoundingClientRect(), lr = l.getBoundingClientRect(), sr = s.getBoundingClientRect();
            const r = document.createRange(); r.selectNodeContents(l);
            return {
              label: l.textContent.trim(), side: s.textContent.trim(),
              fsL: getComputedStyle(l).fontSize, fsS: getComputedStyle(s).fontSize,
              lines: new Set([...r.getClientRects()].map(x => Math.round(x.top))).size,
              gap: Math.round((sr.left - lr.right)*10)/10,
              inside: sr.right <= rr.right + 0.5,
            };
          }),
          ver: (performance.getEntriesByType('resource').find(e => e.name.includes('login.css')) || {}).name || '',
        };
      });
      for (const r of rows) {
        console.log(lang.toUpperCase(), r.width, JSON.stringify(r.pairs.map(p => ({ l: p.label, s: p.side, fsL: p.fsL, fsS: p.fsS, lines: p.lines, gap: p.gap, inside: p.inside }))));
        check(r.ovf === 0, `${lang}@${r.width} ovf=${r.ovf}`);
        check(r.pairs.every(p => p.lines === 1 || (r.width === 320 && lang === 'de')), `${lang}@${r.width} label wrap`);
        check(r.pairs.every(p => p.inside || r.width <= 390), `${lang}@${r.width} side outside row`);
        if (LAPTOP.includes(r.width)) {
          if (lang === 'de') {
            check(r.pairs.every(p => p.fsL === '12.5px' && p.fsS === '12.5px'), `${lang}@${r.width} font mismatch`);
            check(r.pairs.every(p => p.gap >= 8), `${lang}@${r.width} gap`);
          } else {
            check(r.pairs.every(p => p.fsL === '14px' && p.fsS === '15px'), `${lang}@${r.width} EN changed`);
          }
        }
        if (r.width >= 1280 && lang === 'de') {
          check(r.pairs.every(p => p.fsL === '14px' && p.fsS === '15px'), `${lang}@${r.width} desktop changed`);
        }
      }
      check(rows.every(r => r.ver.includes('ver=')), `${lang} login.css version`);
      await done();
    }
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', reducedMotion: 'reduce', waitFor: '.dg-account-field__row-label' });
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.waitForTimeout(60);
    const rm = await page.evaluate(() => ({
      ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      sizes: [...document.querySelectorAll('.dg-account-field__row-label')].map(row => [
        getComputedStyle(row.querySelector('label')).fontSize,
        getComputedStyle(row.querySelector('.dg-account-field__hint, .dg-account-form__link')).fontSize,
      ]),
    }));
    console.log('REDUCED-MOTION', JSON.stringify(rm));
    check(rm.ovf === 0 && rm.sizes.every(([a, b]) => a === '12.5px' && b === '12.5px'), 'reduced-motion');
    await done();
  } finally { await browser.close(); }
  console.log(fails.length ? 'FAIL: ' + fails.join(' | ') : 'ALL PASS');
  process.exitCode = fails.length ? 1 : 0;
})();

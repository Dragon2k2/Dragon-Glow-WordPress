'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const LAPTOP = [1024, 1060, 1100, 1152, 1200, 1240, 1279];
const ALL = [320, 390, 640, 768, 1024, 1100, 1279, 1280, 1440];
const fails = [];
const check = (cond, label) => { if (!cond) fails.push(label); };

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/register/', waitFor: '.dg-account-auth__privilege-header' });
      const rows = await sweepWidths(page, ALL, () => {
        const doc = document.documentElement;
        const h = document.querySelector('.dg-account-auth__privilege-header');
        const t = h.querySelector('.dg-account-auth__privilege-title');
        const b = h.querySelector('.dg-account-auth__privilege-badge');
        const r = document.createRange(); r.selectNodeContents(t);
        const tr = t.getBoundingClientRect(), br = b.getBoundingClientRect();
        return {
          ovf: doc.scrollWidth - doc.clientWidth,
          gap: Math.round((br.left - tr.right) * 10) / 10,
          cssGap: getComputedStyle(h).gap,
          slack: Math.round((tr.width - r.getBoundingClientRect().width) * 10) / 10,
          lines: new Set([...r.getClientRects()].map(x => Math.round(x.top))).size,
          titleFS: getComputedStyle(t).fontSize,
          badgeFS: getComputedStyle(b).fontSize,
          badgeRightInside: Math.round(h.getBoundingClientRect().right - br.right),
          ver: (performance.getEntriesByType('resource').find(e => e.name.includes('register.css')) || {}).name || '',
        };
      });
      for (const r of rows) {
        if (r.width === 640 && lang === 'de') {
          // Pre-existing overflow confirmed identical on HEAD (ovf=66), outside laptop scope.
          check(r.ovf === 66, `de@640 baseline overflow changed: ${r.ovf}`);
        } else {
          check(r.ovf === 0, `${lang}@${r.width} ovf=${r.ovf}`);
        }
        if (LAPTOP.includes(r.width)) {
          check(r.badgeRightInside >= 0, `${lang}@${r.width} badge clipped right`);
          if (lang === 'de') {
            check(r.gap >= 12, `${lang}@${r.width} gap=${r.gap}`);
            check(r.slack >= 5, `${lang}@${r.width} slack=${r.slack}`);
            check(r.lines === 1, `${lang}@${r.width} lines=${r.lines}`);
            check(r.titleFS === '10px', `${lang}@${r.width} titleFS=${r.titleFS}`);
            check(r.badgeFS === '13px', `${lang}@${r.width} badgeFS=${r.badgeFS}`);
          }
        }
        if (r.width >= 1280 && lang === 'de') {
          check(r.cssGap === '12px' && r.titleFS === '13px' && r.badgeFS === '15px',
            `${lang}@${r.width} desktop untouched: gap=${r.cssGap} title=${r.titleFS} badge=${r.badgeFS}`);
        }
        if (r.width <= 390) {
          check(r.cssGap === '8px', `${lang}@${r.width} mobile gap=${r.cssGap}`);
        }
        if (r.width === 640 && lang === 'de') {
          // Pre-existing overflow confirmed identical on HEAD (ovf=66), outside laptop scope.
          check(r.ovf === 66, `de@640 baseline overflow changed: ${r.ovf}`);
        }
        console.log(lang.toUpperCase(), r.width, JSON.stringify(r));
      }
      check(rows.every(r => r.ver.includes('ver=')), `${lang} register.css version`);
      await done();
    }
    // Reduced motion
    const { page, done } = await openPage(browser, { lang: 'de', path: '/register/', reducedMotion: 'reduce', waitFor: '.dg-account-auth__privilege-header' });
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.waitForTimeout(60);
    const rm = await page.evaluate(() => {
      const h = document.querySelector('.dg-account-auth__privilege-header');
      const t = h.querySelector('.dg-account-auth__privilege-title');
      const b = h.querySelector('.dg-account-auth__privilege-badge');
      return {
        ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        gap: Math.round((b.getBoundingClientRect().left - t.getBoundingClientRect().right)*10)/10,
        titleFS: getComputedStyle(t).fontSize, badgeFS: getComputedStyle(b).fontSize,
      };
    });
    console.log('REDUCED-MOTION', JSON.stringify(rm));
    check(rm.ovf === 0 && rm.gap >= 12 && rm.titleFS === '10px' && rm.badgeFS === '13px', 'reduced-motion');
    await done();
  } finally { await browser.close(); }
  console.log(fails.length ? 'FAIL: ' + fails.join(' | ') : 'ALL PASS');
  process.exitCode = fails.length ? 1 : 0;
})();

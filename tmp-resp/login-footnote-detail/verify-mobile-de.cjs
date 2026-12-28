'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const ALL = [320, 360, 390, 430, 480, 639, 640, 768, 1024, 1100, 1279, 1280, 1440];
const fails = [];
const check = (cond, label) => { if (!cond) fails.push(label); };

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-login__frame' });
      const rows = await sweepWidths(page, ALL, () => {
        const doc = document.documentElement;
        const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
        const out = [];
        document.querySelectorAll('.dg-login__frame *').forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.right - frame.right > 0.5 && getComputedStyle(el).visibility !== 'hidden') {
            out.push({ cls: typeof el.className === 'string' ? el.className : el.tagName, over: Math.round((r.right - frame.right)*10)/10, txt: (el.textContent||'').trim().replace(/\s+/g,' ').slice(0,35) });
          }
        });
        const labelRows = [...document.querySelectorAll('.dg-account-field__row-label')].map(r => {
          const l = r.querySelector('label'), s = r.querySelector('.dg-account-field__hint, .dg-account-form__link');
          const rg = document.createRange(); rg.selectNodeContents(l);
          return {
            label: l.textContent.trim(), side: s.textContent.trim(),
            labelFS: getComputedStyle(l).fontSize, sideFS: getComputedStyle(s).fontSize,
            labelLines: new Set([...rg.getClientRects()].map(x=>Math.round(x.top))).size,
            dir: getComputedStyle(r).flexDirection,
            insideFrame: s.getBoundingClientRect().right <= frame.right + 0.5,
          };
        });
        return {
          ovf: doc.scrollWidth - doc.clientWidth,
          out: out.slice(0, 8), labelRows,
          ver: (performance.getEntriesByType('resource').find(e => e.name.includes('login.css')) || {}).name || '',
        };
      });
      for (const r of rows) {
        console.log(lang.toUpperCase(), r.width, 'ovf=' + r.ovf, 'out=' + JSON.stringify(r.out), JSON.stringify(r.labelRows));
        check(r.ovf === 0, `${lang}@${r.width} ovf=${r.ovf}`);
        if (lang === 'de' && r.width <= 639) {
          check(r.out.length === 0, `${lang}@${r.width} frame overflow: ${JSON.stringify(r.out)}`);
          check(r.labelRows.every(x => x.dir === 'row' && x.insideFrame), `${lang}@${r.width} row-label`);
          check(r.labelRows.every(x => x.labelFS === '9.5px' && x.labelLines === 1), `${lang}@${r.width} labelFS`);
        }
        if (lang === 'de' && r.width >= 640) {
          check(r.out.length === 0, `${lang}@${r.width} frame overflow`);
          check(r.labelRows.every(x => x.dir === 'row'), `${lang}@${r.width} desktop/tablet row direction`);
        }
        if (lang === 'en') {
          check(r.out.length === 0, `${lang}@${r.width} frame overflow`);
          check(r.labelRows.every(x => x.dir === 'row'), `${lang}@${r.width} EN direction changed`);
        }
      }
      check(rows.every(r => r.ver.includes('ver=1.20.61')), `${lang} login.css version`);
      await done();
    }
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', reducedMotion: 'reduce', waitFor: '.dg-login__frame' });
    await page.setViewportSize({ width: 320, height: 900 });
    await page.waitForTimeout(60);
    const rm = await page.evaluate(() => {
      const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
      let out = 0;
      document.querySelectorAll('.dg-login__frame *').forEach(el => { if (el.getBoundingClientRect().right - frame.right > 0.5) out++; });
      return { ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth, out, dir: getComputedStyle(document.querySelector('.dg-account-field__row-label')).flexDirection };
    });
    console.log('REDUCED-MOTION', JSON.stringify(rm));
    check(rm.ovf === 0 && rm.out === 0 && rm.dir === 'row', 'reduced-motion');
    await done();
  } finally { await browser.close(); }
  console.log(fails.length ? 'FAIL: ' + fails.join(' | ') : 'ALL PASS');
  process.exitCode = fails.length ? 1 : 0;
})();

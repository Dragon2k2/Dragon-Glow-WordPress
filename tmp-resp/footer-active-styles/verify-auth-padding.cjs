/* Verify mobile auth button padding + language pill breathing room.
   One load per language, sweepWidths in place (CLAUDE.md §F.3). */
'use strict';
const { chromium } = require('playwright');
const { openPage, sweepWidths } = require('../lib/target.cjs');

const VERSION = '1.20.71';
const MOBILE = [320, 340, 359, 360, 375, 390, 414, 500, 639];
const ALL = [...MOBILE, 640, 768, 1024, 1280];
let pass = 0, fail = 0;
function check(ok, name, detail) {
  if (ok) pass++;
  else { fail++; console.log('FAIL', name, detail); }
}

(async () => {
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, width: 320, path: '/' });
      const rows = await sweepWidths(page, ALL, () => {
        const btn = (sel) => {
          const a = document.querySelector(sel);
          const r = a.getBoundingClientRect(), c = getComputedStyle(a);
          return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), pad: c.padding, fs: c.fontSize, radius: c.borderRadius };
        };
        const s = document.querySelector('details.dg-language > summary.dg-language-switch');
        const sr = s.getBoundingClientRect();
        const f = s.querySelector('img.dg-language-switch__flag').getBoundingClientRect();
        const l = s.querySelector('span.dg-language-switch__label').getBoundingClientRect();
        const cont = document.querySelector('.dg-nav-container'), cs = getComputedStyle(cont);
        const au = document.querySelector('.dg-nav-auth-group').getBoundingClientRect();
        const br = document.querySelector('.dg-nav-brand-group').getBoundingClientRect();
        return {
          login: btn('.dg-nav-auth-btn--login'), signup: btn('.dg-nav-auth-btn--signup'),
          flagL: +(f.left - sr.left).toFixed(2), labR: +(sr.right - l.right).toFixed(2),
          groupR: +au.right.toFixed(1), innerR: +(cont.getBoundingClientRect().right - parseFloat(cs.paddingRight)).toFixed(1),
          gap: +(au.x - br.right).toFixed(1),
          logoW: +document.querySelector('.dg-nav-brand__mark').getBoundingClientRect().width.toFixed(1),
          headH: +cont.getBoundingClientRect().height.toFixed(1),
          ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ver: ([...document.styleSheets].map((x) => x.href).filter(Boolean).find((h) => /header-nav\.css/.test(h)) || ''),
        };
      });
      for (const d of rows) {
        const w = d.width;
        check(d.ver.includes(`ver=${VERSION}`), `${lang}@${w} version`, d.ver);
        check(d.flagL >= 4.5 && d.labR >= 4.5 && Math.abs(d.flagL - d.labR) <= 1,
          `${lang}@${w} pill breathing room`, JSON.stringify(d));
        const expectedRadius = w < 640 ? '10px' : '999px';
        check(d.login.radius === expectedRadius && d.signup.radius === expectedRadius,
          `${lang}@${w} button radius`, JSON.stringify(d));
        if (w < 640) {
          const padX = lang === 'en' ? (w < 360 ? '7px' : '8px') : '3px';
          const fs = lang === 'en' ? '9.5px' : '7px';
          check(d.login.pad === `6px ${padX}` && d.signup.pad === `6px ${padX}` && d.login.fs === fs && d.signup.fs === fs,
            `${lang}@${w} auth pad/font`, JSON.stringify(d));
          check(d.login.h === 39 && d.signup.h === 39 && d.logoW === 44 && d.headH <= 78 && d.gap >= 5,
            `${lang}@${w} mobile header geometry`, JSON.stringify(d));
          check(d.groupR <= d.innerR + 0.6 && d.ovf === 0,
            `${lang}@${w} right gutter + no overflow`, JSON.stringify(d));
        } else if (w >= 1024) {
          check(d.login.pad === '8px 16px' && d.login.fs === '14px',
            `${lang}@${w} desktop auth unchanged`, JSON.stringify(d));
        }
        console.log(`${lang.toUpperCase()} ${w} login=${d.login.w}/${d.login.pad}/${d.login.fs} signup=${d.signup.w} flagL=${d.flagL} labR=${d.labR} groupR=${d.groupR}/${d.innerR} ovf=${d.ovf}`);
      }
      await done();
    }

    const { page, done } = await openPage(browser, { lang: 'de', width: 390, reducedMotion: 'reduce', path: '/' });
    const rm = await page.evaluate(() => {
      const a = document.querySelector('.dg-nav-auth-btn--login');
      return { pad: getComputedStyle(a).padding, fs: getComputedStyle(a).fontSize, ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    check(rm.pad === '6px 3px' && rm.fs === '7px' && rm.ovf === 0, 'DE 390 reduced-motion auth', JSON.stringify(rm));
    await done();
  } finally {
    if (browser) await browser.close();
  }
  console.log(`\n${pass} PASS, ${fail} FAIL`);
  if (fail) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });

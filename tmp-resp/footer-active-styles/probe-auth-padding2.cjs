/* Candidate sweep with brand-name trim at 320px to fund auth padding. */
'use strict';
const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const CANDIDATES = [
  { name: 'base', lang: 'en', pad: '6px 5px', fs: '9.5px', nameFs: '12px', pillW: 49 },
  { name: 'E-pad8-fs9.5-name12', lang: 'en', pad: '6px 8px', fs: '9.5px', nameFs: '12px', pillW: 49 },
  { name: 'F-pad8-fs9.5-name11', lang: 'en', pad: '6px 8px', fs: '9.5px', nameFs: '11px', pillW: 49 },
  { name: 'G-pad8-fs9.5-name10', lang: 'en', pad: '6px 8px', fs: '9.5px', nameFs: '10px', pillW: 49 },
  { name: 'H-pad8-fs9.5-name11-pill44', lang: 'en', pad: '6px 8px', fs: '9.5px', nameFs: '11px', pillW: 44 },
  { name: 'DE-base', lang: 'de', pad: '6px 1px', fs: '7.5px', nameFs: '12px', pillW: 49 },
  { name: 'DE-E-6px-7.5px-name12', lang: 'de', pad: '6px 6px', fs: '7.5px', nameFs: '12px', pillW: 49 },
  { name: 'DE-F-6px-7.5px-name11', lang: 'de', pad: '6px 6px', fs: '7.5px', nameFs: '11px', pillW: 49 },
  { name: 'DE-G-6px-7.5px-name10', lang: 'de', pad: '6px 6px', fs: '7.5px', nameFs: '10px', pillW: 49 },
  { name: 'DE-H-6px-7.5px-name11-pill44', lang: 'de', pad: '6px 6px', fs: '7.5px', nameFs: '11px', pillW: 44 },
  { name: 'DE-I-8px-7.5px-name10', lang: 'de', pad: '6px 8px', fs: '7.5px', nameFs: '10px', pillW: 44 },
];

(async () => {
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, width: 320, path: '/' });
      for (const c of CANDIDATES.filter((x) => x.lang === lang)) {
        const r = await page.evaluate((c) => {
          const group = document.querySelector('.dg-nav-auth-group');
          const pill = document.querySelector('.dg-language-switch');
          pill.style.width = c.pillW + 'px';
          document.querySelector('.dg-nav-brand-name').style.fontSize = c.nameFs;
          for (const b of group.querySelectorAll('.dg-nav-auth-btn')) {
            b.style.padding = c.pad;
            b.style.fontSize = c.fs;
          }
          const cont = document.querySelector('.dg-nav-container');
          const cs = getComputedStyle(cont);
          const au = group.getBoundingClientRect();
          const br = document.querySelector('.dg-nav-brand-group').getBoundingClientRect();
          const nameR = document.querySelector('.dg-nav-brand-name').getBoundingClientRect();
          const lo = document.querySelector('.dg-nav-brand__mark').getBoundingClientRect();
          return {
            nameW: +(nameR.width).toFixed(1), logoW: +(lo.width).toFixed(1),
            brandW: +br.width.toFixed(1), groupW: +au.width.toFixed(1), groupR: +au.right.toFixed(1),
            innerR: +(cont.getBoundingClientRect().right - parseFloat(cs.paddingRight)).toFixed(1),
            gap: +(au.x - br.right).toFixed(1),
            loginW: +group.querySelector('.dg-nav-auth-btn--login').getBoundingClientRect().width.toFixed(1),
            signupW: +group.querySelector('.dg-nav-auth-btn--signup').getBoundingClientRect().width.toFixed(1),
            ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        }, c);
        console.log(c.name.padEnd(32), JSON.stringify(r));
      }
      await done();
    }
  } finally {
    if (browser) await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });

/* Candidate sweep: folded auth padding/scale + brand name for 320–639px. */
'use strict';
const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const CANDIDATES = [
  { tag: 'EN', pad: '6px 8px', fs: '9.5px', nameFs: '11px', pillW: 49 },
  { tag: 'EN', pad: '6px 8px', fs: '9.5px', nameFs: '11.25px', pillW: 47 },
  { tag: 'EN', pad: '6px 8px', fs: '10px', nameFs: '11px', pillW: 47 },
  { tag: 'EN', pad: '6px 9px', fs: '9.5px', nameFs: '10.5px', pillW: 47 },
  { tag: 'DE', pad: '6px 6px', fs: '7.5px', nameFs: '10px', pillW: 49 },
  { tag: 'DE', pad: '6px 6px', fs: '8px', nameFs: '10px', pillW: 47 },
  { tag: 'DE', pad: '6px 7px', fs: '7.5px', nameFs: '9.5px', pillW: 47 },
  { tag: 'DE', pad: '6px 6px', fs: '8px', nameFs: '9.5px', pillW: 47 },
  { tag: 'DE', pad: '6px 8px', fs: '7.5px', nameFs: '9px', pillW: 45 },
];

(async () => {
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, width: 320, path: '/' });
      for (const c of CANDIDATES.filter((x) => x.tag === lang.toUpperCase())) {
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
          return {
            groupR: +au.right.toFixed(1), innerR: +(cont.getBoundingClientRect().right - parseFloat(cs.paddingRight)).toFixed(1),
            gap: +(au.x - br.right).toFixed(1),
            loginW: +group.querySelector('.dg-nav-auth-btn--login').getBoundingClientRect().width.toFixed(1),
            signupW: +group.querySelector('.dg-nav-auth-btn--signup').getBoundingClientRect().width.toFixed(1),
            ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        }, c);
        console.log(lang.toUpperCase(), `pad=${c.pad} fs=${c.fs} name=${c.nameFs} pill=${c.pillW}`, JSON.stringify(r));
      }
      await done();
    }
  } finally {
    if (browser) await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });

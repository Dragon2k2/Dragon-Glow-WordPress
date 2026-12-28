/* Candidate sweep for mobile auth button padding/font-size at 320px. */
'use strict';
const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const CANDIDATES = [
  { name: 'current-en', lang: 'en', pad: '6px 5px', fs: '9.5px', pill: 49 },
  { name: 'A-8px-10px', lang: 'en', pad: '6px 8px', fs: '10px', pill: 49 },
  { name: 'B-9px-10px', lang: 'en', pad: '6px 9px', fs: '10px', pill: 49 },
  { name: 'C-10px-10px', lang: 'en', pad: '6px 10px', fs: '10px', pill: 49 },
  { name: 'D-8px-10.5px', lang: 'en', pad: '6px 8px', fs: '10.5px', pill: 49 },
  { name: 'current-de', lang: 'de', pad: '6px 1px', fs: '7.5px', pill: 49 },
  { name: 'DE-A-6px-8.5px', lang: 'de', pad: '6px 6px', fs: '8.5px', pill: 49 },
  { name: 'DE-B-8px-8.5px', lang: 'de', pad: '6px 8px', fs: '8.5px', pill: 49 },
  { name: 'DE-C-8px-9px', lang: 'de', pad: '6px 8px', fs: '9px', pill: 49 },
  { name: 'DE-D-10px-9px', lang: 'de', pad: '6px 10px', fs: '9px', pill: 49 },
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
          pill.style.width = c.pill + 'px';
          for (const b of group.querySelectorAll('.dg-nav-auth-btn')) {
            b.style.padding = c.pad;
            b.style.fontSize = c.fs;
          }
          const cont = document.querySelector('.dg-nav-container');
          const cs = getComputedStyle(cont);
          const au = group.getBoundingClientRect();
          const br = document.querySelector('.dg-nav-brand-group').getBoundingClientRect();
          return {
            groupW: +au.width.toFixed(1), groupR: +au.right.toFixed(1),
            innerR: +(cont.getBoundingClientRect().right - parseFloat(cs.paddingRight)).toFixed(1),
            gap: +(au.x - br.right).toFixed(1),
            loginW: +group.querySelector('.dg-nav-auth-btn--login').getBoundingClientRect().width.toFixed(1),
            signupW: +group.querySelector('.dg-nav-auth-btn--signup').getBoundingClientRect().width.toFixed(1),
            ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        }, c);
        console.log(c.name.padEnd(18), JSON.stringify(r));
      }
      await done();
    }
  } finally {
    if (browser) await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });

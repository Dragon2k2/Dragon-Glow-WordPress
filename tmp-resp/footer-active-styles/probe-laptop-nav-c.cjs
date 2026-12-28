'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
const css = `@media (min-width: 1024px) and (max-width: 1279px) {
  html[lang^="de"] .header-nav:not(.header-nav--logged-in) .dg-nav-container { column-gap: 24px; }
  html[lang^="de"] .header-nav:not(.header-nav--logged-in) .dg-nav-primary > ul { gap: 10px; }
  html[lang^="de"] .header-nav:not(.header-nav--logged-in) .dg-nav-primary a span { font-size: 13px; }
  html[lang^="de"] .header-nav:not(.header-nav--logged-in) .dg-nav-auth-group { gap: 6px; }
  html[lang^="de"] .header-nav:not(.header-nav--logged-in) .dg-nav-brand-group { gap: 6px; }
  html[lang^="de"] .header-nav:not(.header-nav--logged-in) .dg-nav-brand-name { font-size: 1.25rem; }
}`;
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['de', 'en']) {
      const { page, done } = await openPage(b, { lang, path: '/', waitFor: '.dg-nav-brand-group' });
      const tag = await page.addStyleTag({ content: css });
      for (const w of [1024, 1050, 1100, 1152, 1200, 1279]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(25);
        console.log(lang.toUpperCase(), w, await page.evaluate(() => {
          const box = s => { const r = document.querySelector(s).getBoundingClientRect(); return { l: +r.left.toFixed(1), r: +r.right.toFixed(1) }; };
          const br = box('.dg-nav-brand-group'), nav = box('.dg-nav-primary'), au = box('.dg-nav-auth-group');
          return { b2n: +(nav.l - br.r).toFixed(1), n2a: +(au.l - nav.r).toFixed(1), authR: au.r };
        }));
      }
      await tag.evaluate(el => el.remove());
      await done();
    }
  } finally { await b.close(); }
})();

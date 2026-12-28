'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');

const variants = [
  { name: 'A gap24/menu10/auth6', css: `.dg-nav-primary > ul { gap: 10px; } .dg-nav-auth-group { gap: 6px; }` },
  { name: 'B +brand-sm/name', css: `.dg-nav-primary > ul { gap: 10px; } .dg-nav-auth-group { gap: 6px; } .dg-nav-brand-group { gap: 6px; } .dg-nav-brand-name { font-size: 1.25rem; }` },
  { name: 'C +menu-size', css: `.dg-nav-primary > ul { gap: 10px; } .dg-nav-auth-group { gap: 6px; } .dg-nav-brand-group { gap: 6px; } .dg-nav-brand-name { font-size: 1.25rem; } .dg-nav-primary a span { font-size: 13px; }` },
  { name: 'D +btn-pad', css: `.dg-nav-primary > ul { gap: 10px; } .dg-nav-auth-group { gap: 6px; } .dg-nav-brand-group { gap: 6px; } .dg-nav-brand-name { font-size: 1.25rem; } .dg-nav-primary a span { font-size: 13px; } .dg-nav-auth-btn { padding: 8px 12px; font-size: 12px; }` },
  { name: 'E +lang-width', css: `.dg-nav-primary > ul { gap: 10px; } .dg-nav-auth-group { gap: 6px; } .dg-nav-brand-group { gap: 6px; } .dg-nav-brand-name { font-size: 1.25rem; } .dg-nav-primary a span { font-size: 13px; } .dg-nav-auth-btn { padding: 8px 12px; font-size: 12px; } .dg-language-switch { width: 72px; } .dg-language-switch__name { display: none; }` },
];

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(b, { lang: 'de', path: '/', waitFor: '.dg-nav-brand-group' });
    await page.setViewportSize({ width: 1024, height: 900 });
    for (const v of variants) {
      const tag = await page.addStyleTag({ content: `@media (min-width: 1024px) and (max-width: 1279px) { html[lang^="de"] .header-nav:not(.header-nav--logged-in) .dg-nav-container { column-gap: 24px; } html[lang^="de"] .header-nav:not(.header-nav--logged-in) { ${v.css} } }` });
      await page.waitForTimeout(25);
      console.log(v.name, await page.evaluate(() => {
        const box = s => { const r = document.querySelector(s).getBoundingClientRect(); return { l: +r.left.toFixed(1), r: +r.right.toFixed(1), w: +r.width.toFixed(1) }; };
        const br = box('.dg-nav-brand-group'), nav = box('.dg-nav-primary'), au = box('.dg-nav-auth-group');
        return { b2n: +(nav.l - br.r).toFixed(1), n2a: +(au.l - nav.r).toFixed(1), sum: +(br.w + nav.w + au.w + 48).toFixed(1), ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      }));
      await tag.evaluate(el => el.remove());
    }
    await done();
  } finally { await b.close(); }
})();

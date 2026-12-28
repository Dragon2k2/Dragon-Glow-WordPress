'use strict';
const { chromium } = require('playwright');
const { openPage, sweepWidths } = require('../lib/target.cjs');

const CSS = `
:root{
  --nav-logo-size-mobile: 2.75rem;
  --nav-brand-name-font-size-mobile: 15px;
  --nav-logo-brand-gap-mobile: 0.5rem;
  --nav-compact-brand-name-size: 0.9375rem;
  --nav-compact-brand-name-size-narrow: 0.75rem;
  --nav-compact-auth-gap: 0.25rem;
  --nav-compact-btn-padding: 0.5rem 0.3125rem;
  --nav-compact-btn-size: 0.59375rem;
  --nav-compact-language-width: 2.75rem;
  --nav-compact-btn-padding-narrow: 0.375rem 0.3125rem;
  --nav-compact-btn-size-narrow: 0.59375rem;
  --nav-de-mobile-auth-gap: 0.25rem;
  --nav-de-mobile-btn-padding: 0.375rem 0.125rem;
  --nav-de-mobile-btn-size: 0.53125rem;
  --nav-de-mobile-brand-name-size-micro: 0.75rem;
  --nav-de-mobile-btn-padding-micro: 0.375rem 0.0625rem;
  --nav-de-mobile-language-width-micro: 2.5rem;
  --nav-de-mobile-column-gap-narrow: 0.375rem;
}
@media (max-width:639.98px){
  html:lang(de) .header-nav:not(.header-nav--logged-in) .dg-nav-container{flex-wrap:nowrap}
  html:lang(de) .header-nav:not(.header-nav--logged-in) .dg-nav-auth-group{gap:var(--nav-de-mobile-auth-gap)}
  html:lang(de) .header-nav:not(.header-nav--logged-in) .dg-nav-auth-btn{padding:var(--nav-de-mobile-btn-padding);font-size:var(--nav-de-mobile-btn-size)}
}
@media (max-width:359.98px){
  html:lang(de) .header-nav:not(.header-nav--logged-in) .dg-nav-brand-name{font-size:var(--nav-de-mobile-brand-name-size-micro)}
  html:lang(de) .header-nav:not(.header-nav--logged-in) .dg-nav-auth-btn{padding:var(--nav-de-mobile-btn-padding-micro)}
  html:lang(de) .header-nav:not(.header-nav--logged-in) .dg-language-switch{width:var(--nav-de-mobile-language-width-micro)}
  html:lang(de) .header-nav:not(.header-nav--logged-in) .dg-nav-container{column-gap:var(--nav-de-mobile-column-gap-narrow)}
}
`;

(async () => {
  let b;
  try {
    b = await chromium.launch({ channel: 'chrome', headless: true });
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(b, { lang, width: 320, path: '/' });
      await page.addStyleTag({ content: CSS });
      const rows = await sweepWidths(page, [320, 340, 359, 360, 375, 390, 414, 500, 639], () => {
        const g = (s) => document.querySelector(s);
        const bx = (s) => { const r = g(s).getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), r: +r.right.toFixed(1), w: +r.width.toFixed(1) }; };
        const c = g('.dg-nav-container'), cr = c.getBoundingClientRect(), pr = parseFloat(getComputedStyle(c).paddingRight) || 0;
        const br = bx('.dg-nav-brand-group'), au = bx('.dg-nav-auth-group'), lo = bx('.dg-nav-brand__mark'), nm = bx('.dg-nav-brand-name');
        return { logo: lo.w, name: nm.w, brand: br.w, auth: au.w, gap: +(au.x - br.r).toFixed(1), auR: au.r, innerR: +(cr.right - pr).toFixed(1), row: Math.abs(au.y - br.y) > 10 ? 2 : 1, ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      console.log('===', lang.toUpperCase());
      for (const r of rows) console.log(JSON.stringify(r));
      await done();
    }
  } finally { if (b) await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });

'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const CANDIDATES = [
  { name: 'trust 10/0.06em/10px/4px/12px + priv 11/0.04em/gap8', trust: [10, '0.06em', '0.625rem', '0.25rem', 12], priv: [11, '0.04em', 8] },
  { name: 'trust 10/0.05em/10px/4px/12px + priv 11.5/0.04em/gap8', trust: [10, '0.05em', '0.625rem', '0.25rem', 12], priv: [11.5, '0.04em', 8] },
  { name: 'trust 10.5/0.06em/10px/4px/12px + priv 11/0.04em/gap8', trust: [10.5, '0.06em', '0.625rem', '0.25rem', 12], priv: [11, '0.04em', 8] },
  { name: 'trust 11/0.06em/10px/4px/12px + priv 11/0.04em/gap8', trust: [11, '0.06em', '0.625rem', '0.25rem', 12], priv: [11, '0.04em', 8] },
  { name: 'trust 11/0.08em/12px/4px/12px + priv 11/0.04em/gap8', trust: [11, '0.08em', '0.75rem', '0.25rem', 12], priv: [11, '0.04em', 8] },
  { name: 'trust 11.5/0.08em/12px/4px/13px + priv 11/0.04em/gap8', trust: [11.5, '0.08em', '0.75rem', '0.25rem', 13], priv: [11, '0.04em', 8] },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/register/', waitFor: '.dg-account-auth__showcase-header' });
    for (const c of CANDIDATES) {
      await page.addStyleTag({ content: `
@media (min-width: 1024px) and (max-width: 1279px) {
  html:lang(de) .dg-account-auth--register .dg-account-auth__trust-badges { gap:${c.trust[2]}; font-size:${c.trust[0]}px; letter-spacing:${c.trust[1]}; }
  html:lang(de) .dg-account-auth--register .dg-account-auth__trust-badge { gap:${c.trust[3]}; }
  html:lang(de) .dg-account-auth--register .dg-account-auth__trust-badge .material-symbols-outlined { font-size:${c.trust[4]}px; }
  html:lang(de) .dg-account-auth__privilege-header { gap:${c.priv[2]}px; }
  html:lang(de) .dg-account-auth__privilege-title { font-size:${c.priv[0]}px; letter-spacing:${c.priv[1]}; }
}` });
      await page.setViewportSize({ width: 1024, height: 900 });
      await page.waitForTimeout(60);
      const d = await page.evaluate(() => {
        const doc = document.documentElement;
        const q = s => document.querySelector(s);
        const tb = q('.dg-account-auth--register .dg-account-auth__trust-badges');
        const pt = q('.dg-account-auth__privilege-title');
        const bb = q('.dg-account-auth--register .dg-account-auth__trust-badge:last-of-type');
        return {
          ovf: doc.scrollWidth - doc.clientWidth,
          panelW: Math.round(q('.dg-account-auth__panel').getBoundingClientRect().width),
          trustSW: tb.scrollWidth, trustCW: tb.clientWidth,
          trustRight: Math.round(tb.getBoundingClientRect().right),
          badgeRight: Math.round(bb ? bb.getBoundingClientRect().right : 0),
          privLines: (() => { const r = document.createRange(); r.selectNodeContents(pt); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; })(),
          privSW: pt.scrollWidth, privCW: pt.clientWidth,
        };
      });
      console.log(c.name, JSON.stringify(d));
    }
    await done();
  } finally {
    await browser.close();
  }
})();

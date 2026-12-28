/* Diagnose why padding-inline on .dg-language-switch is not taking effect. */
'use strict';
const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

(async () => {
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const { page, done } = await openPage(browser, { lang: 'de', width: 390, path: '/' });
    const out = await page.evaluate(() => {
      const s = document.querySelector('details.dg-language > summary.dg-language-switch');
      const cs = getComputedStyle(s);
      const matched = [];
      for (const sheet of document.styleSheets) {
        let rules;
        try { rules = sheet.cssRules; } catch (e) { continue; }
        const walk = (list, media) => {
          for (const r of list) {
            if (r.cssRules) { walk(r.cssRules, media ? media + ' && ' + r.conditionText : r.conditionText); continue; }
            if (r.selectorText && r.style && r.selectorText.includes('dg-language-switch')) {
              try {
                if (s.matches(r.selectorText)) matched.push({ sel: r.selectorText, media: media || '(none)', css: r.style.cssText, href: sheet.href });
              } catch (e) {}
            }
          }
        };
        walk(rules, '');
      }
      return { padL: cs.paddingLeft, padR: cs.paddingRight, box: cs.boxSizing, w: cs.width, applied: matched };
    });
    console.log(JSON.stringify(out, null, 2));
    await done();
  } finally {
    if (browser) await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });

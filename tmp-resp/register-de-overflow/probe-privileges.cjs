'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['de', 'en']) {
      const { page, done } = await openPage(browser, { lang, path: '/register/', waitFor: '.dg-account-auth__privileges' });
      for (const w of [320, 360, 390, 430, 480, 560, 639, 640, 768, 1024, 1280, 1440]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => {
          const box = (sel) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return { left: +r.left.toFixed(1), right: +r.right.toFixed(1), top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1), w: +r.width.toFixed(1), padL: cs.paddingLeft, padR: cs.paddingRight, marL: cs.marginLeft };
          };
          const panel = document.querySelector('.dg-account-auth__panel-grid');
          const pcs = getComputedStyle(panel);
          const priv = document.querySelector('.dg-account-auth__privileges');
          const firstCard = document.querySelector('.dg-account-auth__privilege-card');
          const cards = [...document.querySelectorAll('.dg-account-auth__privilege-card')];
          const pr = priv.getBoundingClientRect(), pa = panel.getBoundingClientRect();
          const leftGap = +(pr.left - pa.left - parseFloat(pcs.paddingLeft)).toFixed(1);
          const rightGap = +(pa.right - parseFloat(pcs.paddingRight) - pr.right).toFixed(1);
          return {
            panel: box('.dg-account-auth__panel-grid'),
            parent: box('.dg-account-auth__privileges')?.left,
            parentTag: priv.parentElement.className,
            priv: box('.dg-account-auth__privileges'),
            card: box('.dg-account-auth__privilege-card'),
            leftGap, rightGap,
            panelPad: `${pcs.paddingLeft} / ${pcs.paddingRight}`,
            cardOverflow: cards.some(c => c.scrollWidth > c.clientWidth + 1),
            docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
        console.log(lang.toUpperCase(), w, JSON.stringify(d));
      }
      await done();
    }
  } finally {
    await browser.close();
  }
})();

'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 360, 390, 414, 480, 560, 639, 640];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-login__member-badge' });
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(60);
        const d = await page.evaluate(() => {
          const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: +b.left.toFixed(1), r: +b.right.toFixed(1), t: +b.top.toFixed(1), b: +b.bottom.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
          const cs = s => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e); return { pad: c.padding, gap: c.gap, fs: c.fontSize, ls: c.letterSpacing, white: c.whiteSpace }; };
          const frame = r('.dg-login__frame');
          const outer = r('.dg-login__filigree--outer');
          const inner = r('.dg-login__filigree--inner');
          const show = r('.dg-login__showcase');
          const top = r('.dg-login__showcase-top');
          const eb = r('.dg-login__eyebrow');
          const badge = r('.dg-login__member-badge');
          const dot = r('.dg-login__pulse-dot');
          return {
            frame, outer, inner, show, top, eb, badge, dot,
            badgeCS: cs('.dg-login__member-badge'),
            gapEbBadge: eb && badge ? +(badge.l - eb.r).toFixed(1) : null,
            gapBadgeToShowRight: badge && show ? +(show.r - badge.r).toFixed(1) : null,
            gapBadgeToOuterRight: badge && outer ? +(outer.r - badge.r).toFixed(1) : null,
            gapBadgeToInnerRight: badge && inner ? +(inner.r - badge.r).toFixed(1) : null,
            gapBadgeToFrameRight: badge && frame ? +(frame.r - badge.r).toFixed(1) : null,
            gapBadgeToShowLeft: badge && show ? +(badge.l - show.l).toFixed(1) : null,
            badgeText: document.querySelector('.dg-login__member-badge')?.textContent.trim(),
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

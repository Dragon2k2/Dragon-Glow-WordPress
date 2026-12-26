'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [1023, 1024, 1060, 1100, 1152, 1200, 1240, 1279, 1280, 1440];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/register/', waitFor: '.dg-account-auth__showcase-header' });
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(60);
        const d = await page.evaluate(() => {
          const q = s => document.querySelector(s);
          const rect = s => { const e = q(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left*10)/10, Math.round(r.top*10)/10, Math.round(r.width*10)/10, Math.round(r.height*10)/10]; };
          const meta = q('.dg-account-auth__showcase-meta');
          const eb = q('.dg-account-auth__showcase-meta .dg-account-auth__eyebrow');
          const badge = q('.dg-account-auth__member-badge');
          const title = q('.dg-account-auth__showcase-title');
          const rule = q('.dg-account-auth__title-rule');
          const lineCount = e => {
            const range = document.createRange();
            range.selectNodeContents(e);
            return new Set([...range.getClientRects()].map(x => Math.round(x.top))).size;
          };
          const cs = e => { const s = getComputedStyle(e); return { fs: s.fontSize, ls: s.letterSpacing, pad: s.padding, gap: s.gap, wrap: s.flexWrap, top: s.top }; };
          return {
            col: rect('.dg-account-auth__showcase-col'),
            header: rect('.dg-account-auth__showcase-header'),
            meta: rect('.dg-account-auth__showcase-meta'),
            eyebrow: rect('.dg-account-auth__showcase-meta .dg-account-auth__eyebrow'),
            badge: rect('.dg-account-auth__member-badge'),
            title: rect('.dg-account-auth__showcase-title'),
            rule: rect('.dg-account-auth__title-rule'),
            metaRows: new Set([eb.getBoundingClientRect().top, badge.getBoundingClientRect().top]).size,
            eyebrowLines: lineCount(eb),
            titleLines: lineCount(title),
            eyebrowText: eb.textContent.trim(),
            badgeText: badge.textContent.trim(),
            titleText: title.textContent.trim(),
            metaCS: cs(meta), eyebrowCS: cs(eb), badgeCS: cs(badge), titleCS: cs(title),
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

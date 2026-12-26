'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [1024, 1060, 1100, 1152, 1200, 1240, 1279];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      for (const reducedMotion of ['no-preference', 'reduce']) {
        const { page, done } = await openPage(browser, {
          lang, path: '/register/', waitFor: '.dg-account-auth__showcase-header', reducedMotion,
        });
        for (const w of WIDTHS) {
          await page.setViewportSize({ width: w, height: 900 });
          await page.waitForTimeout(60);
          const d = await page.evaluate(() => {
            const q = s => document.querySelector(s);
            const lineCount = e => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; };
            const meta = q('.dg-account-auth__showcase-meta');
            const eb = q('.dg-account-auth__showcase-meta .dg-account-auth__eyebrow');
            const badge = q('.dg-account-auth__member-badge');
            const title = q('.dg-account-auth__showcase-title');
            const rule = q('.dg-account-auth__title-rule');
            const mr = meta.getBoundingClientRect(), er = eb.getBoundingClientRect(), br = badge.getBoundingClientRect();
            const tr = title.getBoundingClientRect(), rr = rule.getBoundingClientRect();
            return {
              sameRow: Math.abs(er.top - br.top) < 3,
              leftAligned: Math.abs(er.left - mr.left) < 1 && Math.abs(br.right - mr.right) < 1,
              ebLines: lineCount(eb),
              titleLines: lineCount(title),
              ruleCentered: Math.abs((rr.left + rr.width / 2) - (mr.left + mr.width / 2)) <= 1,
              ruleWidth: rr.width,
              ebFs: getComputedStyle(eb).fontSize,
              badgeFs: getComputedStyle(badge).fontSize,
              titleFs: getComputedStyle(title).fontSize,
              docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            };
          });
          assert.equal(d.sameRow, true, `${lang} rm=${reducedMotion} @${w}: eyebrow/pill not on one row`);
          assert.equal(d.leftAligned, true, `${lang} @${w}: eyebrow/pill not spread across meta row`);
          assert.equal(d.ebLines, 1, `${lang} @${w}: eyebrow wrapped`);
          assert.equal(d.titleLines, 1, `${lang} @${w}: title wrapped`);
          assert.equal(d.ruleCentered, true, `${lang} @${w}: rule not centered`);
          assert.equal(d.ruleWidth, 64, `${lang} @${w}: rule width`);
          assert.equal(d.ebFs, '10px', `${lang} @${w}: eyebrow font size`);
          assert.equal(d.badgeFs, '9px', `${lang} @${w}: badge font size`);
          assert.equal(d.titleFs, '19px', `${lang} @${w}: title font size`);
        }
        if (reducedMotion === 'no-preference') {
          for (const w of [1024, 1100, 1279]) {
            await page.setViewportSize({ width: w, height: 900 });
            await page.waitForTimeout(80);
            await page.locator('.dg-account-auth__showcase-header').screenshot({ path: `tmp-resp/register-showcase-header/${lang}-${w}.png` });
          }
        }
        console.log(`PASS ${lang.toUpperCase()} rm=${reducedMotion} — ${WIDTHS.length} widths`);
        await done();
      }
    }
  } finally {
    await browser.close();
  }
})();

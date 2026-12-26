'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [1024, 1100, 1152, 1200, 1279];
const EN_BASELINE = {
  1024: [72.2, 951.8], 1100: [110.2, 989.8], 1152: [136.2, 1015.8],
  1200: [160.2, 1039.8], 1279: [199.7, 1079.3],
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      for (const reducedMotion of ['no-preference', 'reduce']) {
        const { page, done } = await openPage(browser, {
          lang, path: '/login/', waitFor: '.dg-login__trust-badges', reducedMotion,
        });
        let checks = 0;
        for (const w of WIDTHS) {
          await page.setViewportSize({ width: w, height: 900 });
          await page.waitForTimeout(60);
          const d = await page.evaluate(() => {
            const el = document.querySelector('.dg-login__trust-badges');
            const r = el.getBoundingClientRect();
            const kids = [...el.children].map(c => c.getBoundingClientRect());
            const lines = [...el.querySelectorAll('.dg-login__trust-badge > span:last-child')].map(s => {
              const range = document.createRange();
              range.selectNodeContents(s);
              return new Set([...range.getClientRects()].map(x => Math.round(x.top))).size;
            });
            return {
              firstLeft: Math.round(kids[0].left * 10) / 10,
              lastRight: Math.round(kids[kids.length - 1].right * 10) / 10,
              sw: el.scrollWidth, cw: el.clientWidth,
              ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
              lines,
              fs: getComputedStyle(el).fontSize,
            };
          });
          // Panel frame outer edge is ~1px outside the 20px padding of the container.
          const frameEdge = w <= 1200 ? 32 : 51.5;
          assert.equal(d.sw, d.cw, `${lang} rm=${reducedMotion} @${w}: badges overflow container`);
          assert.deepEqual(d.lines, [1, 1, 1], `${lang} rm=${reducedMotion} @${w}: badge wrapped`);
          assert.ok(d.firstLeft - frameEdge >= 40, `${lang} @${w}: left margin too small ${d.firstLeft - frameEdge}`);
          assert.ok((w - frameEdge) - d.lastRight >= 40, `${lang} @${w}: right margin too small ${(w - frameEdge) - d.lastRight}`);
          if (lang === 'en') {
            assert.deepEqual([d.firstLeft, d.lastRight], EN_BASELINE[w], `EN @${w} changed`);
          } else {
            assert.equal(d.fs, '11px', `DE @${w} font-size`);
          }
          checks++;
        }
        if (reducedMotion === 'no-preference') {
          for (const w of [1024, 1100, 1279]) {
            await page.setViewportSize({ width: w, height: 900 });
            await page.waitForTimeout(80);
            await page.locator('.dg-login__trust-badges').screenshot({ path: `tmp-resp/login-trust-badges/${lang}-${w}.png` });
          }
        }
        console.log(`PASS ${lang.toUpperCase()} rm=${reducedMotion} — ${checks} widths`);
        await done();
      }
    }
  } finally {
    await browser.close();
  }
})();

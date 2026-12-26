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
          lang, path: '/login/', waitFor: '.dg-login__footnote', reducedMotion,
        });
        for (const w of WIDTHS) {
          await page.setViewportSize({ width: w, height: 900 });
          await page.waitForTimeout(60);
          const d = await page.evaluate(() => {
            const el = document.querySelector('.dg-login__footnote');
            const r = el.getBoundingClientRect();
            const ritual = document.querySelector('.dg-login__ritual').getBoundingClientRect();
            const items = [...el.querySelectorAll('.dg-login__footnote-item')];
            const dot = el.querySelector('.dg-login__dot');
            const itemRects = items.map(i => i.getBoundingClientRect());
            const dotRect = dot.getBoundingClientRect();
            const lines = items.map(i => {
              const range = document.createRange();
              range.selectNodeContents(i.querySelector('span:last-child'));
              return new Set([...range.getClientRects()].map(x => Math.round(x.top))).size;
            });
            return {
              rows: new Set(itemRects.map(x => Math.round(x.top))).size,
              lines,
              dotVisible: getComputedStyle(dot).display !== 'none',
              dotBetween: dotRect.left >= itemRects[0].right - 0.5 && dotRect.right <= itemRects[1].left + 0.5,
              centered: Math.abs(((itemRects[0].left + itemRects[1].right) / 2) - ((r.left + r.right) / 2)) <= 1,
              axisDelta: Math.round((r.top - ritual.top) * 10) / 10,
              fits: itemRects[0].left >= r.left && itemRects[1].right <= r.right,
              gap: Math.round(itemRects[1].left - itemRects[0].right),
              sw: el.scrollWidth, cw: el.clientWidth,
              docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
              fs: getComputedStyle(items[0]).fontSize,
            };
          });
          assert.equal(d.rows, 1, `${lang} rm=${reducedMotion} @${w}: footnote wrapped into rows`);
          assert.deepEqual(d.lines, [1, 1], `${lang} @${w}: item text wrapped`);
          assert.equal(d.dotVisible, true, `${lang} @${w}: dot hidden`);
          assert.equal(d.dotBetween, true, `${lang} @${w}: dot not between items`);
          assert.equal(d.centered, true, `${lang} @${w}: not centered`);
          assert.equal(d.fits, true, `${lang} @${w}: items exceed footnote box`);
          assert.ok(Math.abs(d.axisDelta) <= 0.5, `${lang} @${w}: footer axis delta ${d.axisDelta}`);
          assert.equal(d.sw, d.cw, `${lang} @${w}: footnote horizontal overflow`);
          assert.equal(d.fs, '9px', `${lang} @${w}: font size`);
        }
        if (reducedMotion === 'no-preference') {
          for (const w of [1024, 1100, 1279]) {
            await page.setViewportSize({ width: w, height: 900 });
            await page.waitForTimeout(80);
            await page.locator('.dg-login__footnote').screenshot({ path: `tmp-resp/login-footnote-detail/${lang}-${w}.png` });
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

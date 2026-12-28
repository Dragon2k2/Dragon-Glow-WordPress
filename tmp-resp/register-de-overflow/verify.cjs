'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [1024, 1060, 1100, 1152, 1200, 1240, 1279];
const SELECTORS = [
  '.dg-account-auth__showcase-header',
  '.dg-account-auth__privileges',
  '.dg-account-auth--register .dg-account-auth__trust-badges',
  '.dg-register-form__submit',
  '.dg-register-form__social',
  '.dg-register-form__signin-prompt',
];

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
          const d = await page.evaluate((sels) => {
            const doc = document.documentElement;
            const items = sels.map(s => {
              const e = document.querySelector(s);
              if (!e) return { s, missing: true };
              const r = e.getBoundingClientRect();
              return { s, left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), visible: r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none' };
            });
            const btns = [...document.querySelectorAll('.dg-register-form__social-btn')].map(b => Math.round(b.getBoundingClientRect().right));
            const privTitles = [...document.querySelectorAll('.dg-account-auth__privilege-title')].map(t => {
              const r = document.createRange();
              r.selectNodeContents(t);
              return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size;
            });
            return {
              ovf: doc.scrollWidth - doc.clientWidth,
              panelW: Math.round(document.querySelector('.dg-account-auth__panel').getBoundingClientRect().width),
              items, btns, privTitles,
            };
          }, SELECTORS);
          assert.equal(d.ovf, 0, `${lang} rm=${reducedMotion} @${w}: horizontal overflow ${d.ovf}`);
          for (const it of d.items) {
            assert.equal(it.missing, undefined, `${lang} @${w}: missing ${it.s}`);
            assert.equal(it.visible, true, `${lang} @${w}: hidden ${it.s}`);
            assert.ok(it.left >= 0 && it.right <= w, `${lang} @${w}: ${it.s} out of viewport [${it.left},${it.right}]`);
          }
          assert.equal(d.btns.length, 2, `${lang} @${w}: social buttons count`);
          for (const r of d.btns) assert.ok(r <= w, `${lang} @${w}: social button clipped at ${r}`);
          assert.ok(d.privTitles.every(n => n >= 1 && n <= 2), `${lang} @${w}: privilege titles unexpected ${d.privTitles}`);
        }
        if (reducedMotion === 'no-preference') {
          for (const w of [1024, 1100, 1279]) {
            await page.setViewportSize({ width: w, height: 900 });
            await page.waitForTimeout(80);
            await page.locator('.dg-account-auth__panel').screenshot({ path: `tmp-resp/register-de-overflow/${lang}-${w}.png`, animations: 'disabled' });
          }
        }
        console.log(`PASS ${lang.toUpperCase()} rm=${reducedMotion} — ${WIDTHS.length} widths, all sections visible in viewport`);
        await done();
      }
    }
  } finally {
    await browser.close();
  }
})();

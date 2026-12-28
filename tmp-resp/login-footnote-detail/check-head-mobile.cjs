'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-account-field__row-label' });
    await page.route('**/assets/css/login.css*', async route => {
      const { execFileSync } = require('child_process');
      const css = execFileSync('git', ['show', 'HEAD:wp-content/themes/dragon-glow/assets/css/login.css'], { encoding: 'utf8' });
      await route.fulfill({ status: 200, contentType: 'text/css', body: css });
    });
    for (const w of [320, 390]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(50);
      console.log('HEAD DE', w, JSON.stringify(await page.evaluate(() => {
        const row = document.querySelector('.dg-account-field__row-label');
        const hint = row.querySelector('.dg-account-field__hint');
        return {
          ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          insideRow: hint.getBoundingClientRect().right <= row.getBoundingClientRect().right + 0.5,
          delta: Math.round((hint.getBoundingClientRect().right - row.getBoundingClientRect().right)*10)/10,
        };
      })));
    }
    await done();
  } finally { await browser.close(); }
})();

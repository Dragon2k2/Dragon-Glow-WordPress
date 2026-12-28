'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/register/', waitFor: '.dg-account-auth__privilege-header' });
    await page.route('**/assets/css/register.css*', async route => {
      const { execFileSync } = require('child_process');
      const css = execFileSync('git', ['show', 'HEAD:wp-content/themes/dragon-glow/assets/css/register.css'], { encoding: 'utf8' });
      await route.fulfill({ status: 200, contentType: 'text/css', body: css });
    });
    await page.setViewportSize({ width: 640, height: 900 });
    await page.waitForTimeout(80);
    console.log('HEAD @640 DE', JSON.stringify(await page.evaluate(() => ({
      ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      gap: getComputedStyle(document.querySelector('.dg-account-auth__privilege-header')).gap,
    }))));
    await done();
  } finally { await browser.close(); }
})();

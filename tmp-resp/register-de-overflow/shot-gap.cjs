'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/register/', waitFor: '.dg-account-auth__privilege-header' });
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.waitForTimeout(120);
    const el = await page.$('.dg-account-auth__privilege-card');
    await el.screenshot({ path: 'tmp-resp/register-de-overflow/privilege-header-1024.png' });
    await done();
  } finally { await browser.close(); }
})();

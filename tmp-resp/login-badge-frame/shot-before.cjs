'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-login__member-badge' });
    await page.setViewportSize({ width: 320, height: 900 });
    await page.waitForTimeout(80);
    await page.locator('.dg-login__frame').screenshot({ path: 'tmp-resp/login-badge-frame/before-de-320.png' });
    await page.setViewportSize({ width: 390, height: 900 });
    await page.waitForTimeout(80);
    await page.locator('.dg-login__frame').screenshot({ path: 'tmp-resp/login-badge-frame/before-de-390.png' });
    await done();
  } finally {
    await browser.close();
  }
})();

'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['de', 'en']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/?auth=forgot-password', waitFor: '.dg-login__submit' });
      console.log(lang, 'inputs', await page.evaluate(() => [...document.querySelectorAll('form input')].map(i => ({ n: i.name, t: i.type }))));
      await page.fill('input[name="user_login"]', 'test@example.com');
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => 'no-nav'),
        page.click('button.dg-login__submit'),
      ]);
      await page.waitForTimeout(800);
      console.log(lang, 'url', page.url(), 'resend?', await page.evaluate(() => !!document.querySelector('.dg-recovery__resend-button')));
      await done();
    }
  } finally {
    await browser.close();
  }
})();

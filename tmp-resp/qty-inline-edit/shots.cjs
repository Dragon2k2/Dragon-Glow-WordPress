'use strict';
const crypto = require('crypto');
const { chromium } = require('playwright');
const { baseURL } = require('../lib/target.cjs');
const COOKIE = process.env.DG_COOKIE || 't_c3d27d44ecc5284fc5ab9e948588c0|1798754522|1798668122|7b6e0076f91ec1958dbf9485fbcec7c9';
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
    const page = await context.newPage();
    await page.route('**/*', r => r.request().resourceType() === 'image' ? r.abort() : r.continue());
    const cookieName = 'wp_woocommerce_session_' + crypto.createHash('md5').update(baseURL).digest('hex');
    await context.addCookies([{ name: cookieName, value: COOKIE, url: baseURL + '/' }]);
    await page.goto(baseURL + '/cart/?dg_lang=de', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.dg-qty-stepper');
    await page.locator('.dg-qty-value').click();
    await page.locator('.dg-qty-stepper').screenshot({ path: 'tmp-resp/qty-inline-edit/open-1280.png' });
    await page.screenshot({ path: 'tmp-resp/qty-inline-edit/cart-open-1280.png', fullPage: false });
    console.log('SHOTS OK');
    await context.close();
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

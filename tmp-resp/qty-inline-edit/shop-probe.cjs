'use strict';
const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/shop/' });
    const info = await page.evaluate(() => ({
      title: document.title,
      buttons: [...document.querySelectorAll('button')].map(b => ({ cls: b.className, text: (b.textContent || '').trim().slice(0, 50), data: b.dataset })).slice(0, 30),
      addLinks: [...document.querySelectorAll('a')].map(a => a.getAttribute('href')).filter(h => h && /add-to-cart|product/.test(h)).slice(0, 20),
    }));
    console.log(JSON.stringify(info, null, 2));
    await done();
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

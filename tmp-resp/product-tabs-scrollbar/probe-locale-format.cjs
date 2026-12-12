/**
 * Is number_format_i18n locale-aware on this install?
 * Reads a WooCommerce price in DE and the raw number formats, so the review
 * count formatter can rely on the right source of separators.
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/probe-locale-format.cjs
 */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev/product/browluxe-define-brow-mascara/';
const CB = Date.now();

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();
  for (const lang of ['en', 'de']) {
    const page = await ctx.newPage();
    await page.goto(`${BASE}?${lang === 'de' ? 'dg_lang=de&' : ''}cb=${CB}`, {
      waitUntil: 'domcontentloaded',
      timeout: 90000,
    });
    await page.waitForSelector('#product-tabs', { timeout: 60000 });
    const info = await page.evaluate(() => {
      const price = document.querySelector('#product-info .font-body');
      return {
        htmlLang: document.documentElement.lang,
        priceText: price ? price.textContent.trim().replace(/\s+/g, ' ') : null,
      };
    });
    console.log(`${lang}: html lang=${info.htmlLang} price="${info.priceText}"`);
    await page.close();
  }
  await browser.close();
})();

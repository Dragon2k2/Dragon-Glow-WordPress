/**
 * Save a full-width screenshot of the tabs section on the live page, mobile +
 * tablet + desktop, to eyeball the result.
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/shoot-live.cjs
 */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev/product/blushbloome-petal-blush/';
const CB = Date.now();
const SHOTS = [
  { tag: 'en', url: `${BASE}?cb=${CB}` },
  { tag: 'de', url: `${BASE}?dg_lang=de&cb=${CB}` },
];
const WIDTHS = [320, 390, 768, 1280];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();
  for (const { tag, url } of SHOTS) {
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });
    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(250);
      const el = await page.locator('#product-tabs').first();
      await el.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      const file = `tmp-resp/product-tabs-scrollbar/live-tabs-${tag}-${w}.png`;
      await el.screenshot({ path: file });
      console.log('saved', file);
    }
    await page.close();
  }
  await browser.close();
})();

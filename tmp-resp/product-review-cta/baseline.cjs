/**
 * RED baseline: measures the CTA exactly as DEPLOYED (no injection), so we
 * can put the "before" row next to the GREEN numbers from verify.cjs.
 *
 * Usage: node tmp-resp/product-review-cta/baseline.cjs
 */
const { chromium } = require('playwright');

const URL = 'https://dragonglow.freehosting.dev/product/blushbloome-petal-blush/?dg_lang=de';
const WIDTHS = [320, 360, 390, 414, 480, 639, 767, 768, 1024, 1280];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await (await browser.newContext()).newPage();
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('#product-tabs', { timeout: 60000 });
  await page.evaluate(() => document.querySelector('[data-tab="reviews"]').click());

  const rows = [];
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(200);
    const m = await page.evaluate(() => {
      const a = document.querySelector('#tab-reviews a[href="#reviews-list"]');
      const r = a.getBoundingClientRect();
      const cs = getComputedStyle(a);
      const range = document.createRange();
      range.selectNodeContents(a);
      const tops = new Set();
      let maxRight = -Infinity;
      for (const rect of range.getClientRects()) {
        if (rect.width < 1) continue;
        tops.add(Math.round(rect.top));
        maxRight = Math.max(maxRight, rect.right);
      }
      const card = a.closest('.glass-card');
      const cardCs = getComputedStyle(card);
      const cr = card.getBoundingClientRect();
      const contentW = cr.width - parseFloat(cardCs.paddingLeft) - parseFloat(cardCs.paddingRight);
      return {
        lines: tops.size,
        pillW: Math.round(r.width * 10) / 10,
        pillH: Math.round(r.height * 10) / 10,
        padL: Math.round(parseFloat(cs.paddingLeft) * 10) / 10,
        contentW: Math.round(contentW * 10) / 10,
        labelNeeds: Math.round((maxRight - r.left - parseFloat(cs.paddingLeft)) * 10) / 10,
        avail: Math.round((contentW - 2 * parseFloat(cs.paddingLeft)) * 10) / 10,
      };
    });
    rows.push({ w, ...m });
  }

  console.table(rows);
  await browser.close();
})();

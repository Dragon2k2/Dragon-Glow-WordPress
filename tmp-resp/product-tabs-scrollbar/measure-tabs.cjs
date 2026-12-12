/**
 * Measure the tab strip: how wide each tab is and how much the strip
 * overflows at the narrowest widths (evidence for the fix decision).
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/measure-tabs.cjs
 */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev/product/blushbloome-petal-blush/';
const URLS = [
  { tag: 'en', url: BASE },
  { tag: 'de', url: BASE + '?dg_lang=de' },
];
const WIDTHS = [320, 360, 390, 639, 767, 768, 1024];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();
  for (const { tag, url } of URLS) {
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });
    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(150);
      const m = await page.evaluate(() => {
        const nav = document.querySelector('#product-tabs nav[role="tablist"]');
        const cs = getComputedStyle(nav);
        const tabs = [...nav.querySelectorAll('.dg-tab-btn')].map((b) => {
          const r = b.getBoundingClientRect();
          return `${b.textContent.trim()} ${Math.round(r.width)}px`;
        });
        return {
          clientW: nav.clientWidth,
          scrollW: nav.scrollWidth,
          over: nav.scrollWidth - nav.clientWidth,
          gap: cs.columnGap,
          font: `${cs.fontSize}/${cs.fontFamily.split(',')[0]}`,
          tabs: tabs.join(' | '),
        };
      });
      console.log(`${tag}@${w}: client ${m.clientW} scroll ${m.scrollW} over ${m.over} gap ${m.gap} — ${m.tabs}`);
    }
    await page.close();
  }
  await browser.close();
})();

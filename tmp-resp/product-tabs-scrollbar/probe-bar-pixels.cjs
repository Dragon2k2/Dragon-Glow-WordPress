/**
 * Pixel evidence: the mobile tab strip paints no bar and no longer travels.
 *
 * For each locale/width:
 *   - crop the strip box (+10px below) and report rows whose dominant colours
 *     look like a golden bar / a grey bar
 *   - swipe the strip with a real touch drag and report how far the tabs moved
 *   - save bar-<tag>-<lang>-<w>.png for the record
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/probe-bar-pixels.cjs after
 */
const { chromium, devices } = require('playwright');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const TAG = process.argv[2] || 'after';
const BASE = 'https://dragonglow.freehosting.dev/product/blushbloome-petal-blush/';
const CB = Date.now();
const URLS = [
  { tag: 'en', url: `${BASE}?cb=${CB}` },
  { tag: 'de', url: `${BASE}?dg_lang=de&cb=${CB}` },
];
const WIDTHS = [320, 390, 767, 768, 1024];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });

  for (const { tag, url } of URLS) {
    // Touch context so the drag below is a real swipe, not a wheel scroll.
    const ctx = await browser.newContext({ ...devices['Pixel 5'], viewport: undefined });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });

    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(180);
      await page.evaluate(() => {
        document.querySelector('#product-tabs nav[role="tablist"]').scrollIntoView({ block: 'center' });
      });
      await page.waitForTimeout(150);

      const geo = await page.evaluate(() => {
        const nav = document.querySelector('#product-tabs nav[role="tablist"]');
        const r = nav.getBoundingClientRect();
        const first = nav.querySelector('.dg-tab-btn').getBoundingClientRect();
        return {
          x: Math.round(r.x),
          y: Math.round(r.y),
          w: Math.round(r.width),
          h: Math.round(r.height),
          offsetH: nav.offsetHeight,
          clientH: nav.clientHeight,
          sw: getComputedStyle(nav).scrollbarWidth,
          over: nav.scrollWidth - nav.clientWidth,
          firstLeft: Math.round(first.left * 10) / 10,
        };
      });

      const full = await page.screenshot();
      const meta = await sharp(full).metadata();
      const left = Math.max(0, Math.min(geo.x, meta.width - 1));
      const top = Math.max(0, Math.min(geo.y, meta.height - 1));
      const crop = {
        left,
        top,
        width: Math.max(1, Math.min(geo.w, meta.width - left)),
        height: Math.max(1, Math.min(geo.h + 10, meta.height - top)),
      };
      const file = path.join(__dirname, `bar-${TAG}-${tag}-${w}.png`);
      await sharp(full).extract(crop).png().toFile(file);

      const { data, info } = await sharp(full).extract(crop).raw().toBuffer({ resolveWithObject: true });
      // Anything bar-like: a long run of one colour in a single row that is not
      // the page background (248-251,247-249,243-246) and not text.
      const barRows = [];
      for (let row = info.height - 8; row < info.height; row++) {
        if (row < 0) continue;
        const counts = new Map();
        for (let col = 0; col < info.width; col++) {
          const i = (row * info.width + col) * info.channels;
          const k = `${data[i]},${data[i + 1]},${data[i + 2]}`;
          counts.set(k, (counts.get(k) || 0) + 1);
        }
        for (const [k, v] of counts) {
          const [r, g, b] = k.split(',').map(Number);
          const isBg = r >= 244 && g >= 242 && b >= 238;
          if (!isBg && v > info.width * 0.6) barRows.push(`${row}:${k}x${v}`);
        }
      }

      // Real swipe: drag from the right half of the strip to the left.
      const cy = geo.y + geo.h / 2;
      let moved = 0;
      if (geo.over > 0) {
        await page.mouse.move(geo.x + geo.w - 20, cy);
        await page.mouse.down();
        for (let dx = 10; dx <= 120; dx += 10) {
          await page.mouse.move(geo.x + geo.w - 20 - dx, cy);
        }
        await page.mouse.up();
        await page.waitForTimeout(300);
        moved = await page.evaluate(() => {
          const nav = document.querySelector('#product-tabs nav[role="tablist"]');
          return Math.round(nav.querySelector('.dg-tab-btn').getBoundingClientRect().left * 10) / 10;
        });
        await page.evaluate(() => {
          document.querySelector('#product-tabs nav[role="tablist"]').scrollLeft = 0;
        });
      }
      const tabShift = geo.over > 0 ? Math.round((geo.firstLeft - moved) * 10) / 10 : 0;

      console.log(
        `${tag}@${w}: nav ${geo.w}x${geo.h} (offsetH ${geo.offsetH}) sw=${geo.sw} overflow=${geo.over} ` +
          `tabShift=${tabShift} | bar-ish rows [${barRows.join(' ')}] -> ${file.replace(__dirname, '.')}`
      );
    }
    await ctx.close();
  }
  await browser.close();
})();

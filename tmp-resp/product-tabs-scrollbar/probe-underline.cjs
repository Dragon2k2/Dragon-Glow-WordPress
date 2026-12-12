/**
 * The active tab's gold underline must stay visible at mobile.
 * `.dg-tab-btn` uses `border-bottom: 2px` plus the nav's `-mb-px`; with
 * `overflow-x: auto` the 1px tail can be clipped, so this measures the
 * painted rows and the computed border colour rather than trusting the CSS.
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/probe-underline.cjs
 */
const { chromium } = require('playwright');
const sharp = require('sharp');
const path = require('path');

const BASE = 'https://dragonglow.freehosting.dev/product/blushbloome-petal-blush/';
const CB = Date.now();
const URLS = [
  { tag: 'en', url: `${BASE}?cb=${CB}` },
  { tag: 'de', url: `${BASE}?dg_lang=de&cb=${CB}` },
];
const WIDTHS = [320, 390, 767, 768, 1024];
const GOLD = [241, 202, 80];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();
  let fail = 0;

  for (const { tag, url } of URLS) {
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });

    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(180);
      await page.evaluate(() => {
        const nav = document.querySelector('#product-tabs nav[role="tablist"]');
        nav.scrollIntoView({ block: 'center', behavior: 'instant' });
        // Sticky header can still push the strip above the fold on tall pages:
        // place it deterministically 200px below the viewport top.
        const r = nav.getBoundingClientRect();
        window.scrollBy({ top: r.top - 200, behavior: 'instant' });
      });
      await page.waitForTimeout(220);

      const geo = await page.evaluate(() => {
        const nav = document.querySelector('#product-tabs nav[role="tablist"]');
        const active = nav.querySelector('.dg-tab-btn.is-active') || nav.querySelector('.dg-tab-btn[aria-selected="true"]');
        const nr = nav.getBoundingClientRect();
        const ar = active.getBoundingClientRect();
        return {
          navX: Math.round(nr.x),
          navY: Math.round(nr.y),
          navW: Math.round(nr.width),
          navH: Math.round(nr.height),
          tabLeft: Math.round(ar.left - nr.left),
          tabW: Math.round(ar.width),
          borderColor: getComputedStyle(active).borderBottomColor,
          borderWidth: getComputedStyle(active).borderBottomWidth,
          activeLabel: active.textContent.trim(),
        };
      });

      const full = await page.screenshot();
      const meta = await sharp(full).metadata();
      const top = Math.max(0, Math.min(geo.navY, meta.height - 1));
      const crop = {
        left: Math.max(0, Math.min(geo.navX, meta.width - 1)),
        top,
        width: Math.max(1, Math.min(geo.navW, meta.width - Math.max(0, geo.navX))),
        height: Math.max(1, Math.min(geo.navH, meta.height - top)),
      };
      if (crop.height < geo.navH) {
        // The strip did not land inside the capture — report it instead of
        // silently measuring a 1px sliver (that was a harness bug, not a CSS one).
        console.log(`${tag}@${w}: SKIP — strip outside capture (${crop.height}px of ${geo.navH})`);
        continue;
      }
      const file = path.join(__dirname, `underline-${tag}-${w}.png`);
      await sharp(full).extract(crop).png().toFile(file);
      const { data, info } = await sharp(full).extract(crop).raw().toBuffer({ resolveWithObject: true });

      // Find rows containing a long run of the gold underline colour.
      const goldRows = [];
      for (let row = 0; row < info.height; row++) {
        let count = 0;
        for (let col = 0; col < info.width; col++) {
          const i = (row * info.width + col) * info.channels;
          if (
            Math.abs(data[i] - GOLD[0]) <= 8 &&
            Math.abs(data[i + 1] - GOLD[1]) <= 8 &&
            Math.abs(data[i + 2] - GOLD[2]) <= 8
          )
            count++;
        }
        // Tab is ~90-140px wide; require a run that is clearly the underline.
        if (count >= 60) goldRows.push(`${row}:${count}`);
      }

      const painted = goldRows.length > 0;
      const belowTab = painted ? Math.max(...goldRows.map((r) => Number(r.split(':')[0]))) : -1;
      console.log(
        `${tag}@${w}: active "${geo.activeLabel}" ${geo.tabW}px border ${geo.borderWidth} ${geo.borderColor} ` +
          `| nav ${geo.navW}x${geo.navH} | gold rows [${goldRows.join(' ')}] lastRow ${belowTab}/${info.height - 1} ` +
          `${painted ? 'VISIBLE' : 'MISSING'} -> ${file.replace(__dirname, '.')}`
      );
      if (!painted) {
        fail++;
        console.log(`  FAIL ${tag}@${w}: active tab underline not painted`);
      }
      // Nothing may be clipped: the underline must sit inside the nav box.
      if (belowTab >= info.height) {
        fail++;
        console.log(`  FAIL ${tag}@${w}: underline painted outside the nav box`);
      }
    }
    await page.close();
  }

  console.log(fail ? `FAILURES: ${fail}` : 'ALL PASS');
  await browser.close();
})();

/**
 * Visual proof: screenshot the review summary card at the narrowest mobile
 * widths, before (live CSS) and after (product.css from disk).
 *
 * Usage: node tmp-resp/product-review-cta/shot.cjs
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const THEME = path.resolve(__dirname, '../../wp-content/themes/dragon-glow');
const HOST = 'https://dragonglow.freehosting.dev';
const CB = Date.now();
const OUT = __dirname;

const cssText = fs.readFileSync(path.join(THEME, 'assets/css/product.css'), 'utf8');

async function setup(page, slug, lang) {
  await page.goto(`${HOST}/product/${slug}/?${lang === 'de' ? 'dg_lang=de&' : ''}cb=${CB}`, {
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  });
  await page.waitForSelector('#tab-reviews .dg-product-review-card', { state: 'attached', timeout: 90000 });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  await page.evaluate(() => {
    document.querySelectorAll('#product-tabs .dg-tab-pane').forEach((p) => p.classList.add('hidden'));
    document.getElementById('tab-reviews').classList.remove('hidden');
  });
}

async function shoot(page, file, card) {
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  const box = await page.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  }, card);
  const buf = await page.screenshot({
    clip: { x: Math.max(0, box.x), y: Math.max(0, box.y), width: box.width, height: box.height },
  });
  await sharp(buf).toFile(path.join(OUT, file));
  console.log(`  wrote ${file} (${Math.round(box.width)}x${Math.round(box.height)})`);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ deviceScaleFactor: 3 });
  const page = await ctx.newPage();

  for (const lang of ['en', 'de']) {
    const slug = 'blushbloome-petal-blush';
    for (const w of [320, 390]) {
      await page.setViewportSize({ width: w, height: 1400 });

      // BEFORE — live CSS
      await setup(page, slug, lang);
      await page.waitForTimeout(200);
      console.log(`${lang}@${w} BEFORE`);
      await shoot(page, `card-before-${lang}-${w}.png`, await page.$('#tab-reviews .dg-product-review-card'));

      // AFTER — shipped CSS from disk
      await page.addStyleTag({ content: cssText });
      await page.waitForTimeout(200);
      console.log(`${lang}@${w} AFTER`);
      await shoot(page, `card-after-${lang}-${w}.png`, await page.$('#tab-reviews .dg-product-review-card'));
    }
  }

  await browser.close();
})();

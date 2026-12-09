const { chromium } = require('playwright');
const fs = require('fs');
const assert = require('node:assert/strict');
const cssPath = 'wp-content/themes/dragon-glow/assets/css/careers.css';
const currentCss = fs.readFileSync(cssPath, 'utf8');
const tabletBlock = /\/\* Let the image fill the text-driven grid row on tablet\. \*\/\s*@media \(min-width: 768px\) and \(max-width: 1023px\) \{\s*\.dg-careers-life-media \{\s*height: auto;\s*min-height: 80vh;\s*\}\s*\}/;
assert.ok(tabletBlock.test(currentCss), 'Tablet fix exists in production CSS');
const baselineCss = currentCss.replace(tabletBlock, '');
const measure = page => page.evaluate(() => {
  const section = document.querySelector('.dg-careers-life');
  const media = section.querySelector('.dg-careers-life-media');
  const image = media.querySelector('img');
  const rect = el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
  return { section: rect(section), media: rect(media), image: rect(image), overflow: document.documentElement.scrollWidth - innerWidth };
});
(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await page.goto('https://dragonglow.freehosting.dev/careers/?dg_lang=en', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.addStyleTag({ content: baselineCss });
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[390,844],[640,800],[767,800],[768,661],[834,900],[1023,768],[1024,900],[1280,900],[1440,900]]) {
      await page.setViewportSize({ width, height });
      await page.locator('.dg-careers-life').scrollIntoViewIfNeeded();
      const before = await measure(page);
      const style = await page.addStyleTag({ content: currentCss });
      const after = await measure(page);
      const tablet = width >= 768 && width <= 1023;
      if (tablet) {
        assert.ok(Math.abs(after.media.height - after.section.height) < 1, `Media height at ${width}`);
        assert.ok(Math.abs(after.media.y - after.section.y) < 1, `Media top at ${width}`);
        assert.ok(Math.abs(after.image.height - after.media.height) < 1, `Image height at ${width}`);
      } else {
        assert.deepEqual(after, before, `Unchanged outside tablet at ${width}`);
      }
      assert.ok(after.overflow <= 0, `Horizontal overflow at ${width}`);
      console.log(JSON.stringify({ width, height, before, after, pass: true }));
      await style.evaluate(el => el.remove());
    }
    if (process.argv.includes('--screenshot')) {
      await page.addStyleTag({ content: currentCss });
      await page.setViewportSize({ width: 768, height: 900 });
      await page.locator('.dg-careers-life').scrollIntoViewIfNeeded();
      await page.locator('.dg-careers-life').screenshot({ path: 'tmp-resp/careers-life-tablet-after.png' });
    }
    console.log('ALL PASS');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });

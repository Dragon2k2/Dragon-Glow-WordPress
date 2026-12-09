const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({ channel: 'chrome', headless: true });
 const page = await browser.newPage({ reducedMotion: 'reduce' });
 for (const lang of ['de', 'en']) {
  await page.goto('https://dragonglow.freehosting.dev/sustainability/?dg_lang=' + lang, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  const widths = [320, 360, 390, 414, 640, 767, 768, 1024, 1440];
  async function measure(width) {
   await page.setViewportSize({ width, height: 900 });
   return page.locator('.dg-sus-hero-content .dg-sus-btn').evaluate(el => {
    const s = getComputedStyle(el), r = el.getBoundingClientRect(), label = el.querySelector('.dg-sus-btn__label'), range = document.createRange();
    range.selectNodeContents(label);
    const rects = [...range.getClientRects()];
    return { lang: document.documentElement.lang, text: label.textContent, lines: rects.length, font: s.fontSize, tracking: s.letterSpacing, padding: s.padding, width: r.width, height: r.height, left: r.left, right: r.right, labelWidth: label.getBoundingClientRect().width, scroll: el.scrollWidth, client: el.clientWidth };
   });
  }
  const before = {};
  for (const w of widths) before[w] = await measure(w);
  console.log('BEFORE', lang, JSON.stringify(before[320]));
  await page.addStyleTag({ content: fs.readFileSync('wp-content/themes/dragon-glow/style.css', 'utf8') });
  await page.addStyleTag({ content: fs.readFileSync('wp-content/themes/dragon-glow/assets/css/sustainability.css', 'utf8') });
  for (const w of widths) {
   const after = await measure(w);
   if (lang === 'de' && w < 768) {
    assert.equal(after.lines, 1, 'single line at ' + w);
    assert(after.right <= w - 23 && after.left >= 23, 'gutter at ' + w);
    assert(after.scroll <= after.client + 1, 'no clipping at ' + w);
    assert(after.height >= 44, 'touch target at ' + w);
   } else assert.deepEqual(after, before[w], 'unchanged ' + lang + ' ' + w);
   console.log('PASS', lang, w, JSON.stringify(after));
  }
  if (lang === 'de') {
   await page.setViewportSize({ width: 320, height: 900 });
   await page.locator('.dg-sus-hero-content').screenshot({ path: 'tmp-resp/sus-hero-cta-de-320.png' });
  }
 }
 await browser.close();
})().catch(e => { console.error(e); process.exit(1); });

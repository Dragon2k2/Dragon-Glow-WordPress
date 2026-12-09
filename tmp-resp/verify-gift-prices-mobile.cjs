const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../wp-content/themes/dragon-glow');
(async () => {
 const browser = await chromium.launch({ headless: true, channel: 'chrome' });
 const page = await browser.newPage();
 await page.goto('https://dragonglow.freehosting.dev/gift-cards/?dg_lang=en', { waitUntil: 'networkidle' });
 await page.locator('.dg-gift-value').first().waitFor();
 await page.evaluate(() => document.fonts.ready);
 const measure = () => page.evaluate(() => {
  const row = document.querySelector('.dg-gift-value-row');
  return { columns: getComputedStyle(row).gridTemplateColumns, overflow: document.documentElement.scrollWidth > innerWidth, buttons: [...row.children].map(el => {
   const s = getComputedStyle(el), r = el.getBoundingClientRect();
   const range = document.createRange(); range.selectNodeContents(el);
   return { text: el.textContent.trim(), width: r.width, height: r.height, x: r.x, y: r.y, font: s.fontSize, padding: s.padding, border: s.borderWidth, background: s.backgroundColor, ellipsis: s.textOverflow, clipped: range.getBoundingClientRect().width > el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) + 0.5 };
  }) };
 });
 const currentCss = fs.readFileSync(path.join(root, 'assets/css/gift-cards.css'), 'utf8');
 const mobileFix = /\t\.dg-gift-value-row \{\n\t\tgrid-template-columns: repeat\(2, minmax\(0, 1fr\)\);\n\t\}\n\n\t\.dg-gift-value \{\n\t\tmin-height: var\(--gift-value-mobile-min-height\);\n\t\toverflow: visible;\n\t\ttext-overflow: clip;\n\t\}\n/;
 await page.addStyleTag({ content: fs.readFileSync(path.join(root, 'style.css'), 'utf8') });
 const baselineStyle = await page.addStyleTag({ content: currentCss.replace(mobileFix, '') });
 const baselineReset = await page.addStyleTag({ content: '@media(max-width:639px){.dg-gift-value-row{grid-template-columns:repeat(4,minmax(0,1fr))}.dg-gift-value{min-height:0;overflow:hidden;text-overflow:ellipsis}}' });
 const baseline = {};
 for (const width of [320, 375, 390, 480, 639, 640, 768, 1024, 1440]) {
  await page.setViewportSize({ width, height: 900 }); baseline[width] = await measure();
 }
 console.log('BEFORE', JSON.stringify(baseline));
 assert(baseline[320].buttons.some(b => b.clipped), 'Reproduce clipped prices at 320px');
 if (process.argv.includes('--baseline')) { await browser.close(); return; }
 await page.addStyleTag({ content: fs.readFileSync(path.join(root, 'style.css'), 'utf8') });
 await baselineStyle.evaluate(el => el.remove());
 await baselineReset.evaluate(el => el.remove());
 await page.addStyleTag({ content: currentCss });
 for (const width of [320, 360, 375, 390, 414, 480, 600, 639, 640, 768, 1024, 1440]) {
  await page.setViewportSize({ width, height: 900 });
  const result = await measure();
  if (width < 640) {
   assert(result.buttons.every(b => !b.clipped && b.ellipsis !== 'ellipsis' && b.height >= 44), `Full labels and touch targets at ${width}`);
   assert(result.buttons.every(b => b.x >= 0 && b.x + b.width <= width), `Value row stays inside viewport at ${width}`);
  } else { assert.deepEqual(result, baseline[width], `Unchanged layout at ${width}`); }
  console.log('PASS', width, JSON.stringify(result));
 }
 await page.setViewportSize({ width: 320, height: 900 });
 await page.locator('[data-amount="250"]').click();
 assert.equal(await page.locator('[data-amount="250"]').getAttribute('aria-checked'), 'true');
 await page.emulateMedia({ reducedMotion: 'reduce' });
 assert((await measure()).buttons.every(b => !b.clipped));
 await page.locator('.dg-gift-value-row').screenshot({ path: path.join(__dirname, 'gift-prices-mobile-after.png') });
 console.log('PASS selection and reduced motion');
 await browser.close();
})().catch(e => { console.error(e); process.exit(1); });

const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({ channel: 'chrome', headless: true });
 try {
  for (const reducedMotion of ['no-preference', 'reduce']) {
   const page = await browser.newPage({ reducedMotion });
   const errors = []; page.on('pageerror', e => errors.push(e.message));
   await page.goto('https://dragonglow.freehosting.dev/faq/?dg_lang=en', { waitUntil: 'networkidle', timeout: 60000 });
   const theme = 'wp-content/themes/dragon-glow/';
   const tokens = fs.readFileSync(theme + 'style.css', 'utf8').match(/--faq-search-[^;]+;/g);
   await page.addStyleTag({ content: ':root {' + tokens.join('\n') + '}\n' + fs.readFileSync(theme + 'assets/css/faq.css', 'utf8') });
   for (const width of [320, 390, 640, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const input = page.locator('#dg-faq-search'), clear = page.locator('#dg-faq-search-clear');
    await input.scrollIntoViewIfNeeded();
    await input.fill('zzznomatchingquestion');
    await page.waitForFunction(() => document.querySelector('#dg-faq-search-status').textContent === '0 results');
    assert(await page.locator('#dg-faq-empty').isVisible());
    const box = await clear.boundingBox(); assert(box.width >= 44 && box.height >= 44);
    const measure = await page.locator('.dg-search-field').evaluate(el => {
     const r = el.getBoundingClientRect(), s = getComputedStyle(el);
     const input = el.querySelector('input').getBoundingClientRect();
     const status = el.querySelector('[role="status"]').getBoundingClientRect();
     return { x: r.x, right: r.right, height: r.height, border: s.borderTopWidth, shadow: s.boxShadow, inputWidth: input.width, statusTop: status.top, bottom: r.bottom, transition: s.transitionDuration };
    });
    assert(measure.x >= 0 && measure.right <= width);
    assert(measure.height >= 56 && measure.inputWidth > 100);
    assert.equal(measure.border, '1px'); assert.notEqual(measure.shadow, 'none');
    assert(measure.statusTop > measure.bottom);
    if (reducedMotion === 'reduce') assert.equal(measure.transition, '0s');
    await clear.click();
    assert.equal(await input.inputValue(), ''); assert(await clear.isHidden());
    assert(await input.evaluate(el => el === document.activeElement));
    await input.fill('glow');
    await page.waitForFunction(() => /[1-9]\d* results?/.test(document.querySelector('#dg-faq-search-status').textContent));
    await clear.click();
    if (reducedMotion === 'no-preference' && [390, 1440].includes(width)) {
     await input.evaluate(el => el.blur());
     await page.screenshot({ path: 'tmp-resp/faq-search-' + width + '.png' });
    }
    console.log('PASS', reducedMotion, width, 'bounds, focus, 44px clear, search, empty state, reset');
   }
   assert.deepEqual(errors, []); await page.close();
  }
 } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

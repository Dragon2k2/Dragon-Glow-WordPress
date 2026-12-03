const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
 const theme = 'wp-content/themes/dragon-glow/';
 const template = fs.readFileSync(theme + 'template-parts/shipping-returns/section-return-modal.php', 'utf8');
 const button = template.match(/<button\s+type="submit"[\s\S]*?<\/button>/)[0]
  .replace("<?php echo esc_attr__( 'Submitting...', 'dragon-glow' ); ?>", 'Submitting...')
  .replace("<?php esc_html_e( 'Submit request', 'dragon-glow' ); ?>", 'Submit request');
 const script = fs.readFileSync(theme + 'assets/js/shipping-returns.js', 'utf8').replace(/^import .*;$/m, '');
 const browser = await chromium.launch({ headless: true, channel: 'chrome' });
 const page = await browser.newPage({ reducedMotion: 'reduce' });
 await page.setContent('<meta charset="utf-8"><main data-page="shipping-returns"><button data-return-trigger>Open</button></main><div id="dg-return-modal" hidden><div class="dg-rm-dialog"><form id="dg-return-form"><input id="dg-rm-email" name="email" type="email" required><select id="dg-rm-reason" name="reason" required><option value="">Choose</option><option value="damaged">Damaged</option></select><div id="dg-return-status" role="status"></div><div class="dg-rm-actions">' + button + '</div></form></div></div>');
 for (const file of ['style.css', 'assets/css/main.css', 'assets/css/shipping-returns.css']) await page.addStyleTag({ path: theme + file });
 await page.addScriptTag({ path: theme + 'assets/js/lib/loading.js' });
 await page.evaluate(() => { window.requests = 0; window.fetch = () => { window.requests++; return new Promise((resolve, reject) => { window.respond = payload => resolve({ json: () => Promise.resolve(payload) }); window.fail = () => reject(new Error('mock network failure')); }); }; });
 await page.addScriptTag({ content: script });
 await page.locator('[data-return-trigger]').click();
 const results = [];
 for (const width of [390, 640, 768, 1024]) {
  await page.setViewportSize({ width, height: 900 });
  await page.evaluate(() => document.getElementById('dg-return-form').requestSubmit());
  assert.equal(await page.evaluate(() => window.requests), results.length);
  await page.locator('#dg-rm-email').fill('test@example.com');
  await page.locator('#dg-rm-reason').selectOption('damaged');
  const idle = await page.locator('#dg-return-submit').evaluate(b => ({ height: b.getBoundingClientRect().height, icon: getComputedStyle(b.firstElementChild).display }));
  assert.equal(idle.icon, 'none');
  await page.locator('#dg-return-submit').click();
  const busy = await page.locator('#dg-return-submit').evaluate(b => { document.getElementById('dg-return-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); return { gap: parseFloat(getComputedStyle(b).columnGap), height: b.getBoundingClientRect().height, label: b.lastElementChild.textContent, icon: getComputedStyle(b.firstElementChild).display, disabled: b.disabled, aria: b.getAttribute('aria-busy'), requests: window.requests, animation: getComputedStyle(b.firstElementChild).animationName }; });
  assert.equal(busy.gap, 8, 'Spinner and label must have an 8px gap');
  assert.equal(busy.requests, results.length + 1);
  assert.equal(busy.label, 'Submitting...'); assert(busy.disabled); assert.equal(busy.aria, 'true'); assert.equal(busy.height, idle.height); assert.notEqual(busy.icon, 'none'); assert.equal(busy.animation, 'none');
  await page.evaluate(() => window.respond({ success: false, data: { message: 'Please try again.' } }));
  await page.waitForFunction(() => !document.getElementById('dg-return-submit').disabled);
  assert.equal(await page.locator('[data-dg-loading-text]').textContent(), 'Submit request');
  await page.locator('#dg-rm-email').fill('');
  results.push({ width, idle, busy });
 }
 await page.locator('#dg-rm-email').fill('test@example.com');
 await page.emulateMedia({ reducedMotion: 'no-preference' });
 await page.locator('#dg-return-submit').click();
 assert.equal(await page.locator('[data-dg-loading-icon]').evaluate(e => getComputedStyle(e).animationDuration), '0.8s');
 await page.evaluate(() => window.fail());
 await page.waitForFunction(() => !document.getElementById('dg-return-submit').disabled);
 assert.match(await page.locator('#dg-return-status').textContent(), /Network error/);
 await page.locator('#dg-return-submit').click();
 await page.evaluate(() => window.respond({ success: true, data: { message: 'Request accepted.' } }));
 await page.waitForFunction(() => !document.getElementById('dg-return-submit').disabled);
 assert.equal(await page.locator('#dg-return-status').textContent(), 'Request accepted.');
 assert.equal(await page.locator('#dg-rm-email').inputValue(), '');
 console.log(JSON.stringify({ status: 'PASS', results, networkRecovery: true, successReset: true, normalSpin: '0.8s', requestsMocked: true }, null, 2));
 await browser.close();
})().catch(e => { console.error(e); process.exit(1); });

const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const theme = 'wp-content/themes/dragon-glow/';
(async () => {
 const browser = await chromium.launch({ channel: 'chrome', headless: true });
 try {
  for (const reducedMotion of ['no-preference', 'reduce']) {
   const page = await browser.newPage({ reducedMotion });
   const errors = [];
   page.on('pageerror', e => errors.push(e.message));
   let mode = 'success', requests = 0;
   await page.route('**/assets/js/shipping-returns.js*', route => route.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(theme + 'assets/js/shipping-returns.js', 'utf8') }));
   await page.route('**/assets/css/shipping-returns.css*', route => route.fulfill({ contentType: 'text/css', body: fs.readFileSync(theme + 'assets/css/shipping-returns.css', 'utf8') }));
   await page.route('**/wp-admin/admin-ajax.php', async route => {
    if (!route.request().postData()?.includes('dg_submit_return_request')) return route.continue();
    requests++;
    if (mode === 'network') return route.abort();
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: mode === 'success', data: { message: mode === 'success' ? 'Your return request has been submitted. We will be in touch within two business days.' : 'Please try again.' } }) });
   });
   await page.goto('https://dragonglow.freehosting.dev/shipping-returns/?dg_lang=en', { waitUntil: 'networkidle', timeout: 60000 });
   const tokens = fs.readFileSync(theme + 'style.css', 'utf8').match(/--return-toast-[^;]+;/g) || [];
   await page.addStyleTag({ content: ':root {' + tokens.join('\n') + '}' });
   // Mirror the updated PHP partial while verifying local assets on the live page.
   await page.locator('#dg-return-status').evaluateAll(nodes => nodes.forEach(el => el.remove()));
   await page.waitForFunction(() => !!window.DGToast && !!document.querySelector('#dg-rm-reason-trigger'));
   for (const width of [320, 640, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator('[data-return-trigger]').first().click();
    await page.locator('#dg-return-submit').click();
    await page.locator('.dg-toast[data-tone="error"]').waitFor();
    assert.equal(requests, (width === 320 ? 0 : [320,640,768,1024].indexOf(width) * 3));
    await page.locator('#dg-rm-email').fill('toast-check@example.com');
    await page.locator('#dg-rm-reason-trigger').click();
    await page.locator('#dg-rm-reason-list [role="option"]').last().click();
    for (const result of ['error', 'network', 'success']) {
     mode = result;
     await page.locator('.dg-toast').evaluateAll(nodes => nodes.forEach(el => el.remove()));
     await page.locator('#dg-return-submit').click();
     const toast = page.locator('.dg-toast[data-tone="' + (result === 'success' ? 'success' : 'error') + '"]');
     await toast.waitFor();
     const palette = await toast.evaluate(el => {
      const style = getComputedStyle(el), icon = getComputedStyle(el.querySelector('.dg-toast__icon'));
      return { background: style.backgroundColor, text: style.color, animation: style.animationName, icon: icon.color, iconBg: icon.backgroundColor };
     });
     assert.equal(palette.background, 'rgba(255, 255, 255, 0.96)');
     assert.equal(palette.animation, 'none');
     if (result === 'success') {
      assert.equal(palette.icon, 'rgb(46, 125, 50)');
      assert.equal(palette.iconBg, 'rgba(46, 125, 50, 0.12)');
     } else assert.equal(palette.iconBg, 'rgba(186, 26, 26, 0.12)');
     await page.waitForFunction(() => !document.querySelector('#dg-return-submit').disabled);
     if (result === 'success') {
      await page.locator('#dg-return-modal').waitFor({ state: 'hidden' });
      assert.equal(await page.locator('#dg-rm-email').inputValue(), '');
      assert.equal(await page.evaluate(() => document.body.classList.contains('dg-rm-open')), false);
     } else {
      assert.equal(await page.locator('#dg-rm-email').inputValue(), 'toast-check@example.com');
      assert(await page.locator('#dg-return-modal').isVisible());
     }
     await page.waitForFunction(() => {
      const box = document.querySelector('.dg-toast').getBoundingClientRect();
      return box.x >= 0 && box.right <= innerWidth + 1;
     });
    }
    assert.equal(await page.locator('#dg-return-status').count(), 0);
    console.log('PASS', reducedMotion, width, 'validation, server error, network error, success, reset, modal close, toast bounds');
    if (width === 640 && reducedMotion === 'no-preference') await page.screenshot({ path: 'tmp-resp/return-toast-640.png' });
    await page.locator('.dg-toast__close').last().click();
    await page.locator('.dg-toast').waitFor({ state: 'detached' });
   }
   assert.deepEqual(errors, []);
   await page.close();
  }
 } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

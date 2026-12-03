const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

(async () => {
 const theme = path.resolve('wp-content/themes/dragon-glow');
 const browser = await chromium.launch({ headless: true, channel: 'chrome' });
 const page = await browser.newPage();
 const errors = [];
 page.on('pageerror', error => errors.push(error.message));
 await page.route('**/wp-content/themes/dragon-glow/**', async route => {
  const relative = new URL(route.request().url()).pathname.split('/dragon-glow/')[1];
  if (['style.css', 'assets/css/main.css', 'assets/css/careers.css', 'assets/js/careers.js', 'assets/js/lib/loading.js'].includes(relative)) {
   return route.fulfill({ path: path.join(theme, relative), contentType: relative.endsWith('.js') ? 'text/javascript' : 'text/css' });
  }
  await route.continue();
 });
 let release;
 let requests = 0;
 let mode = 'error';
 await page.route('**/wp-admin/admin-ajax.php', async route => {
  if (!route.request().postData()?.includes('dg_submit_application')) return route.continue();
  requests++;
  await new Promise(resolve => { release = resolve; });
  if (mode === 'network') return route.abort('failed');
  return route.fulfill({ json: { success: mode === 'success', data: { message: mode === 'success' ? 'Test success' : 'Test error' } } });
 });
 await page.goto('https://dragonglow.freehosting.dev/careers/', { waitUntil: 'networkidle' });
 const template = fs.readFileSync(path.join(theme, 'template-parts/careers/section-apply-modal.php'), 'utf8');
 const markup = template.match(/<button\s+type="submit"[\s\S]*?<\/button>/)[0]
  .replace(/<\?php esc_attr_e\( 'Sending\.\.\.', 'dragon-glow' \); \?>/, 'Sending...')
  .replace(/<\?php esc_html_e\( 'Send application', 'dragon-glow' \); \?>/, 'Send application');
 // Retain the button node captured by the real module; install the PHP-rendered attributes and children.
 await page.evaluate(markup => {
  const holder = document.createElement('div'); holder.innerHTML = markup;
  const source = holder.firstElementChild, button = document.querySelector('#dg-apply-submit');
  for (const attr of source.attributes) button.setAttribute(attr.name, attr.value);
  button.innerHTML = source.innerHTML;
 }, markup);
 await page.locator('[data-apply-trigger]').first().click();
 const button = page.locator('#dg-apply-submit');
 const measure = () => button.evaluate(b => {
  const icon = b.querySelector('[data-dg-loading-icon]'), label = b.querySelector('[data-dg-loading-text]');
  const s = getComputedStyle(icon), r = b.getBoundingClientRect();
  return { label: label.textContent.trim(), icon: icon.textContent, display: s.display, animation: s.animationDuration, animationName:s.animationName, busy:b.getAttribute('aria-busy'), disabled:b.disabled, height:r.height, overflow: b.scrollWidth > b.clientWidth + 1, clientWidth:b.clientWidth, scrollWidth:b.scrollWidth, iconWidth:icon.getBoundingClientRect().width, font:s.fontFamily, children:b.children.length };
 });
 const results = [];
 for (const width of [320, 390, 640, 768, 1024, 1280]) {
  await page.setViewportSize({width, height:900});
  assert.equal((await measure()).display, 'none');
  await page.locator('#dg-apply-consent').check();
  mode = 'error'; release = null;
  await button.click();
  await page.waitForFunction(() => document.querySelector('#dg-apply-submit').getAttribute('aria-busy') === 'true');
  const loading = await measure();
  assert.equal(loading.label, 'Sending...'); assert.equal(loading.icon, 'progress_activity');
  assert.equal(loading.animation, '0.8s'); assert.notEqual(loading.display, 'none');
  assert.equal(loading.disabled, true); assert.equal(loading.overflow, false, JSON.stringify({width,loading})); assert.equal(loading.children, 2);
  if (width === 390) await button.screenshot({path:'tmp-resp/careers-submit-loading-390.png'});
  const count = requests;
  await page.evaluate(() => document.querySelector('#dg-apply-form').dispatchEvent(new Event('submit', {bubbles:true,cancelable:true})));
  assert.equal(requests, count);
  while (!release) await new Promise(resolve => setTimeout(resolve, 20));
  release();
  await page.waitForFunction(() => !document.querySelector('#dg-apply-submit').disabled);
  const restored = await measure();
  assert.equal(restored.label, 'Send application'); assert.equal(restored.display, 'none'); assert.equal(restored.busy, null);
  results.push({width,loading,restored});
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 for (const outcome of ['network','success']) {
  mode = outcome; release = null;
  await page.locator('#dg-apply-consent').check();
  await button.click();
  await page.waitForFunction(() => document.querySelector('#dg-apply-submit').disabled);
  assert.equal((await measure()).animationName, 'none');
  while (!release) await new Promise(resolve => setTimeout(resolve, 20));
  release();
  await page.waitForFunction(() => !document.querySelector('#dg-apply-submit').disabled);
  assert.equal((await measure()).label, 'Send application');
 }
 assert.deepEqual(errors, []);
 console.log(JSON.stringify({pass:true,requests,results,reducedMotion:true,networkRecovery:true,successRecovery:true,errors},null,2));
 await browser.close();
})().catch(error => {console.error(error);process.exit(1);});

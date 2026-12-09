const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const assert = require('assert/strict');
const theme = path.resolve('wp-content/themes/dragon-glow');
const render = (env = {}) => execFileSync('php', ['tmp-resp/render-nav-account.php'], { encoding: 'utf8', env: { ...process.env, ...env } });
(async () => {
 const browser = await chromium.launch({ headless: true, channel: 'chrome' });
 const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
 const errors = [];
 page.on('pageerror', error => errors.push(error.message));
 await page.goto('https://dragonglow.freehosting.dev/?dg_lang=de', { waitUntil: 'domcontentloaded' });
 await page.waitForSelector('.header-nav');
 const before = await page.locator('[data-dg-nav-account]').count();
 assert.equal(before, 0);
 await page.addStyleTag({ content: fs.readFileSync(path.join(theme, 'style.css'), 'utf8') });
 await page.addStyleTag({ content: fs.readFileSync(path.join(theme, 'assets/css/header-nav.css'), 'utf8') });
 const markup = render();
 await page.evaluate(html => {
  const nav = document.querySelector('.header-nav');
  nav.classList.add('header-nav--logged-in');
  const group = nav.querySelector('.dg-nav-auth-group');
  group.className = 'dg-nav-actions flex items-center gap-3';
  const language = group.querySelector('.dg-language').outerHTML;
  group.innerHTML = language + '<a class="dg-nav-actions__link" href="#" aria-label="Cart"><span class="material-symbols-outlined">shopping_bag</span></a><a class="dg-nav-actions__link" href="#" aria-label="Wishlist"><span class="material-symbols-outlined">favorite</span></a>' + html + '<button class="dg-nav-toggle lg:hidden" aria-label="Menu"><span class="material-symbols-outlined">menu</span></button>';
 }, markup);
 await page.addScriptTag({ content: fs.readFileSync(path.join(theme, 'assets/js/nav-account.js'), 'utf8') });
 await page.evaluate(() => document.dispatchEvent(new Event('DOMContentLoaded')));
 const root = page.locator('[data-dg-nav-account]');
 const trigger = root.locator('summary');
 const links = root.locator('a');
 await page.mouse.move(1, 300);
 assert.equal(await root.getAttribute('open'), null);
 await trigger.hover();
 await page.waitForFunction(() => document.querySelector('[data-dg-nav-account]').open);
 await links.first().hover();
 assert.equal(await root.evaluate(el => el.open), true, 'pointer crosses gap');
 assert.deepEqual(await links.allTextContents().then(items => items.map(text => text.trim().split(/\s+/).slice(1).join(' '))), ['Dashboard', 'Orders', 'Addresses', 'Account details', 'Sign out']);
 for (const [index, endpoint] of ['', 'orders', 'address-details', 'account-details'].entries()) {
  const url = new URL(await links.nth(index).getAttribute('href'));
  assert.equal(url.pathname, '/my-account/' + endpoint);
  assert.equal(url.searchParams.get('dg_lang'), 'de');
 }
 assert.match(await links.last().getAttribute('href'), /_wpnonce=/);
 // Verify native link clicks issue document navigation to each real generated URL.
 const navigationPage = await browser.newPage();
 await navigationPage.route('https://dragonglow.freehosting.dev/**', route => route.fulfill({ contentType: 'text/html', body: '<main>Navigation destination</main>' }));
 for (const index of [0, 1, 2, 3]) {
  const destination = await links.nth(index).getAttribute('href');
  await navigationPage.setContent(markup);
  await navigationPage.locator('details').evaluate(el => el.open = true);
  await Promise.all([
   navigationPage.waitForURL(destination),
   navigationPage.locator('.dg-nav-account__item').nth(index).click()
  ]);
  assert.equal(navigationPage.url(), destination);
 }
 await navigationPage.close();
 const compactSizes = await root.evaluate(el => {
  const height = selector => el.querySelector(selector).getBoundingClientRect().height;
  const font = selector => getComputedStyle(el.querySelector(selector)).fontSize;
  return { avatar: height('.dg-nav-account__avatar'), nameFont: font('.dg-nav-account__name'), arrowFont: font('.dg-nav-account__chevron'), itemHeight: height('.dg-nav-account__item'), itemFont: font('.dg-nav-account__item'), iconFont: font('.dg-nav-account__item > span'), panelWidth: el.querySelector('.dg-nav-account__panel').getBoundingClientRect().width };
 });
 assert.equal(compactSizes.avatar, 28);
 assert.equal(compactSizes.nameFont, '14px');
 assert.equal(compactSizes.arrowFont, '18px');
 assert(compactSizes.itemHeight >= 44);
 assert.equal(compactSizes.itemFont, '14px');
 assert.equal(compactSizes.iconFont, '20px');
 console.log('Compact account dimensions:', JSON.stringify(compactSizes));
 await page.screenshot({ path: 'tmp-resp/nav-account-open.png' });
 await page.mouse.move(1, 300);
 assert.equal(await root.evaluate(el => el.open), false, 'pointer leave closes');
 await trigger.focus();
 await page.keyboard.press('Enter');
 assert.equal(await root.evaluate(el => el.open), true, 'Enter opens');
 await page.keyboard.press('ArrowDown');
 assert.equal(await links.first().evaluate(el => el === document.activeElement), true);
 await page.keyboard.press('ArrowDown');
 assert.equal(await links.nth(1).evaluate(el => el === document.activeElement), true);
 await page.keyboard.press('Escape');
 assert.equal(await root.evaluate(el => el.open), false);
 assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
 await page.keyboard.press('Space');
 assert.equal(await root.evaluate(el => el.open), true);
 await page.mouse.click(1, 300);
 assert.equal(await root.evaluate(el => el.open), false, 'outside closes');
 await page.emulateMedia({ reducedMotion: 'reduce' });
 assert.equal(await root.locator('.dg-nav-account__chevron').evaluate(el => getComputedStyle(el).transitionDuration), '0s');
 const results = [];
 for (const width of [320, 390, 640, 768, 1024, 1280, 1440]) {
  await page.setViewportSize({ width, height: 900 });
  const result = await root.evaluate(el => ({ display: getComputedStyle(el).display, right: el.getBoundingClientRect().right, overflow: document.documentElement.scrollWidth > innerWidth }));
  assert.equal(result.display, width < 1024 ? 'none' : 'block');
  if (width >= 1024) {
   const sizes = await page.evaluate(() => {
    const account = document.querySelector('[data-dg-nav-account]');
    const trigger = account.querySelector('summary');
    const wishlist = document.querySelector('.dg-nav-actions__link[aria-label="Wishlist"]');
    return { account: account.getBoundingClientRect().height, trigger: trigger.getBoundingClientRect().height, wishlist: wishlist.getBoundingClientRect().height };
   });
   assert.equal(sizes.trigger, sizes.wishlist, `trigger height matches Wishlist at ${width}: ${JSON.stringify(sizes)}`);
   assert.equal(sizes.account, sizes.wishlist, `closed details height matches Wishlist at ${width}`);
   result.heights = sizes;
  }
  const headerFits = await page.locator('.dg-nav-container').evaluate(el => {
   const box = el.getBoundingClientRect();
   return box.left >= 0 && box.right <= innerWidth && el.scrollWidth <= el.clientWidth;
  });
  assert.equal(headerFits, true, `header overflow at ${width}`);
  if (result.overflow) {
   const baseline = await page.evaluate(() => {
    const menu = document.querySelector('[data-dg-nav-account]');
    const previous = menu.style.display;
    menu.style.display = 'none';
    const overflow = document.documentElement.scrollWidth > innerWidth;
    menu.style.display = previous;
    return overflow;
   });
   assert.equal(baseline, true, `new page overflow at ${width}`);
  }
  results.push({ width, ...result });
 }
 await page.setViewportSize({ width: 1024, height: 900 });
 await root.locator('.dg-nav-account__name').evaluate(el => el.textContent = 'SehrLangerKundennameMitVielenBuchstaben');
 await trigger.hover();
 const panelBox = await root.locator('.dg-nav-account__panel').boundingBox();
 assert(panelBox.x >= 0 && panelBox.x + panelBox.width <= 1024);
 await page.setViewportSize({ width: 1440, height: 900 });
 await root.locator('.dg-nav-account__name').evaluate(el => el.textContent = 'Long');
 await page.mouse.move(1, 300);
 await page.screenshot({ path: 'tmp-resp/nav-account-closed.png' });
 const off = render({ DG_TEST_WC: 'off' });
 assert(!off.includes('>Orders<'));
 assert(off.includes('wp-admin/profile.php'));
 assert(render({ DG_TEST_NAME: 'Élodie' }).includes('>É</span>'));
 const hostile = render({ DG_TEST_NAME: '<script>alert(1)</script>' });
 assert(!hostile.includes('<script>'));
 console.log(JSON.stringify({ status: 'PASS', results, php: ['WooCommerce on/off', 'Unicode initial', 'escaped user name'], interaction: ['hover bridge', 'Enter/Space', 'ArrowDown', 'Escape + restore focus', 'outside click', 'reduced motion', 'long name'], pageErrors: errors }, null, 2));
 const touchContext = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true });
 const touchPage = await touchContext.newPage();
 await touchPage.setContent(markup);
 await touchPage.addStyleTag({ content: fs.readFileSync(path.join(theme, 'style.css'), 'utf8') + fs.readFileSync(path.join(theme, 'assets/css/header-nav.css'), 'utf8') });
 await touchPage.addScriptTag({ content: fs.readFileSync(path.join(theme, 'assets/js/nav-account.js'), 'utf8') });
 await touchPage.evaluate(() => document.dispatchEvent(new Event('DOMContentLoaded')));
 await touchPage.locator('summary').tap();
 assert.equal(await touchPage.locator('details').evaluate(el => el.open), true, 'touch opens');
 await touchPage.locator('summary').tap();
 assert.equal(await touchPage.locator('details').evaluate(el => el.open), false, 'touch closes');
 const noJs = await browser.newContext({ javaScriptEnabled: false });
 const noJsPage = await noJs.newPage();
 await noJsPage.setContent(markup);
 await noJsPage.locator('summary').click();
 assert.equal(await noJsPage.locator('details').getAttribute('open'), '', 'native no-JS opens');
 console.log('PASS: touch open/close and no-JS fallback');
 await browser.close();
})().catch(error => { console.error(error); process.exit(1); });

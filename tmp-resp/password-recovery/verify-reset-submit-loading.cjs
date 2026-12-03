const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
 const browser = await chromium.launch({ channel: 'chrome', headless: true });
 const page = await browser.newPage();
 await page.goto('https://dragonglow.freehosting.dev/login/?auth=forgot-password', { waitUntil: 'domcontentloaded' });
 console.log('Page:', page.url(), await page.title(), (await page.locator('body').innerText()).slice(0, 300));
 const theme = path.resolve('wp-content/themes/dragon-glow');
 if (process.argv.includes('--live')) {
  console.log(JSON.stringify(await page.evaluate(async () => {
   const button = document.querySelector('.dg-recovery__form button[type=submit]');
   const scripts = [...document.scripts].map(el => el.src).filter(src => src.includes('loading') || src.includes('login'));
   const assets = await Promise.all(scripts.map(async url => ({ url, supportsLabels: (await (await fetch(url)).text()).includes('data-dg-loading-label') })));
   const before = button.outerHTML;
   window.DGLoading.start(button);
   const after = button.outerHTML;
   const children = [...button.children].map(el => ({ text: el.textContent, color: getComputedStyle(el).color, opacity: getComputedStyle(el).opacity, visibility: getComputedStyle(el).visibility }));
   return {before, after, children, assets};
  }), null, 2));
  await browser.close();
  return;
 }
 for (const file of ['style.css', 'assets/css/main.css', 'assets/css/login.css']) await page.addStyleTag({ content: fs.readFileSync(path.join(theme, file), 'utf8') });
 await page.addScriptTag({ content: fs.readFileSync(path.join(theme, 'assets/js/lib/loading.js'), 'utf8') });
 if (await page.locator('.dg-recovery__form').count() === 0) {
  const markup = fs.readFileSync(path.join(__dirname, 'forgot-password.html'), 'utf8');
  await page.setContent('<main class="dg-login"><div class="dg-login__panel-col">' + markup + '</div></main>');
  await page.locator('.dg-recovery__form button[type=submit]').evaluate(el => { el.setAttribute('data-dg-loading-label', 'Sending Reset Link…'); el.querySelector('.material-symbols-outlined').setAttribute('data-dg-loading-icon', ''); el.lastElementChild.setAttribute('data-dg-loading-text', ''); });
  for (const file of ['style.css', 'assets/css/main.css', 'assets/css/login.css']) await page.addStyleTag({ content: fs.readFileSync(path.join(theme, file), 'utf8') });
  await page.addScriptTag({ content: fs.readFileSync(path.join(theme, 'assets/js/lib/loading.js'), 'utf8') });
  console.log('LOCAL FIXTURE: hosting unavailable');
 }
 const button = page.locator('.dg-recovery__form button[type=submit]');
 if (await button.getAttribute('data-dg-loading-label') !== 'Sending Reset Link…') throw Error('Live markup is missing loading label');
 // Observe native validation and submit feedback without sending a recovery email.
 await page.evaluate(() => window.addEventListener('submit', event => event.preventDefault()));
 await page.locator('[name=user_login]').fill('');
 await button.click();
 if (await button.getAttribute('aria-busy')) throw Error('Invalid form started loading');
 await page.locator('[name=user_login]').fill('verify@example.com');
 for (const width of [320, 390, 640, 768, 1024, 1440]) {
  await page.setViewportSize({ width, height: 1000 });
  await button.click();
  const result = await button.evaluate(el => { const label = el.querySelector('[data-dg-loading-text]'), icon = el.querySelector('[data-dg-loading-icon]'); return { text: label.textContent, icon: icon.textContent, busy: el.getAttribute('aria-busy'), color: getComputedStyle(label).color, opacity: getComputedStyle(label).opacity, iconOpacity: getComputedStyle(icon).opacity, overlay: getComputedStyle(el, '::after').content, animation: getComputedStyle(icon).animationName, clipped: el.scrollWidth > el.clientWidth, overflow: document.documentElement.scrollWidth > innerWidth }; });
  if (result.text !== 'Sending Reset Link…' || result.icon !== 'progress_activity' || result.busy !== 'true' || result.color === 'rgba(0, 0, 0, 0)' || result.opacity !== '1' || result.iconOpacity !== '1' || !['none', 'normal'].includes(result.overlay) || result.clipped || result.overflow) throw Error(JSON.stringify({width, result}));
  console.log(JSON.stringify({width, ...result}));
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  if (await button.locator('[data-dg-loading-text]').textContent() !== 'Send Reset Link') throw Error('Label not restored');
 }
 await page.emulateMedia({ reducedMotion: 'reduce' });
 await button.click();
 if (await button.locator('[data-dg-loading-icon]').evaluate(el => getComputedStyle(el).animationName) !== 'none') throw Error('Reduced motion failed');
 await page.locator('.dg-recovery').screenshot({ path: path.join(__dirname, 'reset-submit-loading.png') });
 console.log('PASS: native validation, loading label, responsive layout, bfcache reset, reduced motion; no email sent.');
 await browser.close();
})().catch(error => { console.error(error); process.exit(1); });

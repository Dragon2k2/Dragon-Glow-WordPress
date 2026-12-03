const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
 const browser = await chromium.launch({ headless: true, channel: 'chrome' });
 const page = await browser.newPage();
 await page.goto('https://dragonglow.freehosting.dev/login/?auth=forgot-password', { waitUntil: 'domcontentloaded' });
 const link = page.locator('.dg-recovery__back-link').first();
 await link.waitFor();
 console.log('LIVE DOM', await link.evaluate(el => ({ html: el.outerHTML, font: getComputedStyle(el).font, background: getComputedStyle(el).backgroundColor, border: getComputedStyle(el).border })));
 const theme = path.resolve('wp-content/themes/dragon-glow');
 await page.addStyleTag({ content: fs.readFileSync(path.join(theme, 'style.css'), 'utf8') });
 await page.addStyleTag({ content: fs.readFileSync(path.join(theme, 'assets/css/login.css'), 'utf8') });
 await link.evaluate(el => { el.classList.add('dg-recovery__back-link--return'); el.setAttribute('data-dg-loading-label', 'Returning to Sign In…'); el.innerHTML = '<span class="material-symbols-outlined dg-recovery__back-icon" aria-hidden="true" data-dg-loading-icon>arrow_back</span><span data-dg-loading-text>Back to Sign In</span>'; });
 await page.addStyleTag({ content: fs.readFileSync(path.join(theme, 'assets/css/main.css'), 'utf8') });
 await page.addScriptTag({ content: fs.readFileSync(path.join(theme, 'assets/js/lib/loading.js'), 'utf8') });
 // Cancel navigation after the delegated loading handler so the busy state can be inspected.
 await page.evaluate(() => window.addEventListener('click', event => { if (event.target.closest('.dg-recovery__back-link--return')) event.preventDefault(); }));
 for (const width of [320, 390, 640, 768, 1024, 1440]) {
  await page.setViewportSize({ width, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await link.scrollIntoViewIfNeeded();
  const metrics = await link.evaluate(el => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return { height: r.height, width: r.width, fontSize: s.fontSize, fontStyle: s.fontStyle, background: s.backgroundColor, border: s.border, transition: s.transitionDuration, overflow: document.documentElement.scrollWidth > innerWidth }; });
  if (metrics.height < 44 || metrics.overflow || metrics.fontStyle !== 'normal') throw Error(JSON.stringify({ width, metrics }));
  await link.focus();
  const focus = await link.evaluate(el => getComputedStyle(el).outlineStyle);
  if (focus === 'none') throw Error('Missing focus ring');
  await link.hover();
  await link.click();
  const busy = await link.evaluate(el => ({ text: el.querySelector('[data-dg-loading-text]').textContent, icon: el.querySelector('[data-dg-loading-icon]').textContent, aria: el.getAttribute('aria-busy'), width: el.getBoundingClientRect().width, overflow: document.documentElement.scrollWidth > innerWidth, animation: getComputedStyle(el.querySelector('[data-dg-loading-icon]')).animationName, color: getComputedStyle(el.querySelector('[data-dg-loading-text]')).color }));
  if (busy.text !== 'Returning to Sign In…' || busy.icon !== 'progress_activity' || busy.aria !== 'true' || busy.overflow || busy.animation !== 'none' || busy.color === 'rgba(0, 0, 0, 0)') throw Error(JSON.stringify(busy));
  await link.click({ force: true });
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  if (await link.getAttribute('aria-busy') || await link.locator('[data-dg-loading-text]').textContent() !== 'Back to Sign In') throw Error('Restore failed');
  console.log(JSON.stringify({ viewport: width, ...metrics, focus, busy }));
 }
 await page.emulateMedia({ reducedMotion: 'no-preference' });
 await link.click();
 const animation = await link.locator('[data-dg-loading-icon]').evaluate(el => getComputedStyle(el).animationName);
 if (animation !== 'dg-loading-link-spin') throw Error('Spinner animation missing: ' + animation);
 console.log('Normal motion spinner:', animation);
 await page.locator('.dg-recovery').screenshot({ path: path.join(__dirname, 'back-link-loading.png') });
 await page.evaluate(() => window.DGLoading.stop(document.querySelector('.dg-recovery__back-link--return')));
 await page.mouse.move(0, 0);
 await link.evaluate(el => el.blur());
 await page.locator('.dg-recovery').screenshot({ path: path.join(__dirname, 'back-link-after.png') });
 await browser.close();
})().catch(error => { console.error(error); process.exit(1); });

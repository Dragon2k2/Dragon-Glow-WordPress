const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const root = path.resolve(__dirname, '../wp-content/themes/dragon-glow');
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  const page = await browser.newPage();
  await page.goto('https://dragonglow.freehosting.dev/', { waitUntil: 'load' });
  await page.addStyleTag({ content: fs.readFileSync(path.join(root, 'style.css'), 'utf8') });
  await page.addStyleTag({ content: fs.readFileSync(path.join(root, 'assets/css/header-nav.css'), 'utf8') });
  const template = fs.readFileSync(path.join(root, 'template-parts/global/header-nav.php'), 'utf8');
  let links = template.slice(template.indexOf('<div class="dg-nav-actions'), template.indexOf('<?php\n\t\t\t/* Combined'));
  links = links.replace(/<\?php echo dg_render_wishlist_count_badge[^?]*\?>/, '<span class="dg-wishlist-count absolute -top-1 -right-1 bg-primary text-on-primary text-[10px] font-bold min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center hidden">0</span>');
  links = links.replace(/<\?php echo dg_render_cart_count_badge[^?]*\?>/, '<span class="dg-cart-count absolute -top-1 -right-1 bg-primary text-on-primary text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">1</span>');
  links = links.replace(/<\?php[\s\S]*?\?>/g, '');
  await page.evaluate(html => {
    document.querySelector('.header-nav').classList.add('header-nav--logged-in');
    document.querySelector('.dg-nav-auth-group').outerHTML = html + '<button class="dg-nav-toggle lg:hidden p-2 text-primary relative" aria-label="Menu"><span class="material-symbols-outlined">menu</span></button></div>';
  }, links);
  const results = [];
  for (const width of [390, 640, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(250);
    const result = await page.evaluate(() => ({
      width: innerWidth,
      overflow: document.querySelector('.header-nav').scrollWidth > innerWidth,
      links: [...document.querySelectorAll('.dg-nav-actions__link')].map(el => {
        const s = getComputedStyle(el), r = el.getBoundingClientRect();
        return { display: s.display, width: r.width, height: r.height, border: s.borderWidth, color: s.borderColor, radius: s.borderRadius, within: r.right <= innerWidth };
      }),
      hiddenWishlist: getComputedStyle(document.querySelector('.dg-wishlist-count')).display,
      cartVisible: getComputedStyle(document.querySelector('.dg-cart-count')).display !== 'none'
    }));
    if (result.links.length !== 3 || result.hiddenWishlist !== 'none' || result.links.some(l => width < 1024 ? l.display !== 'none' : l.width !== 44 || l.height !== 44 || l.border !== '1px' || l.radius !== '10px' || !l.within)) throw Error(JSON.stringify(result));
    results.push(result);
  }
  await page.locator('.dg-nav-actions__link').first().focus();
  const focus = await page.locator('.dg-nav-actions__link').first().evaluate(el => ({ visible: el.matches(':focus-visible'), outline: getComputedStyle(el).outlineWidth }));
  if (!focus.visible || focus.outline !== '2px') throw Error('Focus failed: ' + JSON.stringify(focus));
  await page.locator('.dg-nav-actions__link').first().hover();
  await page.waitForTimeout(250);
  const hover = await page.locator('.dg-nav-actions__link').first().evaluate(el => ({border: getComputedStyle(el).borderColor, background: getComputedStyle(el).backgroundColor}));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const transition = await page.locator('.dg-nav-actions__link').first().evaluate(el => getComputedStyle(el).transitionDuration);
  if (transition !== '0s') throw Error('Reduced motion failed');
  await page.locator('.dg-nav-actions__link').first().blur();
  await page.mouse.move(0, 0);
  await page.screenshot({ path: path.join(__dirname, 'nav-action-borders-desktop.png') });
  console.log(JSON.stringify({results, focus, hover, reducedMotion: transition, status: 'PASS'}, null, 2));
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });

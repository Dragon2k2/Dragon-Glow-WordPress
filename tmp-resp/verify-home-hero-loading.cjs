const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');

(async () => {
    const browser = await chromium.launch({ headless: true, channel: 'chrome' });
    const page = await browser.newPage();
    const base = 'https://dragonglow.freehosting.dev/';
    const theme = 'wp-content/themes/dragon-glow/';
    const template = fs.readFileSync(theme + 'template-parts/shop/hero.php', 'utf8');
    const block = template.match(/<a class="dg-shop-hero__story-cta[\s\S]*?<\/a>/)[0];
    const replacement = block
        .replace('<?php echo esc_url( $hero_btn2_url ); ?>', base + 'our-story/')
        .replace("<?php echo esc_attr__( 'Loading…', 'dragon-glow' ); ?>", 'Loading…')
        .replace('<?php echo esc_html( $hero_btn2_text ); ?>', 'Explore Philosophy')
        .replace('<?php echo esc_attr( $hero_btn2_icon ); ?>', 'auto_stories');
    await page.route(base, route => route.fulfill({ contentType: 'text/html', body: '<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>' + replacement + '</body></html>' }));
    // Use local shared assets, including earlier uncommitted project changes.
    await page.route('**/assets/js/lib/loading.js*', route => route.fulfill({ path: theme + 'assets/js/lib/loading.js', contentType: 'application/javascript' }));
    await page.route('**/assets/css/main.css*', route => route.fulfill({ path: theme + 'assets/css/main.css', contentType: 'text/css' }));
    await page.route('**/dragon-glow/style.css*', route => route.fulfill({ path: theme + 'style.css', contentType: 'text/css' }));
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.addStyleTag({ path: theme + 'style.css' });
    await page.addStyleTag({ path: theme + 'assets/css/main.css' });
    await page.addStyleTag({ content: '.dg-shop-hero__story-cta { display:inline-flex; align-items:center; justify-content:center; gap:10px; padding:12px 24px; color:#fff; background:#69502a; border-radius:999px; font:14px sans-serif; }' });
    await page.addStyleTag({ path: theme + 'assets/css/shop.css' });
    await page.addStyleTag({ content: '.dg-shop-hero__story-cta .material-symbols-outlined { font-size:inherit; line-height:1; }' });
    await page.addScriptTag({ path: theme + 'assets/js/lib/loading.js' });
    await page.waitForFunction(() => window.DGLoading);
    const results = [];
    for (const width of [390, 640, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const result = await page.evaluate(() => {
            const link = document.querySelector('.dg-shop-hero__story-cta');
            const icon = link.querySelector('[data-dg-loading-icon]');
            const label = link.querySelector('[data-dg-loading-text]');
            const before = link.getBoundingClientRect();
            const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
            // Observe feedback before preventing native navigation at window level.
            window.addEventListener('click', event => event.preventDefault(), { once: true });
            link.dispatchEvent(click);
            const busy = { label: label.textContent, icon: icon.textContent, animation: getComputedStyle(icon).animationDuration, name: getComputedStyle(icon).animationName, busy: link.getAttribute('aria-busy'), opacity: getComputedStyle(link).opacity, color: getComputedStyle(label).color, width: link.getBoundingClientRect().width, height: link.getBoundingClientRect().height };
            const duplicate = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
            link.dispatchEvent(duplicate);
            window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
            return { viewport: innerWidth, before: { width: before.width, height: before.height }, busy, duplicateBlocked: duplicate.defaultPrevented, restored: label.textContent === 'Explore Philosophy' && getComputedStyle(icon).display === 'none' && !link.hasAttribute('aria-busy') };
        });
        assert.equal(result.busy.label, 'Loading…');
        assert.equal(result.busy.icon, 'progress_activity');
        assert.equal(result.busy.animation, '0.8s');
        assert.equal(result.busy.busy, 'true');
        assert(result.duplicateBlocked && result.restored);
        assert.equal(result.before.height, result.busy.height);
        results.push(result);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const reduced = await page.evaluate(() => {
        const a = document.querySelector('.dg-shop-hero__story-cta');
        window.DGLoading.start(a);
        const animation = getComputedStyle(a.querySelector('[data-dg-loading-icon]')).animationName;
        window.DGLoading.stop(a);
        const modified = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ctrlKey: true });
        window.addEventListener('click', e => e.preventDefault(), { once: true });
        a.dispatchEvent(modified);
        return { animation, modifiedClickIdle: !window.DGLoading.isActive(a) };
    });
    assert.equal(reduced.animation, 'none');
    assert(reduced.modifiedClickIdle);
    await page.route('**/our-story/', route => route.fulfill({ contentType: 'text/html', body: '<title>Shop navigation verified</title>' }));
    await page.locator('.dg-shop-hero__story-cta').click();
    await page.waitForURL('**/our-story/');
    assert.equal(await page.title(), 'Shop navigation verified');
    console.log(JSON.stringify({ results, reduced, navigation: page.url(), status: 'PASS' }, null, 2));
    await browser.close();
})().catch(error => { console.error(error); process.exit(1); });

const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
	const pageErrors = [];
	page.on('pageerror', (error) => pageErrors.push(error.message));
	await page.goto('https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', { waitUntil: 'networkidle', timeout: 60000 });
	await page.locator('#dg-privacy-search').waitFor({ timeout: 10000 });

	const search = page.locator('#dg-privacy-search');
	const sections = page.locator('.dg-privacy-section');
	const tocLinks = page.locator('.dg-privacy-nav-link, .dg-privacy-toc-item');
	assert.equal(await sections.count(), 20);
	assert.equal(await tocLinks.count(), 40);
	assert.equal(await page.locator('.dg-privacy-search-container').evaluate((el) => getComputedStyle(el).display), 'flex');
	assert.equal(await page.locator('.dg-privacy-search-input').evaluate((el) => getComputedStyle(el).fontSize), '16px');

	await search.fill('Delaware');
	await page.waitForFunction(() => document.querySelector('#dg-privacy-search-status').textContent.includes('section'));
	assert.equal(await page.locator('.dg-privacy-section:not([hidden])').count(), 1);
	assert.equal(await page.locator('.dg-privacy-nav-link:not([hidden])').count(), 1);
	assert.equal(await page.locator('.dg-privacy-toc-item:not([hidden])').count(), 1);

	await search.fill('zzzz-no-privacy-match');
	await page.waitForFunction(() => document.querySelector('#dg-privacy-search-status').textContent.includes('No matching'));
	assert.equal(await page.locator('.dg-privacy-section:not([hidden])').count(), 0);
	assert.equal(await page.locator('.dg-privacy-nav-link:not([hidden])').count(), 0);

	await search.fill('');
	await page.waitForFunction(() => document.querySelector('#dg-privacy-search-status').textContent === '');
	assert.equal(await page.locator('.dg-privacy-section:not([hidden])').count(), 20);
	assert.equal(await page.locator('.dg-privacy-nav-link:not([hidden])').count(), 20);
	await page.locator('.dg-privacy-search').screenshot({ path: 'tmp-resp/privacy-search-390.png' });

	for (const width of [320, 390, 640, 768, 1024]) {
		await page.setViewportSize({ width, height: 900 });
		const metrics = await page.evaluate(() => {
			const searchBox = document.querySelector('.dg-privacy-search-container').getBoundingClientRect();
			return { right: searchBox.right, left: searchBox.left, viewport: innerWidth, overflow: searchBox.right - innerWidth };
		});
		assert(metrics.left >= 0 && metrics.right <= width && metrics.overflow <= 0, `layout overflow at ${width}px`);
	}

	await page.emulateMedia({ reducedMotion: 'reduce' });
	assert.equal(await page.locator('.dg-privacy-search-container').evaluate((el) => getComputedStyle(el).transitionDuration), '0s');
	assert.deepEqual(pageErrors, []);
	await browser.close();
	console.log('PASS privacy search: render, filtering, reset, TOC sync, responsive, reduced motion, console');
})().catch((error) => {
	console.error(error);
	process.exit(1);
});

const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage();
	await page.goto('https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', { waitUntil: 'networkidle', timeout: 60000 });
	const input = page.locator('#dg-privacy-search');
	await input.fill('no-match-for-empty-state-test');
	const empty = page.locator('#dg-privacy-search-empty');
	await empty.waitFor({ state: 'visible', timeout: 5000 });
	assert.equal(await empty.locator('.dg-privacy-empty-icon').textContent(), 'search_off');
	assert.equal(new URL(await empty.locator('.dg-privacy-empty-link').getAttribute('href')).pathname, '/contact/');
	for (const width of [320, 390, 640, 768, 1024]) {
		await page.setViewportSize({ width, height: 900 });
		const metrics = await empty.evaluate(el => {
			const r = el.getBoundingClientRect();
			const a = el.querySelector('a');
			return { inside: r.left >= 0 && r.right <= innerWidth, height: a.getBoundingClientRect().height, color: getComputedStyle(a).color };
		});
		assert(metrics.inside && metrics.height >= 44, JSON.stringify({ width, metrics }));
	}
	await page.setViewportSize({ width: 390, height: 900 });
	await empty.screenshot({ path: 'tmp-resp/privacy-empty-390.png' });
	await input.fill('Delaware');
	await empty.waitFor({ state: 'hidden' });
	await input.fill('');
	await page.waitForFunction(() => document.querySelector('#dg-privacy-search-status').textContent === '');
	assert.equal(await empty.isVisible(), false);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	assert.equal(await empty.locator('a').evaluate(el => getComputedStyle(el).transitionDuration), '0s');
	await browser.close();
	console.log('PASS privacy empty state: visible for zero results, hidden for matches/reset, responsive 320/390/640/768/1024, 44px action, reduced motion');
})().catch((error) => { console.error(error); process.exit(1); });

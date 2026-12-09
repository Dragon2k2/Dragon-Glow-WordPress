const { chromium } = require('playwright');
const assert = require('node:assert/strict');

// Functional: the shared clear button must drive the page's own filter, not
// just empty the field. Type a query that matches nothing -> empty state;
// press clear -> empty state gone and every item visible again.
const CASES = [
	{
		name: 'faq',
		url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en',
		input: 'dg-faq-search',
		items: '[data-faq-item]',
		empty: '#dg-faq-empty',
		status: '#dg-faq-search-status',
	},
	{
		name: 'help-center',
		url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en',
		input: 'dg-hc-search',
		items: '[data-hc-item]',
		empty: '#dg-hc-empty',
		status: '#dg-hc-search-status',
	},
	{
		name: 'privacy',
		url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en',
		input: 'dg-privacy-search',
		items: '.dg-privacy-section',
		empty: '#dg-privacy-search-empty',
		status: '#dg-privacy-search-status',
	},
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const page = await browser.newPage();
		const errors = [];
		page.on('pageerror', (e) => errors.push(e.message));

		for (const c of CASES) {
			await page.goto(c.url, { waitUntil: 'networkidle', timeout: 60000 });
			await page.setViewportSize({ width: 390, height: 900 });

			const input = page.locator('#' + c.input);
			const clear = page.locator('#' + c.input + '-clear');
			await input.scrollIntoViewIfNeeded();

			// Baseline: how many items exist in total.
			const total = await page.locator(c.items).count();
			assert.ok(total > 0, `${c.name}: page has items`);

			// Empty field -> nothing hidden.
			let hidden = await page.locator(c.items + '[hidden]').count();
			assert.equal(hidden, 0, `${c.name}: nothing hidden at rest`);

			// Query with no match -> empty state, status reports 0.
			await input.fill('zzzznomatch');
			await page.waitForTimeout(400);
			assert.equal(await page.locator(c.empty).isVisible(), true, `${c.name}: empty state shows`);
			hidden = await page.locator(c.items + '[hidden]').count();
			assert.equal(hidden, total, `${c.name}: all items hidden (${hidden}/${total})`);
			const zeroStatus = await page.locator(c.status).textContent();
			assert.ok(/0/.test(zeroStatus), `${c.name}: status reports 0, got "${zeroStatus}"`);
			assert.equal(await clear.isVisible(), true, `${c.name}: clear visible`);

			// Clear -> empty state gone, everything visible, status wiped.
			await clear.click();
			await page.waitForTimeout(400);
			assert.equal(await page.locator(c.empty).isVisible(), false, `${c.name}: empty state gone`);
			hidden = await page.locator(c.items + '[hidden]').count();
			assert.equal(hidden, 0, `${c.name}: all items restored`);
			const emptyStatus = await page.locator(c.status).textContent();
			assert.equal(emptyStatus.trim(), '', `${c.name}: status cleared, got "${emptyStatus}"`);

			// Real query still filters (guard against over-eager clearing).
			await input.fill('glow');
			await page.waitForTimeout(400);
			const shown = await page.locator(c.items + ':not([hidden])').count();
			assert.ok(shown > 0 && shown < total, `${c.name}: "glow" narrows results (${shown}/${total})`);
			assert.equal(await page.locator(c.empty).isVisible(), false, `${c.name}: no empty state for a real match`);

			console.log('PASS', c.name.padEnd(11), `total ${total}, matched ${shown}, filter + clear + status all correct`);
		}

		assert.deepEqual(errors, [], 'no page errors');
	} finally {
		await browser.close();
	}
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});

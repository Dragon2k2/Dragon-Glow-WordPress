'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, urlFor } = require('./lib/target.cjs');
if (new URL(baseURL).hostname !== 'localhost') throw new Error('Local WordPress only');
(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	try {
		const context = await browser.newContext({ reducedMotion: 'reduce' });
		const page = await context.newPage();
		page.setDefaultTimeout(20000);
		await page.route('**/*', route => {
			const host = new URL(route.request().url()).hostname;
			return host === 'localhost' && route.request().resourceType() !== 'image' ? route.continue() : route.abort();
		});
		const empty = process.argv.includes('--empty');
		if (!empty) await page.goto(urlFor({ path: '/cart/', query: { 'add-to-cart': 89, quantity: 2 } }), { waitUntil: 'domcontentloaded' });
		await page.goto(urlFor({ path: '/product/radiant-sun-shield/' }), { waitUntil: 'domcontentloaded' });
		await page.locator('[data-buy-now]:visible').first().click();
		await page.waitForURL('**/checkout/**', { waitUntil: 'domcontentloaded' });
		const checkoutNames = await page.locator('.dg-review-line').allTextContents().then(lines => lines.join(' '));
		assert.match(checkoutNames, /Radiant Sun Shield/i);
		assert.doesNotMatch(checkoutNames, /Radiant Balance Toner/i);
		await page.goto(urlFor({ path: '/cart/' }), { waitUntil: 'domcontentloaded' });
		const cartNames = await page.locator('main').first().innerText();
		if (empty) assert.equal(await page.locator('.dg-cart-row__select').count(), 0);
		else assert.match(cartNames, /Radiant Balance Toner/i);
		assert.doesNotMatch(cartNames, /Radiant Sun Shield/i);
		console.log('PASS: Buy Now checkout is isolated; leaving checkout restores only the regular cart.');
		await context.close();
	} finally {
		await browser.close();
	}
})().catch(error => { console.error(error); process.exitCode = 1; });

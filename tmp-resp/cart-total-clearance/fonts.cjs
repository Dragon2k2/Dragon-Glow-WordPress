'use strict';

/* Inspect font loading state on local cart. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 1024, height: 900 });
		console.log(await page.evaluate(() => ({
			check32: document.fonts.check('32px "Bodoni Moda"'),
			count: document.fonts.size,
			links: [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.href),
		})));
		await done();
	} finally {
		await browser.close();
	}
}
main().catch((err) => { console.error(err); process.exit(1); });

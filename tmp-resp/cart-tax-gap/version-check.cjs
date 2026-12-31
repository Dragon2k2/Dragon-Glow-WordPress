'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 390, height: 900 });
		console.log(await page.evaluate(() => ({
			cartCss: [...document.querySelectorAll('link')].map((x) => x.href).filter((x) => x.includes('cart.css')),
		})));
		await done();
	} finally {
		await browser.close();
	}
}
main().catch((err) => { console.error(err); process.exit(1); });

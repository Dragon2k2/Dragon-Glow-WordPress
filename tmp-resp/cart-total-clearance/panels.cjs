'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 320, height: 900 });
		const classes = await page.evaluate(() => [...document.querySelectorAll('.dg-glass-panel')].map((p) => p.className));
		console.log(classes);
		await done();
	} finally {
		await browser.close();
	}
}
main().catch((err) => { console.error(err); process.exit(1); });

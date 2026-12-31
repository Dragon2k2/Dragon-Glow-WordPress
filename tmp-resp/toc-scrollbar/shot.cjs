'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, {
			path: '/terms-of-service/', width: 1280, height: 900,
		});
		await page.screenshot({ path: __dirname + '/terms-toc-1280.png' });
		await done();
	} finally {
		await browser.close();
	}
}

main().catch((err) => { console.error(err); process.exit(1); });

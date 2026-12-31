'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		const page = await context.newPage();
		const cdp = await context.newCDPSession(page);
		await cdp.send('Runtime.enable');
		cdp.on('Runtime.executionContextCreated', (e) => {
			if (!e.context.auxData?.isDefault) console.log('CONTEXT', e.context.id, e.context.name, JSON.stringify(e.context.auxData));
		});
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(1500);
		console.log('OPACITY', await page.evaluate(() => getComputedStyle(document.querySelector('[data-sr]')).opacity));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

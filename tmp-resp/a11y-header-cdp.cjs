'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const slug of ['privacy-policy', 'cookie-policy', 'accessibility-statement']) {
			const { page, done } = await openPage(browser, { path: `/${slug}/`, lang: 'en', width: 1280, waitFor: 'main' });
			const cdp = await page.context().newCDPSession(page);
			await cdp.send('Runtime.enable');
			await cdp.send('Log.enable');
			cdp.on('Runtime.exceptionThrown', (e) => console.log(slug, 'EXCEPTION', e.exceptionDetails.text, e.exceptionDetails.exception?.description));
			cdp.on('Runtime.consoleAPICalled', (e) => console.log(slug, 'CONSOLE', e.type, e.args.map((a) => a.value || a.description).join(' ')));
			cdp.on('Log.entryAdded', (e) => console.log(slug, 'LOG', e.entry.level, e.entry.text, e.entry.url));
			await page.reload({ waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(2500);
			const r = await page.evaluate(() => {
				const all = Array.from(document.querySelectorAll('[data-sr]'));
				return { total: all.length, visible: all.filter((e) => +getComputedStyle(e).opacity > 0.9).length, first: all[0]?.className, firstOpacity: all[0] && getComputedStyle(all[0]).opacity };
			});
			console.log('===>', slug, r);
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

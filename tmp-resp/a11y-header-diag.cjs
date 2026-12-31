'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/accessibility-statement/', lang: 'en', width: 1280, waitFor: '.dg-accessibility-header' });
		page.on('request', (r) => { if (r.url().includes('motion') || r.url().includes('accessibility-statement.js')) console.log('REQ', r.resourceType(), r.url()); });
		page.on('response', (r) => { if (r.url().includes('motion') || r.url().includes('accessibility-statement.js')) console.log('RES', r.status(), r.url()); });
		page.on('requestfailed', (r) => console.log('FAIL', r.url(), r.failure()?.errorText));
		page.on('console', (m) => console.log('CONSOLE', m.type(), m.text()));
		page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
		// Re-run module manually to see what happens.
		await page.waitForTimeout(1000);
		const outcome = await page.evaluate(async () => {
			try {
				const mod = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
				return { keys: Object.keys(mod).slice(0, 20), hasInView: typeof mod.inView, hasAnimate: typeof mod.animate };
			} catch (e) {
				return { error: String(e) };
			}
		});
		console.log('OUTCOME', outcome);
		await done();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

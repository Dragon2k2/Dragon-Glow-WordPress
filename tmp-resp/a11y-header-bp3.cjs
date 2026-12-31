'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/accessibility-statement/', lang: 'en', width: 1280, waitFor: 'main' });
		const cdp = await page.context().newCDPSession(page);
		await cdp.send('Debugger.enable');
		let sid = null;
		cdp.on('Debugger.scriptParsed', (e) => { if (e.url.includes('accessibility-statement.js')) sid = e.scriptId; });
		await page.reload({ waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(1200);
		await cdp.send('Runtime.enable');
		// Find the isolated world running the module by evaluating a marker from the module script via breakpoint.
		await cdp.send('Debugger.setBreakpoint', { location: { scriptId: sid, lineNumber: 3, columnNumber: 0 } });
		// Force re-execution by navigating with a fresh module URL (cache-busting query allowed on LOCAL only).
		await page.goto('http://localhost/wordpress-6.8.3-vi/wordpress/accessibility-statement/?dg_lang=en&t=' + Date.now(), { waitUntil: 'domcontentloaded' });
		// The breakpoint was on old script id; instead use a script-parsed listener to set it on the new one.
		cdp.on('Debugger.scriptParsed', async (e) => {
			if (!e.url.includes('accessibility-statement.js')) return;
			try {
				await cdp.send('Debugger.setBreakpoint', { location: { scriptId: e.scriptId, lineNumber: 3, columnNumber: 0 } });
			} catch (err) { console.log('bp err', err.message); }
		});
		await page.waitForTimeout(2000);
		await done();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

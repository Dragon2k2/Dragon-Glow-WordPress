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
		await page.waitForTimeout(1000);
		// Observe intersection observer callback invocations on [data-sr] via monkey patch before module executes would be ideal;
		// here we inspect the live observer state via CDP DOMDebugger + Runtime on the module's isolated context.
		const contexts = [];
		cdp.on('Runtime.executionContextCreated', (e) => contexts.push(e.context));
		await cdp.send('Runtime.enable');
		await page.reload({ waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(1000);
		console.log('sid', sid, 'contexts', contexts.map((c) => ({ id: c.id, name: c.name, aux: c.auxData })));
		const res = await cdp.send('Runtime.evaluate', { expression: `(() => { const h=document.querySelector('.dg-accessibility-header'); return [getComputedStyle(h).opacity, h.getAttribute('style'), document.documentElement.className]; })()`, returnByValue: true });
		console.log('state', res.result.value);
		await done();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

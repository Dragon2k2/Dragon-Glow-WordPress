'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/accessibility-statement/', lang: 'en', width: 1280, waitFor: 'main' });
		const cdp = await page.context().newCDPSession(page);
		await cdp.send('Debugger.enable');
		const sources = [];
		cdp.on('Debugger.scriptParsed', (e) => { if (e.url.includes('accessibility-statement.js')) sources.push(e); });
		await page.reload({ waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(800);
		for (const s of sources) {
			const r = await cdp.send('Debugger.getScriptSource', { scriptId: s.scriptId });
			console.log('SOURCE', s.scriptId, JSON.stringify(r.scriptSource));
		}
		await done();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

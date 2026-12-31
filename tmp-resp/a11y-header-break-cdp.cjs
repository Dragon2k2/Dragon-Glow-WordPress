'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const slug of ['privacy-policy', 'cookie-policy', 'accessibility-statement']) {
			const { page, done } = await openPage(browser, { path: `/${slug}/`, lang: 'en', width: 1280, waitFor: '.dg-js' });
			const cdp = await page.context().newCDPSession(page);
			await cdp.send('Debugger.enable');
			await cdp.send('Runtime.enable');
			let hit = null;
			cdp.on('Debugger.scriptParsed', (e) => {
				if (e.url.includes(`${slug}.js`)) {
					cdp.send('Debugger.setBreakpoint', { location: { scriptId: e.scriptId, lineNumber: 3, columnNumber: 0 } }).catch(() => {});
					cdp.send('Debugger.setBreakpoint', { location: { scriptId: e.scriptId, lineNumber: 4, columnNumber: 0 } }).catch(() => {});
				}
			});
			cdp.on('Debugger.paused', async (e) => {
				const cf = e.callFrames?.[0];
				hit = { reason: e.reason, url: cf?.url, line: cf?.location?.lineNumber, fn: cf?.functionName };
				await cdp.send('Debugger.resume').catch(() => {});
			});
			await page.reload({ waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(2000);
			console.log(slug, 'HIT', hit, 'opacity', await page.evaluate(() => getComputedStyle(document.querySelector('[data-sr]')).opacity));
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

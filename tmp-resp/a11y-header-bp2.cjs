'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const [slug, mod] of [['privacy-policy', 'privacy-policy.js'], ['cookie-policy', 'cookie-policy.js'], ['accessibility-statement', 'accessibility-statement.js']]) {
			const { page, done } = await openPage(browser, { path: `/${slug}/`, lang: 'en', width: 1280, waitFor: 'main' });
			const cdp = await page.context().newCDPSession(page);
			await cdp.send('Debugger.enable');
			const parsed = [];
			cdp.on('Debugger.scriptParsed', (e) => parsed.push({ id: e.scriptId, url: e.url, startLine: e.startLine, startColumn: e.startColumn, len: e.length }));
			const paused = [];
			cdp.on('Debugger.paused', (e) => {
				paused.push(e.callFrames?.[0]?.functionName || e.reason);
				cdp.send('Debugger.resume').catch(() => {});
			});
			let target = null;
			cdp.on('Debugger.scriptParsed', (e) => {
				if (e.url.includes(mod)) target = e;
			});
			await page.reload({ waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(1800);
			if (target) {
				await cdp.send('Debugger.setBreakpoint', { location: { scriptId: target.scriptId, lineNumber: 2, columnNumber: 0 } });
				await cdp.send('Debugger.setBreakpoint', { location: { scriptId: target.scriptId, lineNumber: 4, columnNumber: 0 } });
			}
			await page.waitForTimeout(1200);
			console.log(slug, 'paused', paused, 'opacity', await page.evaluate(() => getComputedStyle(document.querySelector('[data-sr]')).opacity), 'target', target && { id: target.scriptId, startLine: target.startLine, len: target.length });
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

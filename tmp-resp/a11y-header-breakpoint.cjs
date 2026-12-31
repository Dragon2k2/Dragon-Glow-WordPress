'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const slug of ['privacy-policy', 'cookie-policy', 'accessibility-statement']) {
			const { page, done } = await openPage(browser, { path: `/${slug}/`, lang: 'en', width: 1280, waitFor: 'main' });
			const cdp = await page.context().newCDPSession(page);
			await cdp.send('Debugger.enable');
			const breakpoints = [];
			cdp.on('Debugger.scriptParsed', async (e) => {
				if (!e.url.includes(`${slug}.js`)) return;
				breakpoints.push(e.scriptId);
				try {
					await cdp.send('Debugger.setBreakpoint', { location: { scriptId: e.scriptId, lineNumber: 3, columnNumber: 0 } });
				} catch (err) { console.log(slug, 'BP ERR', err.message); }
			});
			await page.reload({ waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(2200);
			console.log(slug, 'scripts', breakpoints.length, 'opacity', await page.evaluate(() => getComputedStyle(document.querySelector('[data-sr]')).opacity));
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

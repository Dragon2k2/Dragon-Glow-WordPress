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
			cdp.on('Debugger.scriptParsed', (e) => {
				if (e.url.includes(mod) || e.url.includes('+esm')) parsed.push({ id: e.scriptId, url: e.url, len: e.endLineNumber - e.startLineNumber });
			});
			const exceptions = [];
			cdp.on('Runtime.exceptionThrown', (e) => exceptions.push(e.exceptionDetails.exception?.description || e.exceptionDetails.text));
			await page.reload({ waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(2200);
			const state = await page.evaluate(() => {
				const el = document.querySelector('[data-sr]');
				return { opacity: getComputedStyle(el).opacity, inline: el.getAttribute('style') };
			});
			console.log(slug, state, 'parsed', parsed, 'exceptions', exceptions);
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

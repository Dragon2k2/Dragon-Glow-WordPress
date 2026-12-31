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
			let scriptId = null, url = null;
			cdp.on('Debugger.scriptParsed', (e) => { if (e.url.includes(mod)) { scriptId = e.scriptId; url = e.url; } });
			await page.reload({ waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(1400);
			const before = await page.evaluate(() => getComputedStyle(document.querySelector('[data-sr]')).opacity);
			let evalResult = null;
			if (scriptId) {
				try {
					evalResult = await cdp.send('Debugger.evaluateOnCallFrame', { callFrameId: 'missing', expression: '1' });
				} catch (e) {}
				evalResult = await cdp.send('Runtime.evaluate', { expression: `(() => { const el = document.querySelector('[data-sr]'); return [el.className, getComputedStyle(el).opacity, document.readyState]; })()`, returnByValue: true });
			}
			console.log(slug, 'scriptId', scriptId, 'before', before, 'eval', evalResult?.result?.value);
			if (scriptId && before === '0') {
				// Try evaluating the exact module code in the page's module context via dynamic import of blob.
				const code = await page.evaluate(async (m) => (await fetch(`/wp-content/themes/dragon-glow/assets/js/${m}`)).text(), mod);
				const after = await page.evaluate(async (src) => {
					const blob = new Blob([src], { type: 'text/javascript' });
					const u = URL.createObjectURL(blob);
					try { await import(u); } finally { URL.revokeObjectURL(u); }
					await new Promise((r) => setTimeout(r, 800));
					return getComputedStyle(document.querySelector('[data-sr]')).opacity;
				}, code);
				console.log(slug, 'blob-import opacity', after);
			}
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

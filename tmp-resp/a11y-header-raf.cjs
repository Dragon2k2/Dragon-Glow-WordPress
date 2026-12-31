'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		await context.addInitScript(() => {
			window.__trace = [];
			const OrigRAF = window.requestAnimationFrame;
			window.requestAnimationFrame = function (cb) {
				return OrigRAF.call(window, function (t) {
					try { return cb(t); } catch (e) { window.__trace.push(['RAF THROW', String(e), e && e.stack]); throw e; }
				});
			};
			const OrigWA = window.addEventListener;
			window.addEventListener = function (type, fn, opts) {
				if (type === 'error' || type === 'unhandledrejection') window.__trace.push(['listener', type]);
				return OrigWA.call(this, type, fn, opts);
			};
		});
		const page = await context.newPage();
		page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
		for (const slug of ['privacy-policy', 'cookie-policy', 'accessibility-statement']) {
			await page.goto(urlFor({ path: `/${slug}/`, lang: 'en' }), { waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(1800);
			console.log(slug, JSON.stringify(await page.evaluate(() => ({ trace: window.__trace, opacity: getComputedStyle(document.querySelector('[data-sr]')).opacity }))));
		}
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

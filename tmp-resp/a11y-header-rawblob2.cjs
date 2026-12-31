'use strict';

const fs = require('fs');
const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		await context.addInitScript(() => {
			window.__anim = [];
			const orig = Element.prototype.animate;
			Element.prototype.animate = function (...args) {
				window.__anim.push([this.className || this.tagName, JSON.stringify(args[0]), args[1]]);
				return orig.apply(this, args);
			};
			window.__errors = [];
			window.addEventListener('error', (e) => window.__errors.push(['error', e.message, e.filename, e.lineno]));
			window.addEventListener('unhandledrejection', (e) => window.__errors.push(['rejection', String(e.reason)]));
		});
		const page = await context.newPage();
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(2000);
		console.log('BEFORE', await page.evaluate(() => ({ anim: window.__anim, errors: window.__errors, opacity: getComputedStyle(document.querySelector('[data-sr]')).opacity })));
		const code = fs.readFileSync('wp-content/themes/dragon-glow/assets/js/accessibility-statement.js', 'utf8');
		const res = await page.evaluate(async (src) => {
			const u = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
			await import(u);
			URL.revokeObjectURL(u);
			await new Promise((r) => setTimeout(r, 1000));
			return { anim: window.__anim, errors: window.__errors, opacity: getComputedStyle(document.querySelector('[data-sr]')).opacity };
		}, code);
		console.log('AFTER', JSON.stringify(res, null, 1));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

'use strict';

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
		});
		const page = await context.newPage();
		for (const slug of ['privacy-policy', 'cookie-policy', 'accessibility-statement']) {
			await page.goto(urlFor({ path: `/${slug}/`, lang: 'en' }), { waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(1800);
			console.log(slug, JSON.stringify(await page.evaluate(() => ({
				anim: window.__anim,
				opacity: getComputedStyle(document.querySelector('[data-sr]')).opacity,
			}))));
		}
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

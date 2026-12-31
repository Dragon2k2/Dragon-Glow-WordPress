'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		const page = await context.newPage();
		for (const slug of ['privacy-policy', 'cookie-policy', 'accessibility-statement']) {
			await page.goto(urlFor({ path: `/${slug}/`, lang: 'en' }), { waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(1200);
			const res = await page.evaluate(() => {
				const h = document.querySelector('[data-sr]');
				const cs = getComputedStyle(h);
				return {
					cls: h.className,
					opacity: cs.opacity,
					inline: h.getAttribute('style'),
					containerType: cs.containerType,
					willChange: cs.willChange,
					contain: cs.contain,
					parent: h.parentElement.className,
					parentStyle: h.parentElement.getAttribute('style'),
				};
			});
			console.log(slug, res);
		}
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

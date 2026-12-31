'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		const page = await context.newPage();
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		const res = await page.evaluate(async () => {
			const { inView, animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			const el = document.querySelector('.dg-accessibility-header');
			let c = null;
			inView('.dg-accessibility [data-sr]', (element) => {
				c = animate(element, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
			}, { amount: 0.2 });
			await new Promise((r) => setTimeout(r, 800));
			const frozen = { opacity: getComputedStyle(el).opacity, inline: el.getAttribute('style'), waapi: el.getAnimations().length };
			// Now manually flush Motion's frame loop by forcing a rAF from page context.
			await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
			await new Promise((r) => setTimeout(r, 300));
			return { frozen, after: { opacity: getComputedStyle(el).opacity, inline: el.getAttribute('style'), waapi: el.getAnimations().length }, cAnims: c && c.animations.length };
		});
		console.log('RESULT', res);
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

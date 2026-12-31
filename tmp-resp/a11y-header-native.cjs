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
			await new Promise((r) => setTimeout(r, 400));
			const a = c.animations[0];
			const before = { state: a.state, currentTime: a.currentTime, opacity: getComputedStyle(el).opacity, inline: el.getAttribute('style'), options: a.options };
			// Force WAAPI to play directly on the element (bypass Motion driver).
			const native = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, fill: 'both' });
			await new Promise((r) => setTimeout(r, 700));
			return { before, nativeState: native.playState, afterOpacity: getComputedStyle(el).opacity, afterInline: el.getAttribute('style'), beforeOpacityStill: getComputedStyle(el).opacity };
		});
		console.log('RESULT', JSON.stringify(res, null, 1));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

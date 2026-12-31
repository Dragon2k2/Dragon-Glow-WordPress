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
			const { animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			const el = document.querySelector('[data-sr]');
			const c = animate(el, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
			const a = c.animations[0];
			const getEase = a.options.ease;
			// Inspect Motion's easing function by checking its internal easing resolver result.
			const el2 = document.createElement('div');
			document.body.appendChild(el2);
			const c2 = animate(el2, { opacity: [0, 1] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
			await new Promise((r) => setTimeout(r, 300));
			return {
				elOpacity: getComputedStyle(el).opacity,
				elInline: el.getAttribute('style'),
				el2Opacity: getComputedStyle(el2).opacity,
				el2Inline: el2.getAttribute('style'),
				a1State: a.state, a1ct: a.currentTime,
				a2State: c2.animations[0].state, a2ct: c2.animations[0].currentTime,
			};
		});
		console.log('RESULT', res);
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

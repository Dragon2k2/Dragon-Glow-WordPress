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
			await new Promise((r) => setTimeout(r, 500));
			const t500 = { opacity: getComputedStyle(el).opacity, inline: el.getAttribute('style'), waapi: el.getAnimations().length };
			// Patch Element.prototype.animate and call c.animations[0].play() to see if WAAPI is stalled.
			const anims = c.animations.map((a) => a);
			return { t500, anims: anims.map((a) => ({ ctor: a?.constructor?.name, keys: a && Object.keys(a), play: typeof a?.play, currentTime: a?.currentTime, playState: a?.playState })) };
		});
		console.log('RESULT', JSON.stringify(res, null, 1));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

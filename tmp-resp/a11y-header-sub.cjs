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
			const el = document.querySelector('[data-sr]');
			let controls = null;
			inView(el, (e) => { controls = animate(e, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] }); }, { amount: 0.2 });
			await new Promise((r) => setTimeout(r, 400));
			const a = controls.animations[0];
			const orig = a.options.motionValue.renderRequest; // check subscription
			window.__anim = { a, el, animate, controls };
			return { hasSub: !!a.options.motionValue.events.renderRequest.subscriptions[0], ct: a.currentTime, inline: el.getAttribute('style') };
		});
		console.log('BEFORE', res);
		const res2 = await page.evaluate(async () => {
			const { a, el, animate } = window.__anim;
			// Trigger Motion's render by creating a second animation on a different element that uses the same driver frame
			const c2 = animate(document.body, { opacity: [1, 1] }, { duration: 0.05 });
			await new Promise((r) => setTimeout(r, 250));
			return { ct: a.currentTime, inline: el.getAttribute('style'), opacity: getComputedStyle(el).opacity };
		});
		console.log('AFTER', res2);
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

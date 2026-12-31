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
			// Patch element.style.setProperty to see if Motion writes anything to it
			const writes = [];
			const origSet = el.style.setProperty.bind(el.style);
			el.style.setProperty = function (k, v) { writes.push([k, v]); return origSet(k, v); };
			// Kick Motion's scheduler by completing the animation via manual tick
			a.currentTime = 600;
			await new Promise((r) => setTimeout(r, 100));
			return { writes, opacity: getComputedStyle(el).opacity, inline: el.getAttribute('style'), ct: a.currentTime };
		});
		console.log('RESULT', res);
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

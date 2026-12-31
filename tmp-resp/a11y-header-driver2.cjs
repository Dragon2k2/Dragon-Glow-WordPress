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
			await new Promise((r) => setTimeout(r, 300));
			const a = controls.animations[0];
			const before = { opacity: getComputedStyle(el).opacity, inline: el.getAttribute('style'), state: a.state, ct: a.currentTime, holdTime: a.holdTime, startTime: a.startTime, hasDriver: !!a.driver };
			// Force Motion's render by calling the internal tick via resume of its driver
			const d = a.driver;
			if (d && typeof d.start === 'function') d.start(() => {});
			await new Promise((r) => setTimeout(r, 200));
			return { before, after: { opacity: getComputedStyle(el).opacity, inline: el.getAttribute('style'), ct: a.currentTime, state: a.state }, driverKeys: d && Object.keys(d) };
		});
		console.log('RESULT', JSON.stringify(res, null, 1));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

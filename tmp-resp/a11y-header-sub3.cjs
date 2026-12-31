'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		const page = await context.newPage();
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(700);
		const res = await page.evaluate(async () => {
			const { inView, animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			const el = document.querySelector('[data-sr]');
			let controls = null;
			inView(el, (e) => { controls = animate(e, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] }); }, { amount: 0.2 });
			await new Promise((r) => setTimeout(r, 400));
			const a = controls.animations[0];
			const val = a.options.motionValue;
			const owner = val.owner.current;
			const sub = val.events.renderRequest.subscriptions[0];
			const before = { op: getComputedStyle(el).opacity, inline: el.getAttribute('style'), val: val.current, ct: a.currentTime };
			// Trigger Motion's own renderRequest subscriber with no args (guarded by t == null?)
			sub();
			await new Promise((r) => setTimeout(r, 80));
			return { before, after: { op: getComputedStyle(el).opacity, inline: el.getAttribute('style'), val: val.current, ct: a.currentTime } };
		});
		console.log('RESULT', JSON.stringify(res, null, 1));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

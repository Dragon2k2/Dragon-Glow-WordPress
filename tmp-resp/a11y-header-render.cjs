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
			await new Promise((r) => setTimeout(r, 350));
			const a = controls.animations[0];
			const val = a.options.motionValue;
			const owner = val.owner.current;
			const sub = val.events.renderRequest.subscriptions[0];
			const before = { op: getComputedStyle(el).opacity, inline: el.getAttribute('style'), ct: a.currentTime, ownerRender: owner.renderState.output, subType: typeof sub, subKeys: sub && Object.keys(sub) };
			// Force Motion to render through its own subscription callback with a fake timestamp
			if (typeof sub === 'function') sub(performance.now());
			else if (sub && typeof sub.render === 'function') sub.render(performance.now());
			await new Promise((r) => setTimeout(r, 100));
			return { before, after: { op: getComputedStyle(el).opacity, inline: el.getAttribute('style') } };
		});
		console.log('RESULT', JSON.stringify(res, null, 1));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		await context.addInitScript(() => {
			window.__stylesheets = [];
		});
		const page = await context.newPage();
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		const res = await page.evaluate(async () => {
			const { inView, animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			const el = document.querySelector('[data-sr]');
			// Check if Motion's render function is actually being called by hooking AnimationFrame
			let controls = null;
			inView(el, (e) => { controls = animate(e, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] }); }, { amount: 0.2 });
			await new Promise((r) => setTimeout(r, 400));
			// Check what element Motion is rendering to:
			const val = controls.animations[0].options.motionValue;
			const owner = val.owner.current;
			return {
				sameElement: owner === el,
				ownerTag: owner?.tagName,
				ownerClass: owner?.className,
				elConnected: el.isConnected,
				renderScheduledAt: owner?.renderScheduledAt,
				now: performance.now(),
				inline: el.getAttribute('style'),
				opacity: getComputedStyle(el).opacity,
			};
		});
		console.log('OWNER', res);
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

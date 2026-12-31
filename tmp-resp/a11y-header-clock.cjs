'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		const page = await context.newPage();
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(1000);
		const res = await page.evaluate(async () => {
			const { animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			const el = document.querySelector('[data-sr]');
			const c = animate(el, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
			const a = c.animations[0];
			const val = a.options.motionValue;
			const owner = val.owner.current;
			return {
				op: getComputedStyle(el).opacity, inline: el.getAttribute('style'),
				ct: a.currentTime,
				val: val.current,
				ownerRenderScheduledAt: owner.renderScheduledAt,
				now: performance.now(),
				driverNow: a.driver.now(),
				sub: val.events.renderRequest.subscriptions[0].toString(),
			};
		});
		console.log('RESULT', JSON.stringify(res, null, 1));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

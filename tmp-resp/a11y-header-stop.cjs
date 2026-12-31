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
			let c = null, fired = 0;
			const stop = inView(el, (e) => { fired++; c = animate(e, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] }); }, { amount: 0.2 });
			await new Promise((r) => setTimeout(r, 350));
			const a = c.animations[0];
			const before = { opacity: getComputedStyle(el).opacity, inline: el.getAttribute('style'), ct: a.currentTime, state: a.state, stopped: a.isStopped };
			// Click/tap to force a fresh rendering frame from the browser
			document.body.click();
			await new Promise((r) => setTimeout(r, 250));
			return { fired, before, after: { opacity: getComputedStyle(el).opacity, inline: el.getAttribute('style'), ct: a.currentTime, state: a.state, stopped: a.isStopped } };
		});
		console.log('RESULT', JSON.stringify(res, null, 1));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

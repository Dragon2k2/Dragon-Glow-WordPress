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
			let calls = 0;
			const origRAF = window.requestAnimationFrame;
			window.requestAnimationFrame = function (cb) { calls++; return origRAF.call(window, cb); };
			const c = animate(el, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
			await new Promise((r) => setTimeout(r, 400));
			window.requestAnimationFrame = origRAF;
			const a = c.animations[0];
			return { calls, ct: a.currentTime, state: a.state, opacity: getComputedStyle(el).opacity, inline: el.getAttribute('style'), waapi: el.getAnimations().length };
		});
		console.log('A11Y direct animate', res);
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

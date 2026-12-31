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
			const el = document.querySelector('.dg-accessibility-header');
			const origRAF = window.requestAnimationFrame;
			let rafCalls = 0;
			window.requestAnimationFrame = function (cb) { rafCalls++; return origRAF.call(window, cb); };
			const c = animate(el, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
			await new Promise((r) => setTimeout(r, 100));
			const mid = { rafCalls, inline: el.getAttribute('style'), waapi: el.getAnimations().length };
			await new Promise((r) => setTimeout(r, 800));
			window.requestAnimationFrame = origRAF;
			return { mid, end: { rafCalls, inline: el.getAttribute('style'), opacity: getComputedStyle(el).opacity } };
		});
		console.log('DIRECT animate rAF:', res);
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		const page = await context.newPage();
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(600);
		const res = await page.evaluate(async () => {
			const h = document.querySelector('[data-sr]');
			const before = { op: getComputedStyle(h).opacity, inline: h.getAttribute('style') };
			const { animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			const c = animate(h, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
			await new Promise((r) => setTimeout(r, 200));
			const mid = { op: getComputedStyle(h).opacity, inline: h.getAttribute('style'), waapi: h.getAnimations().length };
			await new Promise((r) => setTimeout(r, 700));
			return { before, mid, end: { op: getComputedStyle(h).opacity, inline: h.getAttribute('style'), waapi: h.getAnimations().length } };
		});
		console.log('RESULT', JSON.stringify(res, null, 1));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		const page = await context.newPage();
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(1500);
		const res = await page.evaluate(async () => {
			const { inView, animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			const el = document.querySelector('[data-sr]');
			let controls = null;
			inView(el, (e) => { controls = animate(e, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] }); }, { amount: 0.2 });
			await new Promise((r) => setTimeout(r, 800));
			return { opacity: getComputedStyle(el).opacity, inline: el.getAttribute('style'), controls: !!controls };
		});
		console.log('ELEMENT inView', res);
		await page.goto(urlFor({ path: '/privacy-policy/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(1500);
		const res2 = await page.evaluate(async () => {
			const { inView, animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			const el = document.querySelector('[data-sr]');
			let controls = null;
			inView(el, (e) => { controls = animate(e, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] }); }, { amount: 0.2 });
			await new Promise((r) => setTimeout(r, 800));
			return { opacity: getComputedStyle(el).opacity, inline: el.getAttribute('style'), controls: !!controls };
		});
		console.log('PRIVACY ELEMENT inView', res2);
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

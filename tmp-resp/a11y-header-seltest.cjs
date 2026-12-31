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
			const sel = '.dg-accessibility [data-sr]';
			let called = 0, animRes = null, animErr = null;
			inView(sel, (element) => { called++; try { animRes = animate(element, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] }); } catch (e) { animErr = String(e); } }, { amount: 0.2 });
			await new Promise((r) => setTimeout(r, 800));
			return { called, animErr, animResType: typeof animRes, animResKeys: animRes && Object.keys(animRes), opacity: getComputedStyle(document.querySelector(sel)).opacity, inline: document.querySelector(sel).getAttribute('style') };
		});
		console.log('EXACT', res);
		await page.goto(urlFor({ path: '/privacy-policy/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		const res2 = await page.evaluate(async () => {
			const { inView, animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			const sel = '.dg-privacy [data-sr]';
			let called = 0, animRes = null, animErr = null;
			inView(sel, (element) => { called++; try { animRes = animate(element, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] }); } catch (e) { animErr = String(e); } }, { amount: 0.2 });
			await new Promise((r) => setTimeout(r, 800));
			return { called, animErr, animResType: typeof animRes, animResKeys: animRes && Object.keys(animRes), opacity: getComputedStyle(document.querySelector(sel)).opacity, inline: document.querySelector(sel).getAttribute('style') };
		});
		console.log('PRIVACY', res2);
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

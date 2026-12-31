'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		const page = await context.newPage();
		page.on('console', (m) => console.log('CONSOLE', m.type(), m.text()));
		page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		const res = await page.evaluate(async () => {
			const { inView, animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			const sel = '.dg-accessibility [data-sr]';
			let called = 0;
			inView(sel, (element) => { called++; return animate(element, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] }); }, { amount: 0.2 });
			await new Promise((r) => setTimeout(r, 1000));
			return { called, opacity: getComputedStyle(document.querySelector(sel)).opacity, inline: document.querySelector(sel).getAttribute('style') };
		});
		console.log('RESULT', res);
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

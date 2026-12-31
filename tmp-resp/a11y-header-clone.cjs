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
			const header = document.querySelector('[data-sr]');
			// Create a fresh clone with same markup inside same parent and animate it with inView(el,...)
			const clone = header.cloneNode(true);
			clone.removeAttribute('id');
			clone.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
			header.parentElement.appendChild(clone);
			let c1 = null, c2 = null;
			inView(clone, (e) => { c1 = animate(e, { opacity: [0, 1], y: [22, 0] }, { duration: 0.4 }); }, { amount: 0.2 });
			inView(header, (e) => { c2 = animate(e, { opacity: [0, 1], y: [22, 0] }, { duration: 0.4 }); }, { amount: 0.2 });
			await new Promise((r) => setTimeout(r, 700));
			return {
				clone: { opacity: getComputedStyle(clone).opacity, inline: clone.getAttribute('style'), ran: !!c1 },
				header: { opacity: getComputedStyle(header).opacity, inline: header.getAttribute('style'), ran: !!c2 },
			};
		});
		console.log('A11Y CLONE', JSON.stringify(res, null, 1));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

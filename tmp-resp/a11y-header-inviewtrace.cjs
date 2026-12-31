'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/accessibility-statement/', lang: 'en', width: 1280, waitFor: 'main' });
		const res = await page.evaluate(async () => {
			const { animate, inView } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			const sel = '.dg-accessibility [data-sr]';
			const el = document.querySelector(sel);
			const log = [];
			const stop = inView(sel, (element) => {
				log.push(['callback fired', getComputedStyle(element).opacity]);
				const controls = animate(element, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
				log.push(['animate returned', Object.keys(controls || {})]);
				setTimeout(() => log.push(['after 700ms', getComputedStyle(element).opacity, element.getAttribute('style')]), 700);
			}, { amount: 0.2 });
			log.push(['inView returned', typeof stop, Object.keys(stop || {})]);
			await new Promise((r) => setTimeout(r, 1000));
			return log;
		});
		console.log(res);
		await done();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

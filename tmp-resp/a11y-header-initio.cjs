'use strict';

const { chromium } = require('playwright');
const { baseURL, urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		await context.addInitScript(() => {
			window.__trace = [];
			const OrigIO = window.IntersectionObserver;
			window.IntersectionObserver = function (cb, opts) {
				window.__trace.push(['IO created', opts && opts.threshold]);
				return new OrigIO(function (entries, obs) {
					window.__trace.push(['IO cb', entries.map((e) => ({ isIntersecting: e.isIntersecting, ratio: e.intersectionRatio, cls: e.target.className }))]);
					return cb(entries, obs);
				}, opts);
			};
			window.IntersectionObserver.prototype = OrigIO.prototype;
		});
		const page = await context.newPage();
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(2500);
		console.log('A11Y', await page.evaluate(() => ({ trace: window.__trace, opacity: getComputedStyle(document.querySelector('[data-sr]')).opacity })));
		await page.goto(urlFor({ path: '/privacy-policy/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(2500);
		console.log('PRIVACY', await page.evaluate(() => ({ trace: window.__trace, opacity: getComputedStyle(document.querySelector('[data-sr]')).opacity })));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

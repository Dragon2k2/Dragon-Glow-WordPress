'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		await context.addInitScript(() => {
			window.__trace = [];
			const OrigIO = window.IntersectionObserver;
			window.IntersectionObserver = function (cb, opts) {
				const id = window.__trace.length;
				window.__trace.push(['IO created', id, opts && opts.threshold]);
				return new OrigIO(function (entries, obs) {
					window.__trace.push(['IO cb', id, entries.map((e) => [e.isIntersecting, e.intersectionRatio, e.target.className])]);
					return cb(entries, obs);
				}, opts);
			};
			window.IntersectionObserver.prototype = OrigIO.prototype;
		});
		const page = await context.newPage();
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		const ret = await page.evaluate(async () => {
			// Patch the live IO prototype: wrap the observer callback of every created instance?
			// Instead call inView directly via Motion import and see whether the callback fires.
			const { inView, animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			const el = document.querySelector('.dg-accessibility-header');
			let cbFired = 0;
			inView(el, () => { cbFired++; animate(el, { opacity: [0, 1] }, { duration: 0.3 }); }, { amount: 0.2 });
			await new Promise((r) => setTimeout(r, 700));
			return { cbFired, opacity: getComputedStyle(el).opacity };
		});
		console.log('DIRECT', ret, 'TRACE', JSON.stringify(await page.evaluate(() => window.__trace)));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

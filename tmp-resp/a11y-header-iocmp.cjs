'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		await context.addInitScript(() => {
			window.__ioCallbacks = [];
			const OrigIO = window.IntersectionObserver;
			window.IntersectionObserver = function (cb, opts) {
				const wrapped = function (entries, obs) {
					window.__ioCallbacks.push({ opts, entries: entries.map((e) => ({ isIntersecting: e.isIntersecting, ratio: e.intersectionRatio, cls: e.target.className })) });
					return cb(entries, obs);
				};
				window.__ioCallbacks.push({ created: true, opts });
				return new OrigIO(wrapped, opts);
			};
			window.IntersectionObserver.prototype = OrigIO.prototype;
		});
		const page = await context.newPage();
		for (const slug of ['privacy-policy', 'accessibility-statement']) {
			await page.goto(urlFor({ path: `/${slug}/`, lang: 'en' }), { waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(2000);
			const out = await page.evaluate(async () => {
				const { inView, animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
				const el = document.querySelector('[data-sr]');
				let n = 0;
				const stop = inView('.dg-accessibility [data-sr], .dg-privacy [data-sr]', (element) => {
					n++;
					animate(element, { opacity: [0, 1] }, { duration: 0.25 });
				}, { amount: 0.2 });
				await new Promise((r) => setTimeout(r, 700));
				return { n, opacity: getComputedStyle(el).opacity, trace: window.__ioCallbacks };
			});
			console.log(slug, JSON.stringify(out, null, 1));
		}
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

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
				const tag = window.__trace.length;
				window.__trace.push(['IO created', tag, opts && opts.threshold]);
				return new OrigIO(function (entries, obs) {
					window.__trace.push(['IO cb', tag, entries.map((e) => ({ isIntersecting: e.isIntersecting, ratio: e.intersectionRatio, cls: e.target.className, top: e.boundingClientRect.top }))]);
					return cb(entries, obs);
				}, opts);
			};
			window.IntersectionObserver.prototype = OrigIO.prototype;
			const OrigAnimate = window.requestAnimationFrame;
		});
		const page = await context.newPage();
		for (const slug of ['privacy-policy', 'cookie-policy', 'accessibility-statement']) {
			await page.goto(urlFor({ path: `/${slug}/`, lang: 'en' }), { waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(2000);
			console.log(slug, JSON.stringify(await page.evaluate(() => ({ trace: window.__trace, opacity: getComputedStyle(document.querySelector('[data-sr]')).opacity })), null, 1));
		}
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

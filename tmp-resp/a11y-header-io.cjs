'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/accessibility-statement/', lang: 'en', width: 1280, waitFor: 'main' });
		await page.evaluate(() => {
			window.__trace = [];
			const OrigIO = window.IntersectionObserver;
			window.IntersectionObserver = function (cb, opts) {
				window.__trace.push(['IO created', opts && opts.threshold]);
				return new OrigIO(function (entries, obs) {
					window.__trace.push(['IO cb', entries.map((e) => ({ isIntersecting: e.isIntersecting, ratio: e.intersectionRatio, tag: e.target.tagName, cls: e.target.className }))]);
					return cb(entries, obs);
				}, opts);
			};
			window.IntersectionObserver.prototype = OrigIO.prototype;
		});
		await page.reload({ waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(2200);
		console.log(await page.evaluate(() => ({ trace: window.__trace, opacity: getComputedStyle(document.querySelector('[data-sr]')).opacity })));
		await done();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

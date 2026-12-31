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
				return new OrigIO(function (entries, obs) {
					window.__trace.push(['IO cb', entries.length, entries[0] && entries[0].isIntersecting, entries[0] && entries[0].intersectionRatio]);
					return cb(entries, obs);
				}, opts);
			};
			window.IntersectionObserver.prototype = OrigIO.prototype;
			window.__patchMotion = async function () {
				const mod = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
				const orig = mod.animate;
				mod.animate = function (...args) {
					window.__trace.push(['animate called', args[0]?.className || String(args[0]), args[1]]);
					try {
						const controls = orig.apply(this, args);
						window.__trace.push(['animate returned', !!controls, Object.keys(controls || {})]);
						return controls;
					} catch (e) { window.__trace.push(['animate THROW', String(e)]); throw e; }
				};
				return typeof mod.animate;
			};
		});
		const page = await context.newPage();
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		await page.evaluate(() => window.__patchMotion());
		await page.waitForTimeout(1800);
		console.log(JSON.stringify(await page.evaluate(() => ({ trace: window.__trace, opacity: getComputedStyle(document.querySelector('[data-sr]')).opacity })), null, 1));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

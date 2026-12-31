'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		await context.addInitScript(() => {
			window.__anim = [];
			const orig = Element.prototype.animate;
			Element.prototype.animate = function (...args) {
				window.__anim.push([this.className || this.tagName, JSON.stringify(args[0]), JSON.stringify(args[1])]);
				return orig.apply(this, args);
			};
			window.__io = [];
			const OrigIO = window.IntersectionObserver;
			window.IntersectionObserver = function (cb, opts) {
				return new OrigIO(function (entries, obs) {
					window.__io.push({ opts, entries: entries.map((e) => ({ isIntersecting: e.isIntersecting, ratio: e.intersectionRatio, cls: e.target.className })) });
					return cb(entries, obs);
				}, opts);
			};
			window.IntersectionObserver.prototype = OrigIO.prototype;
		});
		const page = await context.newPage();
		for (const slug of ['privacy-policy', 'accessibility-statement']) {
			await page.goto(urlFor({ path: `/${slug}/`, lang: 'en' }), { waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(1800);
			const out = await page.evaluate(() => ({
				io: window.__io,
				anim: window.__anim,
				opacity: getComputedStyle(document.querySelector('[data-sr]')).opacity,
				inline: document.querySelector('[data-sr]').getAttribute('style'),
			}));
			console.log(slug, JSON.stringify(out, null, 1));
		}
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

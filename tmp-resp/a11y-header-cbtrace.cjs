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
					const el = entries[0]?.target;
					const before = el ? getComputedStyle(el).opacity : null;
					let ret;
					try { ret = cb(entries, obs); } catch (e) { window.__trace.push(['CB THROW', String(e)]); throw e; }
					window.__trace.push(['CB done', el && el.className, before, el && el.getAttribute('style'), el && getComputedStyle(el).opacity]);
					return ret;
				}, opts);
			};
			window.IntersectionObserver.prototype = OrigIO.prototype;
		});
		const page = await context.newPage();
		for (const slug of ['privacy-policy', 'cookie-policy', 'accessibility-statement']) {
			await page.goto(urlFor({ path: `/${slug}/`, lang: 'en' }), { waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(1800);
			console.log(slug, JSON.stringify(await page.evaluate(() => ({ trace: window.__trace, opacity: getComputedStyle(document.querySelector('[data-sr]')).opacity }))));
		}
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		const page = await context.newPage();
		for (const slug of ['privacy-policy', 'accessibility-statement']) {
			await page.goto(urlFor({ path: `/${slug}/`, lang: 'en' }), { waitUntil: 'domcontentloaded' });
			const res = await page.evaluate(async () => {
				const mod = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
				const { animate, inView } = mod;
				const el = document.querySelector('[data-sr]');
				const orig = animate;
				const spy = function (...args) {
					window.__animateCalls = window.__animateCalls || [];
					window.__animateCalls.push([args[0]?.className, args[1]]);
					return orig.apply(this, args);
				};
				// Can't replace ESM binding, so call inView with our own callback that calls spy.
				let fired = 0;
				inView(el, (e) => { fired++; spy(e, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] }); }, { amount: 0.2 });
				await new Promise((r) => setTimeout(r, 800));
				return { fired, calls: window.__animateCalls, opacity: getComputedStyle(el).opacity, inline: el.getAttribute('style') };
			});
			console.log(slug, res);
		}
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

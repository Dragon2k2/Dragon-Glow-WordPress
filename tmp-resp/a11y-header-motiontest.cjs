'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const slug of ['privacy-policy', 'cookie-policy', 'accessibility-statement']) {
			const { page, done } = await openPage(browser, { path: `/${slug}/`, lang: 'en', width: 1280, waitFor: 'main' });
			const res = await page.evaluate(async (s) => {
				const url = `/wp-content/themes/dragon-glow/assets/js/${s}.js`;
				const code = await (await fetch(url)).text();
				const { animate, inView } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
				const sel = s === 'privacy-policy' ? '.dg-privacy-header[data-sr]' : `.dg-${s === 'cookie-policy' ? 'cookie' : 'accessibility'} [data-sr]`;
				const els = document.querySelectorAll(sel);
				let called = 0;
				const origInView = inView;
				const test = origInView(sel, (el) => { called++; animate(el, { opacity: [0,1], y: [22,0] }, { duration: 0.3 }); }, { amount: 0.2 });
				await new Promise((r) => setTimeout(r, 900));
				return { codeLen: code.length, sel, els: els.length, inViewType: typeof origInView, called, opacity: [...els].map((e) => getComputedStyle(e).opacity), testType: typeof test, stop: test && typeof test.stop };
			}, slug === 'accessibility-statement' ? 'accessibility-statement' : slug);
			console.log(slug, res);
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

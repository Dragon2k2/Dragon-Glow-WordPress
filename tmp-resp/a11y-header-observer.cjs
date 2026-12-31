'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const slug of ['privacy-policy', 'cookie-policy', 'accessibility-statement']) {
			const { page, done } = await openPage(browser, { path: `/${slug}/`, lang: 'en', width: 1280, waitFor: 'main' });
			const res = await page.evaluate(async (s) => {
				const { inView } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
				const sel = s === 'privacy-policy' ? '.dg-privacy-header[data-sr]' : `.dg-${s === 'cookie-policy' ? 'cookie' : 'accessibility'} [data-sr]`;
				const el = document.querySelector(sel);
				const r = el.getBoundingClientRect();
				let fired = 0;
				inView(sel, () => { fired++; }, { amount: 0.2 });
				await new Promise((r2) => setTimeout(r2, 700));
				return { sel, rect: { top: r.top, bottom: r.bottom, h: r.height, w: r.width }, innerHeight, intersectionRatio: Math.min(innerHeight, r.bottom) - Math.max(0, r.top), fired };
			}, slug);
			console.log(slug, res);
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

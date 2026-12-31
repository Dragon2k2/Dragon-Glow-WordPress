'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const slug of ['privacy-policy', 'cookie-policy', 'accessibility-statement']) {
			const { page, done } = await openPage(browser, { path: `/${slug}/`, lang: 'en', width: 1280, waitFor: 'main' });
			const res = await page.evaluate(async (s) => {
				const { animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
				const el = document.querySelector('[data-sr]');
				let err = null, controls = null;
				try {
					controls = animate(el, { opacity: [0, 1], y: [22, 0] }, { duration: 0.3 });
				} catch (e) { err = String(e); }
				await new Promise((r) => setTimeout(r, 500));
				return { err, inline: el.getAttribute('style'), opacity: getComputedStyle(el).opacity, cs: getComputedStyle(el).cssText.slice(0, 400), controls: controls && Object.keys(controls) };
			}, slug);
			console.log(slug, res);
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function waitForVisible(page, label, timeout = 6000) {
	const start = Date.now();
	const samples = [];
	while (Date.now() - start < timeout) {
		const s = await page.evaluate(() => {
			const els = [...document.querySelectorAll('[data-sr]')];
			return els.map((e) => ({ cls: e.className, op: +getComputedStyle(e).opacity, inline: e.getAttribute('style') }));
		});
		samples.push({ t: Date.now() - start, s });
		if (s.every((x) => x.op > 0.95)) return { ok: true, samples: samples.slice(-3) };
		await page.waitForTimeout(100);
	}
	return { ok: false, samples: samples.slice(-3) };
}

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		const page = await context.newPage();
		for (const slug of ['privacy-policy', 'terms-of-service', 'cookie-policy', 'accessibility-statement']) {
			await page.goto(urlFor({ path: `/${slug}/`, lang: 'en' }), { waitUntil: 'domcontentloaded' });
			const r = await waitForVisible(page, slug);
			console.log(slug, r.ok ? 'VISIBLE' : 'HIDDEN', JSON.stringify(r.samples));
		}
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

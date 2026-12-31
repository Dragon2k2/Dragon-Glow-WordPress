'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const slug of ['privacy-policy', 'cookie-policy', 'accessibility-statement']) {
			const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
			const page = await context.newPage();
			await page.goto(urlFor({ path: `/${slug}/`, lang: 'en' }), { waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(1200);
			const res = await page.evaluate(() => {
				const el = document.querySelector('[data-sr]');
				const cs = getComputedStyle(el);
				const anims = el.getAnimations();
				return { op: cs.opacity, inline: el.getAttribute('style'), anims: anims.length, cls: el.className, transform: cs.transform, visibility: cs.visibility, display: cs.display };
			});
			console.log(slug, res);
			await context.close();
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

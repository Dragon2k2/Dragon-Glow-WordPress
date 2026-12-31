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
			await page.waitForTimeout(1200);
			const res = await page.evaluate(async () => {
				const { animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
				const el = document.querySelector('[data-sr]');
				const c = animate(el, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
				await new Promise((r) => setTimeout(r, 150));
				const a = c.animations[0];
				const info = { state: a.state, ct: a.currentTime, driver: a.driver && a.driver.constructor.name, keys: a.driver && Object.keys(a.driver) };
				const t0 = { inline: el.getAttribute('style'), opacity: getComputedStyle(el).opacity, waapi: el.getAnimations().length };
				await new Promise((r) => setTimeout(r, 700));
				return { info, t0, end: { inline: el.getAttribute('style'), opacity: getComputedStyle(el).opacity, waapi: el.getAnimations().length } };
			});
			console.log(slug, JSON.stringify(res, null, 1));
		}
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

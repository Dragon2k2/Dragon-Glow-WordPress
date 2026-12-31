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
				const { animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
				const el = document.querySelector('[data-sr]');
				el.getAnimations().forEach((a) => a.cancel());
				const c = animate(el, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
				await new Promise((r) => setTimeout(r, 200));
				const mid = { inline: el.getAttribute('style'), opacity: getComputedStyle(el).opacity, animations: el.getAnimations().length, info: el.getAnimations().map((a) => ({ state: a.playState, currentTime: a.currentTime, duration: a.effect.getTiming().duration })) };
				await new Promise((r) => setTimeout(r, 700));
				return { mid, end: { inline: el.getAttribute('style'), opacity: getComputedStyle(el).opacity, animations: el.getAnimations().length } };
			});
			console.log(slug, JSON.stringify(res, null, 1));
		}
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

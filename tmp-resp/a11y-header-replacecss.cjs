'use strict';

const fs = require('fs');
const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		const page = await context.newPage();
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		const a = fs.readFileSync('wp-content/themes/dragon-glow/assets/css/accessibility-statement.css', 'utf8');
		const p = fs.readFileSync('wp-content/themes/dragon-glow/assets/css/privacy-policy.css', 'utf8');
		const res = await page.evaluate(async ({ a, p }) => {
			const { inView, animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			const el = document.querySelector('[data-sr]');
			// Remove shipped a11y CSS and replace with privacy CSS (selectors won't match).
			for (const sheet of document.styleSheets) {
				if (sheet.href && sheet.href.includes('accessibility-statement.css')) {
					const owner = sheet.ownerNode;
					owner.textContent = p;
				}
			}
			await new Promise((r) => setTimeout(r, 200));
			const before = getComputedStyle(el).opacity;
			let controls = null;
			inView(el, (e) => { controls = animate(e, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] }); }, { amount: 0.2 });
			await new Promise((r) => setTimeout(r, 800));
			return { before, after: getComputedStyle(el).opacity, inline: el.getAttribute('style'), ct: controls?.animations[0]?.currentTime };
		}, { a, p });
		console.log('REPLACE CSS', res);
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

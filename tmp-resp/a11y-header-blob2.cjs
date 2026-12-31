'use strict';

const fs = require('fs');
const { chromium } = require('playwright');
const { baseURL, urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		const page = await context.newPage();
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		const src = fs.readFileSync('wp-content/themes/dragon-glow/assets/js/accessibility-statement.js', 'utf8');
		const res = await page.evaluate(async (source) => {
			const patched = source.replace(
				/import \{ animate, inView \} from 'https:\/\/cdn\.jsdelivr\.net\/npm\/motion@11\/\+esm';/,
				`const { animate, inView } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
				window.__mod = { animate, inView };`
			);
			const blob = new Blob([patched], { type: 'text/javascript' });
			const u = URL.createObjectURL(blob);
			await import(u);
			URL.revokeObjectURL(u);
			await new Promise((r) => setTimeout(r, 800));
			return {
				patched: patched.slice(0, 260),
				hasMod: !!window.__mod,
				opacity: getComputedStyle(document.querySelector('.dg-accessibility-header')).opacity,
				inline: document.querySelector('.dg-accessibility-header').getAttribute('style'),
			};
		}, src);
		console.log(res);
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

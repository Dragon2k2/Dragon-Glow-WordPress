'use strict';

const fs = require('fs');
const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function run(page, source, label) {
	return page.evaluate(async ({ source, label }) => {
		window.__mods = window.__mods || {};
		const patched = source.replace(
			/import \{ animate, inView \} from 'https:\/\/cdn\.jsdelivr\.net\/npm\/motion@11\/\+esm';/,
			`const { animate, inView } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			window.__mods[${JSON.stringify(label)}] = { animate, inView };`
		);
		const u = URL.createObjectURL(new Blob([patched], { type: 'text/javascript' }));
		await import(u);
		URL.revokeObjectURL(u);
		await new Promise((r) => setTimeout(r, 800));
		return { label, opacity: getComputedStyle(document.querySelector('[data-sr]')).opacity, inline: document.querySelector('[data-sr]').getAttribute('style') };
	}, { source, label });
}

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		const page = await context.newPage();
		page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		for (const slug of ['privacy-policy', 'terms-of-service', 'cookie-policy', 'accessibility-statement']) {
			const src = fs.readFileSync(`wp-content/themes/dragon-glow/assets/js/${slug}.js`, 'utf8');
			console.log(await run(page, src, slug));
		}
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

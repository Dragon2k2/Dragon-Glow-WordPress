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
		const src = fs.readFileSync('tmp-resp/a11y-head.mjs', 'utf8');
		const patched = src.replace(/import \{ animate, inView \} from "[^"]+";/, "const { animate, inView } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');");
		await page.addScriptTag({ content: patched, type: 'module' });
		await page.waitForTimeout(1000);
		console.log('HEAD reveal result', await page.evaluate(() => ({ op: getComputedStyle(document.querySelector('[data-sr]')).opacity, inline: document.querySelector('[data-sr]').getAttribute('style') })));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

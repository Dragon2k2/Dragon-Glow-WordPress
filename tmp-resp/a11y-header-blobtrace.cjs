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
		const code = fs.readFileSync('wp-content/themes/dragon-glow/assets/js/accessibility-statement.js', 'utf8');
		const patched = code.replace(
			"import { animate, inView } from 'https://cdn.jsdelivr.net/npm/motion@11/+esm';",
			`const { animate, inView } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			window.__trace = { before: [], cb: [] };
			const OrigIO = window.IntersectionObserver;
			window.IntersectionObserver = function (cb, opts) {
				return new OrigIO(function (entries, obs) {
					const el = entries[0]?.target;
					window.__trace.before.push([el?.className, el && getComputedStyle(el).opacity, document.documentElement.className]);
					const result = cb(entries, obs);
					window.__trace.cb.push([el?.className, el && getComputedStyle(el).opacity, el?.getAttribute('style'), el?.getAnimations().length]);
					return result;
				}, opts);
			};
			window.IntersectionObserver.prototype = OrigIO.prototype;`
		);
		const res = await page.evaluate(async (src) => {
			const u = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
			await import(u);
			URL.revokeObjectURL(u);
			await new Promise((r) => setTimeout(r, 1200));
			return { trace: window.__trace, finalOpacity: getComputedStyle(document.querySelector('[data-sr]')).opacity };
		}, patched);
		console.log(JSON.stringify(res, null, 1));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

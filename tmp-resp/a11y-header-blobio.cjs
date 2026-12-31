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
			window.__modIO = { animate, inView };
			const OrigIO = window.IntersectionObserver;
			window.IntersectionObserver = function(cb, opts){ window.__modIO.created = (window.__modIO.created||0)+1; return new OrigIO(function(entries,obs){ window.__modIO.cb = (window.__modIO.cb||0)+1; window.__modIO.entries = entries.map(e => [e.isIntersecting, e.intersectionRatio, e.target.className]); return cb(entries, obs); }, opts); };
			window.IntersectionObserver.prototype = OrigIO.prototype;`
		);
		const res = await page.evaluate(async (src) => {
			const u = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
			await import(u);
			URL.revokeObjectURL(u);
			await new Promise((r) => setTimeout(r, 1200));
			return {
				modIO: window.__modIO && { created: window.__modIO.created, cb: window.__modIO.cb, entries: window.__modIO.entries },
				opacity: getComputedStyle(document.querySelector('[data-sr]')).opacity,
				inline: document.querySelector('[data-sr]').getAttribute('style'),
			};
		}, patched);
		console.log(res);
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

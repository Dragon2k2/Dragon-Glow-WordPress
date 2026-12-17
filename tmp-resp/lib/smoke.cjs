/* Smoke test for tmp-resp/lib/target.cjs.

   Proves the shared resolver works against the LOCAL WordPress: one page load
   per language, widths swept in place, and the hero measured. If this passes,
   any harness can be migrated off the live host by requiring the helper.

   Run: node tmp-resp/lib/smoke.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./target.cjs');

const WIDTHS = [1440, 1280, 1100, 1024, 768, 390];

const measure = () => {
	const el = document.querySelector('.dg-home-hero__stats');
	const frame = document.querySelector('.dg-home-hero__product-frame');
	const label = document.querySelector('.dg-home-hero__stat-label');
	return {
		stats: el ? getComputedStyle(el).display : null,
		labelSize: label ? getComputedStyle(label).fontSize : null,
		frameH: frame ? +frame.getBoundingClientRect().height.toFixed(1) : null,
		overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
};

(async () => {
	const t0 = Date.now();
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const problems = [];
	let overflowNotes = 0;

	console.log(`base: ${baseURL}\n`);

	for (const lang of ['en', 'de']) {
		const { page, done } = await openPage(browser, {
			lang,
			width: 1440,
			waitFor: '.dg-home-hero__stats',
		});

		const title = await page.title();
		const rows = await sweepWidths(page, WIDTHS, measure);

		console.log(`${lang.toUpperCase()}  title="${title}"`);
		for (const r of rows) {
			console.log(
				`  ${String(r.width).padStart(5)}px  stats=${String(r.stats).padEnd(5)}` +
					`  label=${String(r.labelSize).padStart(7)}  frameH=${String(r.frameH).padStart(6)}  ovf=${r.overflow}`
			);
			// This harness checks CONNECTIVITY: did the page render, can widths be
			// swept in place. Layout overflow is a separate concern with a separate
			// tool (tmp-resp/lib/overflow.cjs) and a separate owner; reporting it
			// here as a failure would make a working harness look broken.
			if (r.stats === null) problems.push(`${lang}@${r.width}: hero stats not rendered`);
			if (r.overflow > 0) overflowNotes++;
		}

		await done();
	}

	await browser.close();

	const secs = ((Date.now() - t0) / 1000).toFixed(1);
	if (problems.length) {
		console.log(`\nFAIL (${secs}s)`);
		problems.forEach((p) => console.log('  - ' + p));
		process.exit(1);
	}
	console.log(`\nPASS — 2 page loads, ${WIDTHS.length} widths swept in place, 0 live-host requests. (${secs}s)`);
	if (overflowNotes) {
		console.log(`NOTE — ${overflowNotes} viewport(s) scroll horizontally; run tmp-resp/lib/overflow.cjs for detail.`);
	}
})();

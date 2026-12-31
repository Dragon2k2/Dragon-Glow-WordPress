'use strict';

const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('../lib/target.cjs');

const PAGES = [
	'/terms-of-service/',
	'/privacy-policy/',
	'/cookie-policy/',
	'/accessibility-statement/',
];
const WIDTHS = [1024, 1100, 1279, 1280, 1440];

const MEASURE = () => {
	const aside = document.querySelector('.dg-document-toc--desktop');
	const nav = aside && aside.querySelector('.dg-document-toc__nav');
	if (!aside || !nav) return { found: false };
	const cs = getComputedStyle(aside);
	const before = getComputedStyle(aside, '::before');
	return {
		found: true,
		hidden: aside.hidden,
		display: cs.display,
		overflowY: cs.overflowY,
		scrollbarWidth: cs.scrollbarWidth,
		webkitScrollbarDisplay: before.display,
		scrollH: aside.scrollHeight,
		clientH: aside.clientHeight,
		offsetW: aside.offsetWidth,
		clientW: aside.clientWidth,
		links: nav.querySelectorAll('.dg-document-toc__nav-link').length,
		docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let failures = 0;
	const check = (label, ok, detail) => {
		if (!ok) failures++;
		console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  ${detail}`);
	};

	try {
		for (const path of PAGES) {
			const { page, done } = await openPage(browser, { path, width: 1280, height: 900 });
			const ver = await page.evaluate(() => {
				const link = [...document.querySelectorAll('link[rel="stylesheet"]')]
					.map((l) => l.getAttribute('href'))
					.find((h) => h && h.includes('document-toc.css'));
				return link || '(none)';
			});
			check(`${path} document-toc.css version`, ver.includes('ver=1.22.11'), ver);

			const rows = await sweepWidths(page, WIDTHS, MEASURE);
			for (const r of rows) {
				check(
					`${path} @${r.width}`,
					r.found && !r.hidden && r.display === 'block' && r.overflowY === 'auto'
						&& r.scrollbarWidth === 'none' && r.offsetW === r.clientW
						&& r.docOverflow === 0,
					`sb=${r.scrollbarWidth} overflow=${r.overflowY} scroll=${r.scrollH}/${r.clientH} w=${r.offsetW}/${r.clientW} links=${r.links} ovf=${r.docOverflow}`
				);
			}

			// Verify keyboard scrolling still reaches the final link (Terms has 22).
			const scroll = await page.evaluate(() => {
				const aside = document.querySelector('.dg-document-toc--desktop');
				aside.scrollTop = 0;
				const before = aside.scrollTop;
				aside.scrollTop = aside.scrollHeight;
				return { before, after: aside.scrollTop, max: aside.scrollHeight - aside.clientHeight };
			});
			check(`${path} scrollable`, scroll.max === 0 || scroll.after > scroll.before,
				`max=${scroll.max} after=${scroll.after}`);

			await done();
		}

		// Reduced-motion sanity: TOC still visible, scrollbar hidden.
		const { page, done } = await openPage(browser, {
			path: '/terms-of-service/', width: 1280, height: 900, reducedMotion: 'reduce',
		});
		const rm = await page.evaluate(MEASURE);
		check('reduced-motion TOC', rm.scrollbarWidth === 'none' && rm.display === 'block',
			`sb=${rm.scrollbarWidth} display=${rm.display}`);
		await done();
	} finally {
		await browser.close();
	}

	console.log(failures ? `\nFAILED: ${failures}` : '\nALL PASS');
	process.exit(failures ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });

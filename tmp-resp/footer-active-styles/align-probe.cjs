'use strict';

/*
 * Measure footer column heading vs link left edges across widths + languages.
 * Localhost only (tmp-resp/lib/target.cjs).
 */
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('../lib/target.cjs');

const WIDTHS = [320, 390, 640, 768, 1024, 1100, 1280, 1440];

const measure = () => {
	const cols = Array.from(document.querySelectorAll('.footer-main .dg-footer-column'));
	const out = cols.map((col) => {
		const h5 = col.querySelector('h5');
		const ul = col.querySelector('ul');
		const link = col.querySelector('.dg-footer-link');
		const h = h5.getBoundingClientRect();
		const l = link.getBoundingClientRect();
		const cs = getComputedStyle(link);
		const csH = getComputedStyle(h5);
		const range = document.createRange();
		range.selectNodeContents(link);
		const textRect = range.getBoundingClientRect();
		range.detach();
		return {
			heading: h5.textContent.trim(),
			hLeft: +h.left.toFixed(1),
			hPadLeft: csH.paddingLeft,
			ulLeft: +ul.getBoundingClientRect().left.toFixed(1),
			linkLeft: +l.left.toFixed(1),
			linkPadLeft: cs.paddingLeft,
			linkH: +l.height.toFixed(1),
			textLeft: +textRect.left.toFixed(1),
			textRight: +textRect.right.toFixed(1),
			textFits: textRect.right <= l.right + 0.5,
			deltaHeadingVsLink: +(l.left - h.left).toFixed(1),
			deltaHeadingVsText: +(textRect.left - h.left).toFixed(1),
		};
	});
	return { cols: out, docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
};

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		console.log(`base: ${baseURL}\n`);
		for (const lang of ['en', 'de']) {
			const { page, done } = await openPage(browser, { lang, width: 1440, path: '/faq/', height: 900 });
			const rows = await sweepWidths(page, WIDTHS, measure, { settle: 100 });
			console.log(`== ${lang.toUpperCase()} ==`);
			for (const r of rows) {
				const first = r.cols[0];
				const deltas = r.cols.map((c) => `${c.heading}: link-h=${c.deltaHeadingVsLink}, text-h=${c.deltaHeadingVsText}, textLeft=${c.textLeft}, textRight=${c.textRight}`);
				console.log(`  ${String(r.width).padStart(4)}px  ovf=${r.docOverflow}  hLeft=${first.hLeft}  linkPadLeft=${first.linkPadLeft}  linkH=${first.linkH}`);
				deltas.forEach((d) => console.log(`        ${d}`));
			}
			await done();
		}
	} finally {
		await browser.close();
	}
})();

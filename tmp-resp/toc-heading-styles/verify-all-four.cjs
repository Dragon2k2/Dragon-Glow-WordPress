'use strict';

const { chromium } = require('playwright');
const { openPage, sweepWidths } = require('../lib/target.cjs');

const PAGES = [
	'/privacy-policy/',
	'/terms-of-service/',
	'/cookie-policy/',
	'/accessibility-statement/',
];
const EXPECTED_VERSION = '1.22.11';
const WIDTHS = [1024, 1100, 1279, 1280, 1440];

const MEASURE = () => {
	const h = document.querySelector('.dg-document-toc__heading');
	const nav = h && h.closest('.dg-document-toc__nav');
	if (!h || !nav) return { found: false };
	const cs = getComputedStyle(h);
	const hr = h.getBoundingClientRect();
	const nr = nav.getBoundingClientRect();
	const links = [...nav.querySelectorAll('.dg-document-toc__nav-link')];
	return {
		found: true,
		text: h.textContent.trim(),
		color: cs.color,
		fontSize: cs.fontSize,
		fontWeight: cs.fontWeight,
		letterSpacing: cs.letterSpacing,
		textTransform: cs.textTransform,
		borderLeft: cs.borderLeft,
		borderRadius: cs.borderRadius,
		backgroundImage: cs.backgroundImage,
		insideNav: hr.left >= nr.left && hr.right <= nr.right,
		headingBottom: hr.bottom,
		firstLinkTop: links.length ? links[0].getBoundingClientRect().top : Infinity,
		links: links.length,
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
		for (const lang of ['en', 'de']) {
			for (const path of PAGES) {
				const { page, done } = await openPage(browser, { path, lang, width: 1280, height: 900 });
				const ver = await page.evaluate(() =>
					[...document.querySelectorAll('link[rel="stylesheet"]')]
						.map((l) => l.getAttribute('href'))
						.find((h) => h && h.includes('document-toc.css')) || '(none)'
				);
				check(`${lang} ${path} version`, ver.includes('ver=' + EXPECTED_VERSION), ver);

				const rows = await sweepWidths(page, WIDTHS, MEASURE);
				for (const r of rows) {
					const expected = lang === 'de' ? 'Inhaltsverzeichnis' : 'Table of Contents';
					check(
						`${lang} ${path} @${r.width}`,
						r.found && r.text === expected && r.insideNav
							&& r.color === 'rgb(115, 92, 0)'
							&& r.fontSize === '12px' && r.fontWeight === '600'
							&& r.borderLeft === '3px solid rgb(201, 162, 75)'
							&& r.borderRadius === '0px 8px 8px 0px'
							&& r.backgroundImage.startsWith('linear-gradient')
							&& r.firstLinkTop > r.headingBottom
							&& r.docOverflow === 0,
						`text="${r.text}" links=${r.links} gap=${Math.round(r.firstLinkTop - r.headingBottom)} inside=${r.insideNav} ovf=${r.docOverflow}`
					);
				}
				await done();
			}
		}
	} finally {
		await browser.close();
	}

	console.log(failures ? `\nFAILED: ${failures}` : '\nALL PASS');
	process.exit(failures ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });

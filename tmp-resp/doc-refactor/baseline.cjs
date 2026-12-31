'use strict';

/* Capture a DOM/computed-style baseline for the 4 document pages so the
   shared-component refactor can be verified by exact before/after diff. */

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const PAGES = [
	'/privacy-policy/',
	'/terms-of-service/',
	'/cookie-policy/',
	'/accessibility-statement/',
];

const CAPTURE = () => {
	const header = document.querySelector('header[data-sr]');
	const h1 = header && header.querySelector('h1');
	const meta = header && header.querySelector('[class$="-meta"]');
	const intro = header && header.querySelector('[class$="-intro"]');
	const search = header && header.querySelector('[data-dg-doc-search]');
	const section = document.querySelector('[data-dg-filter-item]');
	const secTitle = section && section.querySelector('h2');
	const secNum = secTitle && secTitle.querySelector('span');
	const get = (el, props) => {
		if (!el) return null;
		const cs = getComputedStyle(el);
		const out = { className: el.className, text: el.textContent.replace(/\s+/g, ' ').trim() };
		for (const p of props) out[p] = cs[p];
		return out;
	};
	return {
		header: get(header, ['display', 'fontFamily', 'marginBottom', 'paddingLeft', 'maxWidth', 'containerType']),
		h1: get(h1, ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'lineHeight', 'color', 'margin']),
		meta: get(meta, ['display', 'flexDirection', 'gap', 'fontSize', 'fontWeight', 'color', 'marginBottom']),
		intro: get(intro, ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color', 'maxWidth', 'margin']),
		search: search ? {
			className: search.className,
			attrs: Object.fromEntries([...search.attributes].map((a) => [a.name, a.value])),
			inputId: search.querySelector('input')?.id || null,
		} : null,
		section: get(section, ['paddingTop', 'marginBottom', 'borderTop']),
		secTitle: get(secTitle, ['display', 'alignItems', 'gap', 'minInlineSize', 'fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'lineHeight', 'color', 'margin']),
		secNum: get(secNum, ['flex', 'whiteSpace', 'fontFamily', 'fontSize', 'fontWeight', 'color', 'letterSpacing']),
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const out = {};
	try {
		for (const lang of ['en', 'de']) {
			for (const pathName of PAGES) {
				const { page, done } = await openPage(browser, { path: pathName, lang, width: 1280, height: 900 });
				out[`${lang} ${pathName}`] = await page.evaluate(CAPTURE);
				await done();
			}
		}
	} finally {
		await browser.close();
	}
	const file = path.join(__dirname, 'baseline.json');
	fs.writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
	console.log(`Wrote ${file} (${Object.keys(out).length} cases)`);
}

main().catch((err) => { console.error(err); process.exit(1); });

'use strict';

/* Compare current DOM/computed styles against the pre-refactor baseline.
   Every captured property must be byte-for-byte identical. */

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const BASELINE = JSON.parse(fs.readFileSync(path.join(__dirname, 'baseline.json'), 'utf8'));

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

function diff(a, b, trail = '') {
	const out = [];
	if (a === b) return out;
	if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
		return [`${trail}: ${JSON.stringify(a)} → ${JSON.stringify(b)}`];
	}
	const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
	for (const k of keys) out.push(...diff(a[k], b[k], trail ? `${trail}.${k}` : k));
	return out;
}

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let total = 0;
	try {
		for (const [key, expected] of Object.entries(BASELINE)) {
			const [lang, pathName] = key.split(' ');
			const { page, done } = await openPage(browser, { path: pathName, lang, width: 1280, height: 900 });
			const actual = await page.evaluate(CAPTURE);
			const changes = diff(expected, actual);
			total += changes.length;
			console.log(`${changes.length === 0 ? 'PASS' : 'FAIL'}  ${key}  (${changes.length} diffs)`);
			for (const c of changes) console.log('    ' + c);
			await done();
		}
	} finally {
		await browser.close();
	}
	console.log(total ? `\nTOTAL DIFFS: ${total}` : '\nALL IDENTICAL TO BASELINE');
	process.exit(total ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });

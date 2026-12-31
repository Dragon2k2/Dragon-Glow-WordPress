'use strict';

const assert = require('assert');
const postcss = require('postcss');
const fs = require('fs');
const { chromium } = require('playwright');
const { openPage, sweepWidths, baseURL } = require('./lib/target.cjs');

const WIDTHS = [320, 360, 390, 414, 480, 640, 768, 1024, 1100, 1279, 1280, 1440];

async function main() {
	// Static CSS invariants.
	const cssText = fs.readFileSync('wp-content/themes/dragon-glow/assets/css/cookie-policy.css', 'utf8');
	const root = postcss.parse(cssText);
	const seen = new Set();
	root.walkAtRules('media', (a) => {
		assert(!seen.has(a.params), `duplicate @media prelude: ${a.params}`);
		seen.add(a.params);
	});
	assert.strictEqual((cssText.match(/{/g) || []).length, (cssText.match(/}/g) || []).length, 'unbalanced braces');
	assert(!/[^\r]\n/.test(cssText), 'bare LF found (CRLF expected)');
	const num = root.nodes.find((n) => n.type === 'rule' && n.selector === '.dg-cookie-section-num');
	assert(num.nodes.some((d) => d.prop === 'white-space' && d.value === 'nowrap'));
	assert(num.nodes.some((d) => d.prop === 'flex' && d.value === '0 0 auto'));

	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		let checks = 0;
		for (const lang of ['en', 'de']) {
			const { page, done } = await openPage(browser, {
				path: '/cookie-policy/',
				lang,
				width: 390,
				waitFor: '.dg-cookie-section-num',
			});
			const version = await page.evaluate(() =>
				Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
					.map((l) => l.href)
					.find((h) => h.includes('cookie-policy.css'))
			);
			console.log(lang, 'CSS:', version);
			assert(version.includes('ver=1.22.04'), `stale CSS version: ${version}`);

			const rows = await sweepWidths(page, WIDTHS, () => {
				const sections = Array.from(document.querySelectorAll('.dg-cookie-section'));
				return {
					docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
					sections: sections.map((s) => {
						const num = s.querySelector('.dg-cookie-section-num');
						const title = s.querySelector('.dg-cookie-section-title');
						const n = num.getBoundingClientRect();
						const t = title.getBoundingClientRect();
						const cs = getComputedStyle(num);
						const range = document.createRange();
						range.selectNodeContents(num);
						const rects = Array.from(range.getClientRects()).map((r) => ({ w: +r.width.toFixed(1), h: +r.height.toFixed(1) }));
						// Check the title's own text runs (skip the num span) for overlap / clipping.
						const titleRange = document.createRange();
						titleRange.selectNodeContents(title);
						titleRange.setStartAfter(num);
						const titleRects = Array.from(titleRange.getClientRects()).filter((r) => r.width > 0);
						const lastRect = titleRects[titleRects.length - 1];
						return {
							id: s.id,
							text: num.textContent.trim(),
							lineRects: rects.length,
							rects,
							numW: +n.width.toFixed(1),
							numH: +n.height.toFixed(1),
							numFlex: cs.flex,
							numWS: cs.whiteSpace,
							numLeft: +n.left.toFixed(1),
							numRight: +n.right.toFixed(1),
							titleW: +t.width.toFixed(1),
							titleH: +t.height.toFixed(1),
							titleRight: +t.right.toFixed(1),
							textRight: lastRect ? +lastRect.right.toFixed(1) : null,
							overflowRight: +(n.right - t.right).toFixed(1),
						};
					}),
				};
			});
			let wrapped = 0;
			for (const r of rows) {
				for (const s of r.sections) {
					assert.strictEqual(s.lineRects, 1, `${lang}@${r.width} ${s.text} has ${s.lineRects} line rects`);
					assert.strictEqual(s.numWS, 'nowrap', `${lang}@${r.width} ${s.text} white-space`);
					assert.strictEqual(s.numFlex, '0 0 auto', `${lang}@${r.width} ${s.text} flex`);
					assert(s.overflowRight <= 0.5, `${lang}@${r.width} ${s.text} overflows title box by ${s.overflowRight}px`);
					if (s.lineRects !== 1) wrapped++;
					checks++;
				}
			}
			console.log(lang, `widths=${WIDTHS.length}`, `sections=${rows[0].sections.length}`, 'wrapped=0', 'docOverflow=', rows.map((r) => `${r.width}:${r.docOverflow}`).join(' '));
			await done();

			// Reduced motion: same geometry, instant reveal.
			const rm = await openPage(browser, {
				path: '/cookie-policy/',
				lang,
				width: 390,
				reducedMotion: 'reduce',
				waitFor: '.dg-cookie-section-num',
			});
			const rmRows = await sweepWidths(rm.page, [320, 390, 640], () => ({
				nums: Array.from(document.querySelectorAll('.dg-cookie-section-num')).map((n) => {
					const range = document.createRange();
					range.selectNodeContents(n);
					return range.getClientRects().length;
				}),
			}));
			assert(rmRows.every((row) => row.nums.every((c) => c === 1)), `${lang} reduced-motion wrapped`);
			checks += rmRows.reduce((sum, row) => sum + row.nums.length, 0);
			await rm.done();
		}
		console.log('ALL PASS — checks:', checks, 'target:', baseURL);
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

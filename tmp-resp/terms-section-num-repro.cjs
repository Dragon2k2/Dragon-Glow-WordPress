'use strict';

const assert = require('assert');
const postcss = require('postcss');
const fs = require('fs');
const { chromium } = require('playwright');
const { openPage, sweepWidths, baseURL } = require('./lib/target.cjs');

const WIDTHS = [320, 360, 390, 414, 480, 640, 768, 1024, 1100, 1279, 1280, 1440];
const VERIFY = process.argv.includes('--verify');
const VERSION = '1.22.06';

async function main() {
	if (VERIFY) {
		const cssText = fs.readFileSync('wp-content/themes/dragon-glow/assets/css/terms-of-service.css', 'utf8');
		const root = postcss.parse(cssText);
		const seen = new Set();
		root.walkAtRules('media', (a) => {
			assert(!seen.has(a.params), `duplicate @media prelude: ${a.params}`);
			seen.add(a.params);
		});
		assert.strictEqual((cssText.match(/{/g) || []).length, (cssText.match(/}/g) || []).length, 'unbalanced braces');
		assert(!/[^\r]\n/.test(cssText), 'bare LF found (CRLF expected)');
		const num = root.nodes.find((n) => n.type === 'rule' && n.selector === '.dg-terms-section-num');
		assert(num.nodes.some((d) => d.prop === 'white-space' && d.value === 'nowrap'));
		assert(num.nodes.some((d) => d.prop === 'flex' && d.value === '0 0 auto'));
	}

	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		let checks = 0;
		for (const lang of ['en', 'de']) {
			const { page, done } = await openPage(browser, {
				path: '/terms-of-service/',
				lang,
				width: 390,
				waitFor: '.dg-terms-section-num',
			});
			if (VERIFY) {
				const version = await page.evaluate(() =>
					Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
						.map((l) => l.href)
						.find((h) => h.includes('terms-of-service.css'))
				);
				console.log(lang, 'CSS:', version);
				assert(version.includes(`ver=${VERSION}`), `stale CSS version: ${version}`);
			}
			const rows = await sweepWidths(page, WIDTHS, () => {
				const sections = Array.from(document.querySelectorAll('.dg-terms-section'));
				return {
					docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
					sections: sections.map((s) => {
						const num = s.querySelector('.dg-terms-section-num');
						const title = s.querySelector('.dg-terms-section-title');
						const n = num.getBoundingClientRect();
						const t = title.getBoundingClientRect();
						const cs = getComputedStyle(num);
						const range = document.createRange();
						range.selectNodeContents(num);
						const rects = Array.from(range.getClientRects()).map((r) => ({ w: +r.width.toFixed(1), h: +r.height.toFixed(1) }));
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
							titleW: +t.width.toFixed(1),
							titleH: +t.height.toFixed(1),
							textRight: lastRect ? +lastRect.right.toFixed(1) : null,
							overflowRight: +(n.right - t.right).toFixed(1),
						};
					}),
				};
			});
			for (const r of rows) {
				const bad = r.sections.filter((s) => s.lineRects > 1);
				if (VERIFY) {
					for (const s of r.sections) {
						assert.strictEqual(s.lineRects, 1, `${lang}@${r.width} ${s.text} has ${s.lineRects} line rects`);
						assert.strictEqual(s.numWS, 'nowrap', `${lang}@${r.width} ${s.text} white-space`);
						assert.strictEqual(s.numFlex, '0 0 auto', `${lang}@${r.width} ${s.text} flex`);
						assert(s.overflowRight <= 0.5, `${lang}@${r.width} ${s.text} overflows title box by ${s.overflowRight}px`);
						checks++;
					}
				}
				console.log(lang, r.width, 'sections', r.sections.length, 'wrapped', bad.length, bad.map((b) => `${b.text}:${b.numW}x${b.numH}`).join(' | ') || '-', 'docOverflow', r.docOverflow, 'sample09', JSON.stringify(r.sections.find((x) => x.text === '09') || r.sections[0]));
			}
			await done();

			if (VERIFY) {
				const rm = await openPage(browser, {
					path: '/terms-of-service/',
					lang,
					width: 390,
					reducedMotion: 'reduce',
					waitFor: '.dg-terms-section-num',
				});
				const rmRows = await sweepWidths(rm.page, [320, 390, 640], () => ({
					nums: Array.from(document.querySelectorAll('.dg-terms-section-num')).map((n) => {
						const range = document.createRange();
						range.selectNodeContents(n);
						return range.getClientRects().length;
					}),
				}));
				assert(rmRows.every((row) => row.nums.every((c) => c === 1)), `${lang} reduced-motion wrapped`);
				checks += rmRows.reduce((sum, row) => sum + row.nums.length, 0);
				await rm.done();
			}
		}
		if (VERIFY) console.log('ALL PASS — checks:', checks, 'target:', baseURL);
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

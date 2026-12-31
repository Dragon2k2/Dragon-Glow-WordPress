'use strict';

const { chromium } = require('playwright');
const { openPage, sweepWidths, baseURL } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const lang of ['en', 'de']) {
			const { page, done } = await openPage(browser, {
				path: '/cookie-policy/',
				lang,
				width: 390,
				waitFor: '.dg-cookie-section-num',
			});
			const rows = await sweepWidths(page, [320, 360, 390, 414, 480, 640, 768, 1024, 1280], () => {
				const sections = Array.from(document.querySelectorAll('.dg-cookie-section'));
				return { sections: sections.map((s) => {
					const num = s.querySelector('.dg-cookie-section-num');
					const title = s.querySelector('.dg-cookie-section-title');
					const n = num.getBoundingClientRect();
					const t = title.getBoundingClientRect();
					const cs = getComputedStyle(num);
					const ts = getComputedStyle(title);
					const range = document.createRange();
					range.selectNodeContents(num);
					const rects = Array.from(range.getClientRects()).map((r) => ({ w: +r.width.toFixed(1), h: +r.height.toFixed(1), left: +r.left.toFixed(1), top: +r.top.toFixed(1) }));
					return {
						id: s.id,
						text: num.textContent.trim(),
						numW: +n.width.toFixed(1),
						numH: +n.height.toFixed(1),
						lineRects: rects.length,
						rects,
						numFont: cs.fontSize,
						numWS: cs.whiteSpace,
						numFlex: cs.flex,
						numDisplay: cs.display,
						titleW: +t.width.toFixed(1),
						titleH: +t.height.toFixed(1),
						titleAlign: ts.alignItems,
						titleGap: ts.gap,
						titleFont: ts.fontSize,
					};
				}) };
			});
			console.log('===', lang, baseURL);
			for (const r of rows) {
				const bad = r.sections.filter((x) => x.lineRects > 1 || x.numH > parseFloat(x.numFont) * 1.7);
				console.log(r.width, 'sections', r.sections.length, 'wrapped', bad.length, bad.map((b) => `${b.text}:${b.numW}x${b.numH} rects=${b.lineRects}`).join(' | ') || '-', 'sample', JSON.stringify(r.sections[6] || r.sections[0]));
			}
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

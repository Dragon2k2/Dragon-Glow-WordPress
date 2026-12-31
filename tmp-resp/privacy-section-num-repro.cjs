'use strict';

const { chromium } = require('playwright');
const { openPage, sweepWidths, baseURL } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const lang of ['en', 'de']) {
			const { page, done } = await openPage(browser, {
				path: '/privacy-policy/',
				lang,
				width: 390,
				waitFor: '.dg-privacy-section-num',
			});
			const rows = await sweepWidths(page, [320, 360, 390, 414, 480, 640, 768, 1024, 1280], () => {
				const sections = Array.from(document.querySelectorAll('.dg-privacy-section'));
				return { sections: sections.map((s) => {
					const num = s.querySelector('.dg-privacy-section-num');
					const title = s.querySelector('.dg-privacy-section-title');
					const n = num.getBoundingClientRect();
					const t = title.getBoundingClientRect();
					const cs = getComputedStyle(num);
					const range = document.createRange();
					range.selectNodeContents(num);
					return {
						id: s.id,
						text: num.textContent.trim(),
						lineRects: Array.from(range.getClientRects()).length,
						numW: +n.width.toFixed(1),
						numH: +n.height.toFixed(1),
						numFlex: cs.flex,
						numWS: cs.whiteSpace,
						titleW: +t.width.toFixed(1),
						titleH: +t.height.toFixed(1),
						overflowRight: +(n.right - t.right).toFixed(1),
					};
				}) };
			});
			console.log('===', lang, baseURL);
			for (const r of rows) {
				const bad = r.sections.filter((x) => x.lineRects > 1 || x.numH > 35);
				console.log(r.width, 'sections', r.sections.length, 'wrapped', bad.length, bad.map((b) => `${b.text}:${b.numW}x${b.numH} rects=${b.lineRects}`).join(' | ') || '-', 'sample', JSON.stringify(r.sections.find((x) => x.text === '04') || r.sections[0]));
			}
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });

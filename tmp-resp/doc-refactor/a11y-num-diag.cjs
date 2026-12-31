'use strict';

/* Measure .dg-accessibility-section-num geometry on mobile before fixing. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const SNIFF = () => {
	const nums = [...document.querySelectorAll('.dg-accessibility-section-num')];
	return nums.slice(0, 4).map((el) => {
		const cs = getComputedStyle(el);
		const r = el.getBoundingClientRect();
		const title = el.closest('h2');
		const tr = title && title.getBoundingClientRect();
		const range = document.createRange();
		range.selectNodeContents(el);
		const rects = [...range.getClientRects()].map((x) => ({ w: x.width, h: x.height, x: x.x, y: x.y }));
		return {
			text: el.textContent.trim(),
			box: { w: r.width, h: r.height, x: r.x, y: r.y },
			titleBox: tr && { w: tr.width, h: tr.height, x: tr.x, y: tr.y },
			rects,
			computed: {
				display: cs.display, flex: cs.flex, flexBasis: cs.flexBasis,
				whiteSpace: cs.whiteSpace, width: cs.width, minWidth: cs.minWidth,
				letterSpacing: cs.letterSpacing, fontSize: cs.fontSize,
				fontWeight: cs.fontWeight, lineHeight: cs.lineHeight,
			},
			parent: title && {
				className: title.className,
				display: getComputedStyle(title).display,
				gap: getComputedStyle(title).gap,
				alignItems: getComputedStyle(title).alignItems,
				fontSize: getComputedStyle(title).fontSize,
			},
		};
	});
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const width of [320, 390, 427, 480, 640, 768, 1024, 1280]) {
			for (const lang of ['en', 'de']) {
				const { page, done } = await openPage(browser, { path: '/accessibility-statement/', lang, width, height: 900 });
				const data = await page.evaluate(SNIFF);
				for (const d of data) {
					console.log(`${width}px ${lang} "${d.text}" box ${d.box.w.toFixed(1)}x${d.box.h.toFixed(1)} rects=${d.rects.length} ` +
						`[${d.rects.map((x) => `${x.w.toFixed(1)}x${x.h.toFixed(1)}@${x.x.toFixed(1)}`).join(', ')}] ` +
						`flex=${d.computed.flex} ws=${d.computed.whiteSpace} titleFontSize=${d.parent.fontSize}`);
				}
				await done();
			}
		}
	} finally {
		await browser.close();
	}
}

main().catch((err) => { console.error(err); process.exit(1); });

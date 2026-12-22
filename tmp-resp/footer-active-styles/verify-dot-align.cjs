'use strict';

/*
 * Verify: when the gold dot appears (active / hover / focus-visible), its
 * LEFT edge aligns with the column heading's (h5) left edge AND there is a
 * clear gap between the dot and the label. Localhost only (tmp-resp/lib/target.cjs).
 */
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('../lib/target.cjs');

const WIDTHS = [320, 390, 640, 768, 1024, 1100, 1280, 1440];

const measure = () => {
	const els = Array.from(document.querySelectorAll('.footer-main .dg-footer-link'));
	const px = (v) => {
		const m = /^(-?[\d.]+)px$/.exec((v || '').trim());
		return m ? parseFloat(m[1]) : 0;
	};
	return els.map((link) => {
		const col = link.closest('.dg-footer-column');
		const h5 = col && col.querySelector('h5');
		const h = h5 ? h5.getBoundingClientRect() : null;
		const r = link.getBoundingClientRect();
		const before = getComputedStyle(link, '::before');
		let tx = 0;
		if (before.transform && before.transform !== 'none') {
			const mm = /matrix\(([^)]+)\)/.exec(before.transform);
			if (mm) tx = parseFloat(mm[1].split(',')[4]);
		}
		const dotLeft = r.left + px(before.left) + tx;
		const c = col.getBoundingClientRect();
		return {
			text: link.textContent.trim(),
			isActive: link.getAttribute('aria-current') === 'page',
			hLeft: h ? +h.left.toFixed(1) : null,
			dotLeft: +dotLeft.toFixed(1),
			dotRight: +(dotLeft + px(before.width)).toFixed(1),
			dotOpacity: before.opacity,
			textLeft: +r.left.toFixed(1),
			textRight: +r.right.toFixed(1),
			colRight: +c.right.toFixed(1),
			gapDotToText: +(r.left - (dotLeft + px(before.width))).toFixed(1),
			linkTransform: getComputedStyle(link).transform,
		};
	});
};

function check(cond, label, failures) {
	if (!cond) failures.push(label);
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const failures = [];
	let activeChecks = 0;
	let maxRightOver = 0;
	try {
		console.log(`base: ${baseURL}\n`);
		for (const lang of ['en', 'de']) {
			const { page, done } = await openPage(browser, { lang, width: 1440, path: '/faq/', height: 900 });

			// ---- Active state (FAQ is current page) at every width ----
			const rows = await sweepWidths(page, WIDTHS, measure, { settle: 80 });
			for (const row of rows) {
				if (row.width < 768) continue; // <768 is centred by design
				for (const l of Object.values(row).filter((v) => v && v.isActive)) {
					activeChecks++;
					const tag = `${lang}@${row.width} active "${l.text}"`;
					check(l.dotOpacity === '1', `${tag}: dot opacity ${l.dotOpacity}`, failures);
					check(Math.abs(l.dotLeft - l.hLeft) < 0.5, `${tag}: dotLeft ${l.dotLeft} != hLeft ${l.hLeft}`, failures);
					check(l.gapDotToText >= 6, `${tag}: gap dot→text ${l.gapDotToText}px (< 6px)`, failures);
					check(l.linkTransform === 'matrix(1, 0, 0, 1, 13, 0)', `${tag}: nudge ${l.linkTransform}`, failures);
					const over = l.textRight - l.colRight;
					if (over > maxRightOver) maxRightOver = over;
					if (over > 0) failures.push(`${tag}: label overflows column by ${over.toFixed(1)}px`);
				}
			}

			// ---- Hover a non-active link @1280 ----
			await page.setViewportSize({ width: 1280, height: 900 });
			await page.waitForTimeout(150);
			await page.locator('.footer-main .dg-footer-link:not([aria-current="page"])').first().hover();
			await page.waitForTimeout(500);
			const hovered = await page.evaluate(() => {
				const link = document.querySelector('.footer-main .dg-footer-link:hover');
				if (!link) return null;
				const px = (v) => parseFloat(/^(-?[\d.]+)px$/.exec(v.trim())[1]);
				const h = link.closest('.dg-footer-column').querySelector('h5').getBoundingClientRect();
				const r = link.getBoundingClientRect();
				const before = getComputedStyle(link, '::before');
				const mm = before.transform && before.transform !== 'none' ? /matrix\(([^)]+)\)/.exec(before.transform) : null;
				const tx = mm ? parseFloat(mm[1].split(',')[4]) : 0;
				const dotLeft = r.left + px(before.left) + tx;
				return {
					text: link.textContent.trim(),
					hLeft: +h.left.toFixed(1),
					dotLeft: +dotLeft.toFixed(1),
					dotRight: +(dotLeft + px(before.width)).toFixed(1),
					gapDotToText: +(r.left - (dotLeft + px(before.width))).toFixed(1),
					dotOpacity: before.opacity,
					dotBg: before.backgroundColor,
					linkTransform: getComputedStyle(link).transform,
				};
			});
			console.log(`${lang.toUpperCase()} hover @1280:`, JSON.stringify(hovered));
			if (hovered) {
				check(hovered.dotOpacity === '1', `${lang} hover: dot opacity ${hovered.dotOpacity}`, failures);
				check(Math.abs(hovered.dotLeft - hovered.hLeft) < 0.5, `${lang} hover: dotLeft ${hovered.dotLeft} != hLeft ${hovered.hLeft}`, failures);
				check(hovered.gapDotToText >= 6, `${lang} hover: gap dot→text ${hovered.gapDotToText}px`, failures);
				check(hovered.linkTransform === 'matrix(1, 0, 0, 1, 13, 0)', `${lang} hover: nudge ${hovered.linkTransform}`, failures);
				check(hovered.dotBg === 'rgb(212, 175, 55)', `${lang} hover: dot bg ${hovered.dotBg}`, failures);
			}

			await page.mouse.move(5, 5);
			await page.waitForTimeout(400);
			await done();
		}

		// ---- Reduced motion ----
		{
			const { page, done } = await openPage(browser, { lang: 'en', width: 1280, path: '/faq/', height: 900, reducedMotion: 'reduce' });
			await page.locator('.footer-main .dg-footer-link:not([aria-current="page"])').first().hover();
			await page.waitForTimeout(120);
			const rm = await page.evaluate(() => {
				const link = document.querySelector('.footer-main .dg-footer-link:hover');
				if (!link) return null;
				const px = (v) => parseFloat(/^(-?[\d.]+)px$/.exec(v.trim())[1]);
				const h = link.closest('.dg-footer-column').querySelector('h5').getBoundingClientRect();
				const r = link.getBoundingClientRect();
				const before = getComputedStyle(link, '::before');
				const mm = before.transform && before.transform !== 'none' ? /matrix\(([^)]+)\)/.exec(before.transform) : null;
				const tx = mm ? parseFloat(mm[1].split(',')[4]) : 0;
				const dotLeft = r.left + px(before.left) + tx;
				return {
					hLeft: +h.left.toFixed(1),
					dotLeft: +dotLeft.toFixed(1),
					gapDotToText: +(r.left - (dotLeft + px(before.width))).toFixed(1),
					dotOpacity: before.opacity,
					transition: getComputedStyle(link).transitionDuration,
				};
			});
			console.log('reduced-motion hover @1280:', JSON.stringify(rm));
			if (rm) {
				check(rm.dotOpacity === '1', `rm: dot opacity ${rm.dotOpacity}`, failures);
				check(Math.abs(rm.dotLeft - rm.hLeft) < 0.5, `rm: dotLeft ${rm.dotLeft} != hLeft ${rm.hLeft}`, failures);
				check(rm.gapDotToText >= 6, `rm: gap ${rm.gapDotToText}px`, failures);
				check(rm.transition.startsWith('0s'), `rm: transition ${rm.transition}`, failures);
			}
			await done();
		}
	} finally {
		await browser.close();
	}

	console.log(`max right overflow inside column: ${maxRightOver.toFixed(1)}px (must be <= 0)`);
	if (failures.length) {
		console.log(`\nFAIL (${failures.length})`);
		failures.slice(0, 40).forEach((f) => console.log('  - ' + f));
		process.exit(1);
	}
	console.log(`\nALL PASS — dot aligned with h5, gap to label >= 6px (${activeChecks} active checks + hover + reduced-motion)`);
})();

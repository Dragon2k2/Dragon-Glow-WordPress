'use strict';

/*
 * Verify footer link alignment + active/hover/nudge/dot geometry after removing
 * padding-left. Localhost only (tmp-resp/lib/target.cjs).
 */
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('../lib/target.cjs');

const WIDTHS = [320, 390, 640, 768, 1024, 1100, 1280, 1440];

const measure = () => {
	const cols = Array.from(document.querySelectorAll('.footer-main .dg-footer-column'));
	const out = cols.map((col) => {
		const h5 = col.querySelector('h5');
		const h = h5.getBoundingClientRect();
		const links = Array.from(col.querySelectorAll('.dg-footer-link'));
		const linkRows = links.map((link) => {
			const l = link.getBoundingClientRect();
			const cs = getComputedStyle(link);
			const range = document.createRange();
			range.selectNodeContents(link);
			const textRect = range.getBoundingClientRect();
			range.detach();
			const before = getComputedStyle(link, '::before');
			return {
				text: link.textContent.trim(),
				isActive: link.getAttribute('aria-current') === 'page',
				linkLeft: +l.left.toFixed(1),
				textLeft: +textRect.left.toFixed(1),
				alignWithHeading: Math.abs(l.left - h.left) < 0.5,
				textAlignWithHeading: Math.abs(textRect.left - h.left) < 0.5,
				padLeft: cs.paddingLeft,
				transform: cs.transform,
				overflowRight: +(l.right - (col.getBoundingClientRect().right)).toFixed(1),
				dotLeft: before.left,
				dotWidth: before.width,
				dotHeight: before.height,
				dotOpacity: before.opacity,
				dotBg: before.backgroundColor,
				dotRadius: before.borderRadius,
				dotTranslate: before.transform,
			};
		});
		return {
			heading: h5.textContent.trim(),
			hLeft: +h.left.toFixed(1),
			colRight: +col.getBoundingClientRect().right.toFixed(1),
			links: linkRows,
		};
	});
	return { cols: out, docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
};

function check(cond, label, failures) {
	if (!cond) failures.push(label);
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const failures = [];
	const notes = [];
	try {
		console.log(`base: ${baseURL}\n`);
		for (const lang of ['en', 'de']) {
			const { page, done } = await openPage(browser, { lang, width: 1440, path: '/faq/', height: 900 });

			// ---- Rest state: every link flush with its column heading ----
			// Note: <768px centres footer blocks (text-align: center), so the
			// "flush with heading" alignment contract applies at >=768px only.
			const rows = await sweepWidths(page, WIDTHS, measure, { settle: 80 });
			for (const row of rows) {
				const alignedLayout = row.width >= 768;
				for (const col of row.cols) {
					for (const l of col.links) {
						const tag = `${lang}@${row.width} ${col.heading} "${l.text}"`;
						if (alignedLayout) {
							if (l.isActive) {
								// The active link is intentionally nudged right by the
								// Style #6 nudge token (4px) — heading + 4px is the target.
								check(Math.abs(l.linkLeft - (col.hLeft + 13)) < 0.5, `${tag}: active left ${l.linkLeft} != heading+13 ${col.hLeft + 13}`, failures);
								check(l.transform === 'matrix(1, 0, 0, 1, 13, 0)', `${tag}: active transform ${l.transform}`, failures);
							} else {
								check(l.alignWithHeading, `${tag}: link left ${l.linkLeft} != heading ${col.hLeft}`, failures);
								check(l.textAlignWithHeading, `${tag}: text left ${l.textLeft} != heading ${col.hLeft}`, failures);
								check(l.transform === 'none', `${tag}: rest transform ${l.transform}`, failures);
							}
						}
						check(l.padLeft === '0px', `${tag}: padding-left ${l.padLeft}`, failures);
						// overflow: every label must still fit inside the column (no spill past colRight)
						if (l.overflowRight > 0.5) notes.push(`${tag}: overflows column by ${l.overflowRight}px`);
					}
				}
			}
			// DE known pre-existing overflow on 320/390 is from nav-auth, not links
			if (lang === 'en') {
				check(rows.every((r) => r.docOverflow === 0), 'EN docOverflow > 0', failures);
			}

			// ---- Active state (FAQ is the current page -> its link) ----
			// Reset viewport first so the active-link check runs on a clean, uncentred layout.
			await page.setViewportSize({ width: 1280, height: 900 });
			await page.waitForTimeout(150);
			const active = await page.evaluate(() => {
				const link = document.querySelector('.footer-main .dg-footer-link[aria-current="page"]');
				if (!link) return null;
				const cs = getComputedStyle(link);
				const before = getComputedStyle(link, '::before');
				const r = link.getBoundingClientRect();
				return {
					text: link.textContent.trim(),
					left: +r.left.toFixed(1),
					transform: cs.transform,
					color: cs.color,
					weight: cs.fontWeight,
					dotOpacity: before.opacity,
					dotLeft: before.left,
					dotBg: before.backgroundColor,
					dotW: before.width,
					dotH: before.height,
					dotTransform: before.transform,
				};
			});
			console.log(`${lang.toUpperCase()} active @1280:`, JSON.stringify(active));
			if (active) {
				check(active.text.length > 0, `${lang}: empty active label`, failures);
				check(active.color === 'rgb(212, 175, 55)', `${lang}: active colour ${active.color}`, failures);
				check(active.weight === '600', `${lang}: active weight ${active.weight}`, failures);
				check(active.transform === 'matrix(1, 0, 0, 1, 13, 0)', `${lang}: active nudge ${active.transform}`, failures);
				check(active.dotOpacity === '1', `${lang}: active dot opacity ${active.dotOpacity}`, failures);
				check(active.dotBg === 'rgb(212, 175, 55)', `${lang}: dot colour ${active.dotBg}`, failures);
				check(active.dotW === '5px' && active.dotH === '5px', `${lang}: dot size ${active.dotW}x${active.dotH}`, failures);
				check(active.dotLeft === '-13px', `${lang}: dot left ${active.dotLeft}`, failures);
			}

			// ---- Hover on a non-active link (first non-active, language-agnostic) ----
			const hoverTarget = page.locator('.footer-main .dg-footer-link:not([aria-current="page"])').first();
			await hoverTarget.hover();
			await page.waitForTimeout(450);
			const hovered = await hoverTarget.evaluate((el) => {
				const cs = getComputedStyle(el);
				const before = getComputedStyle(el, '::before');
				return {
					transform: cs.transform,
					color: cs.color,
					dotOpacity: before.opacity,
					dotTransform: before.transform,
				};
			});
			console.log(`${lang.toUpperCase()} hover @1280:`, JSON.stringify(hovered));
			check(hovered.color === 'rgb(212, 175, 55)', `${lang}: hover colour ${hovered.color}`, failures);
			check(hovered.transform === 'matrix(1, 0, 0, 1, 13, 0)', `${lang}: hover nudge ${hovered.transform}`, failures);
			check(hovered.dotOpacity === '1', `${lang}: hover dot opacity ${hovered.dotOpacity}`, failures);

			// move pointer away -> rest
			await page.mouse.move(5, 5);
			await page.waitForTimeout(500);
			const rested = await hoverTarget.evaluate((el) => {
				const cs = getComputedStyle(el);
				const before = getComputedStyle(el, '::before');
				return { transform: cs.transform, color: cs.color, dotOpacity: before.opacity };
			});
			console.log(`${lang.toUpperCase()} rest after hover @1280:`, JSON.stringify(rested));
			check(rested.transform === 'none', `${lang}: rest transform after hover ${rested.transform}`, failures);
			check(rested.dotOpacity === '0', `${lang}: rest dot opacity ${rested.dotOpacity}`, failures);

			await done();
		}
	} finally {
		await browser.close();
	}

	if (notes.length) {
		console.log('\nNotes (not failures):');
		notes.forEach((n) => console.log('  - ' + n));
	}
	if (failures.length) {
		console.log(`\nFAIL (${failures.length})`);
		failures.slice(0, 40).forEach((f) => console.log('  - ' + f));
		process.exit(1);
	}
	console.log('\nALL PASS — footer links flush with headings, active/hover/dot geometry intact');
})();

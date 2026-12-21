/* Is the badge actually visible on a light product photo?

   The pill is white at 60% with a white border, so on a pale image it may
   vanish. Measures real pixels: screenshot the badge, then the same region with
   the pill hidden, and compare. Also computes the WCAG contrast of the pill
   against the photo behind it, which is what "can you see the badge" means
   numerically.

   Usage: node tmp-resp/shop-badge/contrast.cjs
*/
'use strict';

const path = require('path');
const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const OUT = __dirname;

/* WCAG relative luminance of an sRGB triple. */
const lum = ([r, g, b]) => {
	const f = (c) => {
		const v = c / 255;
		return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
	};
	return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => {
	const la = lum(a);
	const lb = lum(b);
	return +(((Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)).toFixed(2));
};

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/shop/', width: 1440, waitFor: '.dg-badge-left' });
		page.setDefaultTimeout(20000);
		/* Let the reveal animation settle: measurements on a moving element lie. */
		await page.waitForTimeout(1200);

		const badges = page.locator('.dg-badge-left');
		const n = Math.min(3, await badges.count());
		const rows = [];

		for (let i = 0; i < n; i++) {
			const el = badges.nth(i);
			await el.scrollIntoViewIfNeeded();
			await page.waitForTimeout(400);

			const label = (await el.innerText()).trim();
			const box = await el.boundingBox();
			if (!box) continue;

			const clip = {
				x: Math.round(box.x),
				y: Math.round(box.y),
				width: Math.max(2, Math.round(box.width)),
				height: Math.max(2, Math.round(box.height)),
			};

			/* Sample the pill interior: take a vertical slice well inside the
			   padding, avoiding the glyphs by using the top few rows. */
			const sample = async () => {
				const buf = await page.screenshot({ clip });
				const png = require('playwright/lib/utilsBundle');
				return buf;
			};

			const withPill = await page.screenshot({ clip });

			/* Hide the pill entirely and sample the photo underneath. */
			await el.evaluate((node) => {
				node.dataset.dgHidden = '1';
				node.style.visibility = 'hidden';
			});
			await page.waitForTimeout(120);
			const withoutPill = await page.screenshot({ clip });
			await el.evaluate((node) => {
				node.style.visibility = '';
				delete node.dataset.dgHidden;
			});

			/* Decode both PNGs with sharp (already a repo dev dependency). */
			const sharp = require('sharp');
			const statsOf = async (buf) => {
				const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
				let r = 0, g = 0, b = 0, count = 0;
				for (let p = 0; p < data.length; p += info.channels) {
					r += data[p]; g += data[p + 1]; b += data[p + 2]; count++;
				}
				return [Math.round(r / count), Math.round(g / count), Math.round(b / count)];
			};

			const pill = await statsOf(withPill);
			const photo = await statsOf(withoutPill);

			rows.push({ idx: i + 1, label, pill, photo, contrast: ratio(pill, photo) });
			await page.screenshot({ path: path.join(OUT, `badge-${i + 1}-with.png`), clip });
		}

		console.log('\nbadge fill vs the photo behind it (WCAG 1.4.11 wants >= 3.0 for a\nUI boundary that carries meaning; below ~1.5 it is effectively invisible):\n');
		for (const r of rows) {
			const verdict = r.contrast >= 3 ? 'VISIBLE' : r.contrast >= 1.5 ? 'weak' : 'INVISIBLE';
			console.log(`  #${r.idx} "${r.label}"  pill=rgb(${r.pill})  photo=rgb(${r.photo})  contrast=${r.contrast}  → ${verdict}`);
		}

		await done();
	} finally {
		await browser.close();
	}
})();

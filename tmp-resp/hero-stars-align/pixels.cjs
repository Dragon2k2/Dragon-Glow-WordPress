/* Which alignment actually reads as "same line"? Compare the INK boxes of the
   "72 Hrs" figure and the star glyphs, straight from pixels.
   Candidates: current (center), baseline, flex-start, and a measured nudge. */
const { chromium } = require('playwright');
const sharp = require('sharp');
const path = require('path');
const BASE = 'https://dragonglow.freehosting.dev';

const CSS = {
	center: '',
	baseline: '.dg-home-hero .dg-home-hero__stats { align-items: baseline; }',
	start: '.dg-home-hero .dg-home-hero__stats { align-items: flex-start; }',
};

// find rows containing dark ink inside a rect, per horizontal band
async function inkRows(buf, rect, region) {
	const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	const rows = [];
	for (let y = region.top; y < region.bottom; y++) {
		let dark = 0;
		for (let x = region.left; x < region.right; x++) {
			const i = (y * info.width + x) * info.channels;
			const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
			if (luma < 140) dark++;
		}
		if (dark > 0) rows.push({ y, dark });
	}
	if (!rows.length) return null;
	return { top: rows[0].y, bottom: rows[rows.length - 1].y, h: rows[rows.length - 1].y - rows[0].y + 1, center: (rows[0].y + rows[rows.length - 1].y) / 2 };
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	for (const [name, css] of Object.entries(CSS)) {
		for (const [w, label] of [[1440, 'desktop'], [390, 'mobile']]) {
			const ctx = await b.newContext({ viewport: { width: w, height: 1000 }, deviceScaleFactor: 3 });
			const p = await ctx.newPage();
			await p.goto(`${BASE}/?dg_lang=en`, { waitUntil: 'domcontentloaded', timeout: 90000 });
			await p.waitForSelector('.dg-home-hero__stats', { state: 'attached' });
			if (css) await p.addStyleTag({ content: css });
			await p.evaluate(() => document.fonts.ready);
			await p.waitForTimeout(300);

			const geo = await p.evaluate(() => {
				const r = (sel) => {
					const el = document.querySelector(sel);
					const b0 = el.getBoundingClientRect();
					return { left: Math.floor(b0.left), top: Math.floor(b0.top), right: Math.ceil(b0.right), bottom: Math.ceil(b0.bottom), w: b0.width, h: b0.height };
				};
				const value = [...document.querySelectorAll('.dg-home-hero__stat-value')].find((e) => /72/.test(e.textContent));
				const vb = value.getBoundingClientRect();
				const star = document.querySelector('.dg-home-hero__stat--rating .dg-stars .material-symbols-outlined').getBoundingClientRect();
				const count = document.querySelector('.dg-home-hero__stat--rating .dg-stars__count').getBoundingClientRect();
				return {
					valueBox: { left: Math.floor(vb.left), top: Math.floor(vb.top), right: Math.ceil(vb.right), bottom: Math.ceil(vb.bottom) },
					starBox: { left: Math.floor(star.left), top: Math.floor(star.top), right: Math.ceil(star.right), bottom: Math.ceil(star.bottom) },
					countBox: { left: Math.floor(count.left), top: Math.floor(count.top), right: Math.ceil(count.right), bottom: Math.ceil(count.bottom) },
					viewport: { w: window.innerWidth, h: window.innerHeight },
				};
			});

			// screenshot both bands (3x scale) with a little padding
			const pad = 8;
			const shot = async (box) => {
				const clip = {
					x: Math.max(0, box.left - pad),
					y: Math.max(0, box.top - pad),
					width: Math.min(geo.viewport.w - Math.max(0, box.left - pad), box.right - box.left + pad * 2),
					height: box.bottom - box.top + pad * 2,
				};
				const buf = await p.screenshot({ clip, scale: 'device' });
				const region = { left: pad * 3, right: (box.right - box.left + pad) * 3, top: 0, bottom: (box.bottom - box.top + pad * 2) * 3 - 1 };
				return inkRows(buf, box, region);
			};
			const valueInk = await shot(geo.valueBox);
			const starInk = await shot(geo.starBox);
			console.log(`${name.padEnd(9)} ${label.padEnd(8)} valueInk=${JSON.stringify(valueInk)}  starInk=${JSON.stringify(starInk)}  Δcenters=${((starInk.center + geo.starBox.top - pad - (valueInk.center + geo.valueBox.top - pad)) / 3).toFixed(2)}px`);
			await ctx.close();
		}
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

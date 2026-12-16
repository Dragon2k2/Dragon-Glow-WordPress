/* Detect ink as "anything that differs from the background", so the gold stars
   count too. Compare ink centres of the "72 Hrs" figure and the star glyphs. */
const { chromium } = require('playwright');
const sharp = require('sharp');
const path = require('path');
const BASE = 'https://dragonglow.freehosting.dev';
const SCALE = 3;

const CSS = {
	'current (center)': '',
	'A flex-start': '.dg-home-hero .dg-home-hero__stat--rating { align-self: flex-start; }',
	'B fs+minheight': '.dg-home-hero .dg-home-hero__stat--rating { align-self: flex-start; } .dg-home-hero .dg-home-hero__stat--rating .dg-stars { min-height: 26.4px; align-items: center; }',
};

function inkBand(data, info, x0, x1, y0, y1) {
	// background = most common colour in the band's corner
	const corner = (y) => {
		const i = (y * info.width + Math.max(0, x0 - 6)) * info.channels;
		return [data[i], data[i + 1], data[i + 2]];
	};
	const bg = corner(y0);
	const rows = [];
	for (let y = y0; y < y1; y++) {
		let hits = 0;
		for (let x = x0; x < x1; x++) {
			const i = (y * info.width + x) * info.channels;
			const d = Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]);
			if (d > 90) hits++;
		}
		if (hits >= 2) rows.push(y);
	}
	if (!rows.length) return null;
	return { top: rows[0], bottom: rows[rows.length - 1], center: (rows[0] + rows[rows.length - 1]) / 2 };
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	for (const [name, css] of Object.entries(CSS)) {
		for (const [w, label] of [[1440, 'desktop'], [1024, 'laptop'], [390, 'mobile']]) {
			const ctx = await b.newContext({ viewport: { width: w, height: 1200 }, deviceScaleFactor: SCALE });
			const p = await ctx.newPage();
			await p.goto(`${BASE}/?dg_lang=en`, { waitUntil: 'domcontentloaded', timeout: 90000 });
			await p.waitForSelector('.dg-home-hero__stats', { state: 'attached' });
			if (css) await p.addStyleTag({ content: css });
			await p.evaluate(() => document.fonts.ready);
			await p.waitForTimeout(350);

			const geo = await p.evaluate(() => {
				const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
				const stats = document.querySelector('.dg-home-hero__stats');
				const value = [...document.querySelectorAll('.dg-home-hero__stat-value')].find((e) => /72/.test(e.textContent));
				const glyph = document.querySelector('.dg-home-hero__stat--rating .dg-stars .material-symbols-outlined');
				const label = document.querySelector('.dg-home-hero__stat-label');
				const caption = document.querySelector('.dg-home-hero__stat-caption');
				return { stats: box(stats), value: box(value), glyph: box(glyph), label: box(label), caption: box(caption) };
			});

			const clip = {
				x: Math.max(0, Math.floor(geo.stats.left) - 4),
				y: Math.max(0, Math.floor(geo.stats.top) - 4),
				width: Math.ceil(geo.stats.right - geo.stats.left) + 8,
				height: Math.ceil(geo.stats.bottom - geo.stats.top) + 8,
			};
			const buf = await p.screenshot({ clip, scale: 'device' });
			const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
			const sx = (v) => Math.round((v - clip.x) * SCALE);
			const sy = (v) => Math.round((v - clip.y) * SCALE);

			const vInk = inkBand(data, info, sx(geo.value.left), sx(geo.value.right), sy(geo.value.top), sy(geo.value.bottom));
			const gInk = inkBand(data, info, sx(geo.glyph.left), sx(geo.glyph.right), sy(geo.glyph.top), sy(geo.glyph.bottom));
			const abs = (k) => (k ? +(k.center / SCALE + clip.y).toFixed(2) : null);
			const vc = abs(vInk), gc = abs(gInk);
			console.log(`${name.padEnd(16)} ${label.padEnd(8)} valueInk c=${vc}  starInk c=${gc}  Δ=${vc && gc ? (gc - vc).toFixed(2) : 'n/a'}px   captionTop=${geo.caption.top.toFixed(2)} labelTop=${geo.label.top.toFixed(2)}`);
			await p.screenshot({ path: path.join(__dirname, `cand-${name.replace(/\W+/g, '_')}-${w}.png`), clip });
			await ctx.close();
		}
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

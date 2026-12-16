/* Screenshot the stats row once per candidate, then find ink rows inside the
   x-range of the "72 Hrs" figure and of the star glyphs. Same line means the
   two ink bands share a vertical centre. */
const { chromium } = require('playwright');
const sharp = require('sharp');
const BASE = 'https://dragonglow.freehosting.dev';
const SCALE = 3;

const CSS = {
	'center (current)': '',
	baseline: '.dg-home-hero .dg-home-hero__stats { align-items: baseline; }',
	'flex-start': '.dg-home-hero .dg-home-hero__stats { align-items: flex-start; }',
};

function inkBand(buf, info, x0, x1, y0, y1, threshold = 150) {
	const rows = [];
	for (let y = y0; y < y1; y++) {
		let dark = 0;
		for (let x = x0; x < x1; x++) {
			const i = (y * info.width + x) * info.channels;
			const luma = 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2];
			if (luma < threshold) dark++;
		}
		if (dark >= 2) rows.push(y);
	}
	if (!rows.length) return null;
	return { top: rows[0], bottom: rows[rows.length - 1], center: (rows[0] + rows[rows.length - 1]) / 2 };
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	for (const [name, css] of Object.entries(CSS)) {
		for (const [w, label] of [[1440, 'desktop'], [1024, 'laptop '], [390, 'mobile ']]) {
			const ctx = await b.newContext({ viewport: { width: w, height: 1100 }, deviceScaleFactor: SCALE });
			const p = await ctx.newPage();
			await p.goto(`${BASE}/?dg_lang=en`, { waitUntil: 'domcontentloaded', timeout: 90000 });
			await p.waitForSelector('.dg-home-hero__stats', { state: 'attached' });
			if (css) await p.addStyleTag({ content: css });
			await p.evaluate(() => document.fonts.ready);
			await p.waitForTimeout(300);

			const geo = await p.evaluate(() => {
				const stats = document.querySelector('.dg-home-hero__stats').getBoundingClientRect();
				const value = [...document.querySelectorAll('.dg-home-hero__stat-value')].find((e) => /72/.test(e.textContent)).getBoundingClientRect();
				const star = document.querySelector('.dg-home-hero__stat--rating .dg-stars').getBoundingClientRect();
				const glyph = document.querySelector('.dg-home-hero__stat--rating .dg-stars .material-symbols-outlined').getBoundingClientRect();
				return {
					stats: { left: stats.left, top: stats.top, right: stats.right, bottom: stats.bottom },
					value: { left: value.left, top: value.top, right: value.right, bottom: value.bottom },
					star: { left: star.left, top: star.top, right: star.right, bottom: star.bottom },
					glyph: { left: glyph.left, top: glyph.top, right: glyph.right, bottom: glyph.bottom },
				};
			});

			const clip = {
				x: Math.floor(geo.stats.left),
				y: Math.floor(geo.stats.top),
				width: Math.ceil(geo.stats.right - geo.stats.left),
				height: Math.ceil(geo.stats.bottom - geo.stats.top),
			};
			const buf = await p.screenshot({ clip, scale: 'device' });
			const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
			const sx = (v) => Math.round((v - clip.x) * SCALE);
			const sy = (v) => Math.round((v - clip.y) * SCALE);

			const valueInk = inkBand(data, info, sx(geo.value.left), sx(geo.value.right), sy(geo.value.top), sy(geo.value.bottom) + 1);
			const starInk = inkBand(data, info, sx(geo.glyph.left), sx(geo.glyph.right), sy(geo.glyph.top), sy(geo.glyph.bottom) + 1);
			const delta = valueInk && starInk ? (starInk.center - valueInk.center) / SCALE : null;
			console.log(`${name.padEnd(16)} ${label} valueInk Y=${valueInk?.top}-${valueInk?.bottom} (c=${(valueInk?.center / SCALE + clip.y).toFixed(1)})  starInk Y=${starInk?.top}-${starInk?.bottom} (c=${(starInk?.center / SCALE + clip.y).toFixed(1)})  Δcenter=${delta?.toFixed(2)}px`);
			await p.screenshot({ path: require('path').join(__dirname, `row-${name.replace(/\W+/g, '_')}-${w}.png`), clip });
			await ctx.close();
		}
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

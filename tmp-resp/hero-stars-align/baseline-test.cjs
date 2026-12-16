/* Candidate: `align-items: baseline` on the stats row.
   Check: star ink centre vs "72 Hrs" ink centre, caption vs label tops,
   overflow, and both languages at each width. */
const { chromium } = require('playwright');
const sharp = require('sharp');
const path = require('path');
const BASE = 'https://dragonglow.freehosting.dev';
const SCALE = 3;

const CSS = {
	'current (center)': '',
	baseline: '.dg-home-hero .dg-home-hero__stats { align-items: baseline; }',
};

function inkBand(data, info, x0, x1, y0, y1) {
	const i0 = (Math.max(0, y0) * info.width + Math.max(0, x0 - 6)) * info.channels;
	const bg = [data[i0], data[i0 + 1], data[i0 + 2]];
	const rows = [];
	for (let y = Math.max(0, y0); y < y1; y++) {
		let hits = 0;
		for (let x = Math.max(0, x0); x < x1; x++) {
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
	const results = [];
	for (const [name, css] of Object.entries(CSS)) {
		for (const lang of ['en', 'de']) {
			for (const w of [1440, 1280, 1024, 768, 390]) {
				const ctx = await b.newContext({ viewport: { width: w, height: 1200 }, deviceScaleFactor: SCALE });
				const p = await ctx.newPage();
				await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
				await p.waitForSelector('.dg-home-hero__stats', { state: 'attached' });
				if (css) await p.addStyleTag({ content: css });
				await p.evaluate(() => document.fonts.ready);
				await p.waitForTimeout(350);

				await p.evaluate(() => document.querySelector('.dg-home-hero__stats').scrollIntoView({ block: 'center' }));
				await p.waitForTimeout(250);
				const geo = await p.evaluate(() => {
					const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
					const value = [...document.querySelectorAll('.dg-home-hero__stat-value')].find((e) => /72/.test(e.textContent));
					return {
						stats: box(document.querySelector('.dg-home-hero__stats')),
						value: box(value),
						glyph: box(document.querySelector('.dg-home-hero__stat--rating .dg-stars .material-symbols-outlined')),
						label: box(document.querySelector('.dg-home-hero__stat-label')),
						caption: box(document.querySelector('.dg-home-hero__stat-caption')),
						overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
						vw: window.innerWidth, vh: window.innerHeight,
					};
				});

				const clip = {
					x: Math.max(0, Math.min(geo.vw - 1, Math.floor(geo.stats.left) - 4)),
					y: Math.max(0, Math.min(geo.vh - 1, Math.floor(geo.stats.top) - 4)),
					width: Math.max(1, Math.min(Math.ceil(geo.stats.right - geo.stats.left) + 8, geo.vw)),
					height: Math.max(1, Math.min(Math.ceil(geo.stats.bottom - geo.stats.top) + 8, geo.vh - Math.max(0, Math.floor(geo.stats.top) - 4))),
				};
				const buf = await p.screenshot({ clip, scale: 'device' });
				const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
				const sx = (v) => Math.round((v - clip.x) * SCALE);
				const sy = (v) => Math.round((v - clip.y) * SCALE);
				const vInk = inkBand(data, info, sx(geo.value.left), sx(geo.value.right), sy(geo.value.top), sy(geo.value.bottom));
				const gInk = inkBand(data, info, sx(geo.glyph.left), sx(geo.glyph.right), sy(geo.glyph.top), sy(geo.glyph.bottom));
				const abs = (k) => (k ? +(k.center / SCALE + clip.y).toFixed(2) : null);
				const vc = abs(vInk), gc = abs(gInk);
				const row = {
					name, lang, w,
					delta: vc && gc ? +(gc - vc).toFixed(2) : null,
					captionVsLabel: +(geo.caption.top - geo.label.top).toFixed(2),
					overflow: geo.overflow,
					statsH: +(geo.stats.bottom - geo.stats.top).toFixed(2),
				};
				results.push(row);
				console.log(`${name.padEnd(16)} ${lang} ${String(w).padStart(4)}px  Δstars=${String(row.delta).padStart(6)}px  captionVsLabel=${String(row.captionVsLabel).padStart(6)}  statsH=${row.statsH}  overflow=${row.overflow}`);
				if (w === 1440) await p.screenshot({ path: path.join(__dirname, `${name.replace(/\W+/g, '_')}-${lang}-${w}.png`), clip });
				await ctx.close();
			}
		}
	}

	console.log('\n--- summary ---');
	for (const name of Object.keys(CSS)) {
		const rows = results.filter((r) => r.name === name);
		console.log(`${name}: max|Δstars|=${Math.max(...rows.map((r) => Math.abs(r.delta ?? 99))).toFixed(2)}px  overflow=${rows.some((r) => r.overflow)}`);
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

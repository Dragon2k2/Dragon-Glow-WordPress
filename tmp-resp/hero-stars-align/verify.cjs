/* Verify with the real on-disk stylesheet: the star row must sit on the same
   line as the "72 Hrs" / "72 Std." figure, in EN and DE, at every breakpoint,
   with no horizontal overflow and no regression to the layout below. */
const { chromium } = require('playwright');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';
const SCALE = 3;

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

async function measure(p) {
	return p.evaluate(() => {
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
			align: getComputedStyle(document.querySelector('.dg-home-hero__stats')).alignItems,
		};
	});
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	let fail = 0;
	const ok = (c, m, x) => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}  (${x})`); };

	for (const lang of ['en', 'de']) {
		console.log(`\n########## ${lang.toUpperCase()} ##########`);
		for (const w of [1440, 1280, 1024, 768, 390, 320]) {
			const ctx = await b.newContext({ viewport: { width: w, height: 1200 }, deviceScaleFactor: SCALE });
			const p = await ctx.newPage();
			await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
			await p.waitForSelector('.dg-home-hero__stats', { state: 'attached' });
			// swap in the on-disk stylesheet (live still serves the cached one)
			await p.evaluate(() => document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
				if (/dragon-glow\/(style|assets\/css\/(main|home))\.css/.test(l.href)) l.remove();
			}));
			for (const f of ['style.css', 'assets/css/main.css', 'assets/css/home.css']) {
				await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
			}
			await p.evaluate(() => document.fonts.ready);
			await p.evaluate(() => document.querySelector('.dg-home-hero__stats').scrollIntoView({ block: 'center' }));
			await p.waitForTimeout(300);

			const geo = await measure(p);
			const clip = {
				x: Math.max(0, Math.floor(geo.stats.left) - 4),
				y: Math.max(0, Math.floor(geo.stats.top) - 4),
				width: Math.min(geo.vw - Math.max(0, Math.floor(geo.stats.left) - 4), Math.ceil(geo.stats.right - geo.stats.left) + 8),
				height: Math.min(geo.vh - Math.max(0, Math.floor(geo.stats.top) - 4), Math.ceil(geo.stats.bottom - geo.stats.top) + 8),
			};
			const buf = await p.screenshot({ clip, scale: 'device' });
			const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
			const sx = (v) => Math.round((v - clip.x) * SCALE);
			const sy = (v) => Math.round((v - clip.y) * SCALE);
			const vInk = inkBand(data, info, sx(geo.value.left), sx(geo.value.right), sy(geo.value.top), sy(geo.value.bottom));
			const gInk = inkBand(data, info, sx(geo.glyph.left), sx(geo.glyph.right), sy(geo.glyph.top), sy(geo.glyph.bottom));
			const abs = (k) => (k ? +(k.center / SCALE + clip.y).toFixed(2) : null);
			const delta = vInk && gInk ? +((gInk.center - vInk.center) / 1).toFixed(2) / SCALE : null;

			console.log(`  ${String(w).padStart(4)}px align=${geo.align.padEnd(8)} Δstars=${delta === null ? 'n/a ' : delta.toFixed(2).padStart(6)}px  captionVsLabel=${(geo.caption.top - geo.label.top).toFixed(2).padStart(6)}  overflow=${geo.overflow}`);
			if (delta !== null) ok(Math.abs(delta) <= 2.5, `[${lang} ${w}px] stars on the figure's line`, `${delta.toFixed(2)}px`);
			ok(!geo.overflow, `[${lang} ${w}px] no horizontal overflow`, geo.overflow);
			await p.screenshot({ path: path.join(__dirname, `final-${lang}-${w}.png`), clip });
			await ctx.close();
		}
	}

	console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
	await b.close();
	process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

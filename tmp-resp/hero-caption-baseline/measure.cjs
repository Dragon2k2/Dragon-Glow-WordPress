/* Compare the vertical ink band of the rating caption against the FIRST text
   line of the stat labels, EN + DE, across breakpoints. Uses the on-disk
   stylesheet, and can inject a candidate prototype CSS on top (mode=after).

   Usage: node measure.cjs [before|after] */
const { chromium } = require('playwright');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';
const MODE = process.argv[2] || 'before';
const SCALE = 3;

const PROTOTYPE = `
.dg-home-hero .dg-home-hero__stats {
	display: grid;
	grid-template-rows: auto auto;
	grid-auto-flow: column;
	grid-template-columns: repeat(3, auto);
	align-items: baseline;
}
.dg-home-hero .dg-home-hero__stat { display: contents; }
`;

function inkBand(data, info, x0, x1, y0, y1) {
	const i0 = (y0 * info.width + Math.max(0, x0)) * info.channels;
	const bg = [data[i0], data[i0 + 1], data[i0 + 2]];
	const rows = [];
	for (let y = Math.max(0, y0); y < Math.min(info.height, y1); y++) {
		let hits = 0;
		for (let x = Math.max(0, x0); x < Math.min(info.width, x1); x++) {
			const i = (y * info.width + x) * info.channels;
			const d = Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]);
			if (d > 90) hits++;
		}
		if (hits >= 2) rows.push(y);
	}
	if (!rows.length) return null;
	return { top: rows[0], bottom: rows[rows.length - 1], center: (rows[0] + rows[rows.length - 1]) / 2 };
}

async function bandOf(p, selector, viewportH) {
	const geo = await p.evaluate((selector) => {
		const el = document.querySelector(selector);
		if (!el) return null;
		const cs = getComputedStyle(el);
		const r = el.getBoundingClientRect();
		return {
			left: r.left, top: r.top, width: r.width, height: r.height,
			lineHeight: parseFloat(cs.lineHeight),
			fontSize: cs.fontSize,
		};
	}, selector);
	if (!geo) return null;
	// restrict to the first text line so a 2-line label is measured on line 1 only
	const bandH = Math.min(geo.lineHeight, geo.height);
	const clip = {
		x: Math.max(0, Math.floor(geo.left) - 1),
		y: Math.max(0, Math.floor(geo.top) - 1),
		width: Math.min(1400, Math.ceil(geo.width) + 2),
		height: Math.ceil(bandH) + 2,
	};
	const buf = await p.screenshot({ clip, scale: 'device' });
	const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	const band = inkBand(data, info, 0, info.width, 0, info.height);
	if (!band) return null;
	return { center: band.center / SCALE + clip.y, top: band.top / SCALE + clip.y, bottom: band.bottom / SCALE + clip.y };
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	console.log(`MODE = ${MODE}\n`);
	let worst = 0;
	for (const lang of ['en', 'de']) {
		console.log(`\n########## ${lang.toUpperCase()} ##########`);
		for (const w of [1440, 1280, 1100, 1024, 900, 768, 640, 390, 320]) {
			const ctx = await b.newContext({ viewport: { width: w, height: 1000 }, deviceScaleFactor: SCALE });
			const p = await ctx.newPage();
			await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
			await p.waitForSelector('.dg-home-hero__stats', { state: 'attached' });
			await p.evaluate(() => document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
				if (/dragon-glow\/(style|assets\/css\/(main|home))\.css/.test(l.href)) l.remove();
			}));
			for (const f of ['style.css', 'assets/css/main.css', 'assets/css/home.css']) {
				await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
			}
			if (MODE === 'after') await p.addStyleTag({ content: PROTOTYPE });
			await p.evaluate(() => document.fonts.ready);
			await p.evaluate(() => document.querySelector('.dg-home-hero__stats').scrollIntoView({ block: 'center' }));
			await p.waitForTimeout(250);

			const cap = await bandOf(p, '.dg-home-hero__stat-caption', 1000);
			const l0 = await bandOf(p, '.dg-home-hero__stat-label', 1000);
			const l1 = await bandOf(p, '.dg-home-hero__stat:nth-of-type(2) .dg-home-hero__stat-label', 1000);
			const stars = await bandOf(p, '.dg-home-hero__stat--rating .dg-stars', 1000);
			const value = await bandOf(p, '.dg-home-hero__stat-value', 1000);
			const overflow = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
			const cols = await p.evaluate(() => [...document.querySelectorAll('.dg-home-hero__stat')].map((el) => {
				const r = el.getBoundingClientRect();
				return `${Math.round(r.left)}..${Math.round(r.right)}(${Math.round(r.height)})`;
			}));

			const d0 = cap && l0 ? +(cap.center - l0.center).toFixed(2) : null;
			const d1 = cap && l1 ? +(cap.center - l1.center).toFixed(2) : null;
			const dv = stars && value ? +(stars.center - value.center).toFixed(2) : null;
			if (d0 !== null) worst = Math.max(worst, Math.abs(d0));
			console.log(
				`${String(w).padStart(4)}px  Δcap-label1=${String(d0).padStart(6)}  Δcap-label2=${String(d1).padStart(6)}  Δstars-value=${String(dv).padStart(6)}  cols=${cols.join(' ')}  ovf=${overflow}`
			);
			await p.screenshot({ path: path.join(__dirname, `${MODE}-${lang}-${w}.png`), clip: { x: 0, y: Math.max(0, (await p.evaluate(() => document.querySelector('.dg-home-hero__stats').getBoundingClientRect().top)) - 40), width: w, height: 160 } });
			await ctx.close();
		}
	}
	console.log(`\nworst |Δcap-label| = ${worst.toFixed(2)}px`);
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

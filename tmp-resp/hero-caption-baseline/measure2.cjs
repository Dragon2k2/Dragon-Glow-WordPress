/* Deterministic baseline probe: a zero-size inline-block inserted as the FIRST
   child of an element sits on line 1, so its bottom edge == that line's text
   baseline (appendChild would land on the LAST line of a wrapped element).

   Usage: node measure2.cjs [before|after] */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';
const MODE = process.argv[2] || 'before';

const PROTOTYPE = fs.existsSync(path.join(__dirname, 'prototype.css'))
	? fs.readFileSync(path.join(__dirname, 'prototype.css'), 'utf8')
	: '';

async function snapshot(p) {
	return p.evaluate(() => {
		const q = (s) => document.querySelector(s);
		const baselineOf = (el) => {
			const probe = document.createElement('span');
			probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;';
			el.prepend(probe);
			const r = probe.getBoundingClientRect();
			probe.remove();
			return +r.top.toFixed(2); // zero-height → top === baseline
		};
		const rect = (el) => { const r = el.getBoundingClientRect(); return { t: +r.top.toFixed(2), l: +r.left.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) }; };
		const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
		const caption = q('.dg-home-hero__stat-caption');
		const stars = q('.dg-home-hero__stat--rating .dg-stars');
		const stats = q('.dg-home-hero__stats');
		return {
			statsDisplay: getComputedStyle(stats).display,
			statsAlign: getComputedStyle(stats).alignItems,
			statsRect: rect(stats),
			labelBase0: baselineOf(labels[0]),
			labelBase1: baselineOf(labels[1]),
			labelRect0: rect(labels[0]),
			captionBase: baselineOf(caption),
			captionRect: rect(caption),
			captionMt: getComputedStyle(caption).marginTop,
			captionLh: getComputedStyle(caption).lineHeight,
			labelLh: getComputedStyle(labels[0]).lineHeight,
			starsBase: baselineOf(stars),
			starsRect: rect(stars),
			statRects: [...document.querySelectorAll('.dg-home-hero__stat')].map(rect),
			items: [...document.querySelectorAll('.dg-home-hero__stat-value, .dg-home-hero__stat--rating .dg-stars, .dg-home-hero__stat-label, .dg-home-hero__stat-caption')].map((el) => {
				const r = rect(el);
				return `${el.className.split(' ')[0].replace('dg-home-hero__', '')}@${Math.round(r.l)}w${Math.round(r.w)}t${Math.round(r.t)}`;
			}),
			overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
			vw: window.innerWidth,
		};
	});
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	console.log(`MODE=${MODE} prototype=${PROTOTYPE ? 'yes' : 'none'}\n`);
	let worst = 0;
	for (const lang of ['en', 'de']) {
		console.log(`### ${lang.toUpperCase()}`);
		for (const w of [1440, 1280, 1100, 1024, 900, 768, 640, 390, 320]) {
			const ctx = await b.newContext({ viewport: { width: w, height: 1000 } });
			const p = await ctx.newPage();
			await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
			await p.waitForSelector('.dg-home-hero__stats', { state: 'attached' });
			await p.evaluate(() => document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
				if (/dragon-glow\/(style|assets\/css\/(main|home))\.css/.test(l.href)) l.remove();
			}));
			for (const f of ['style.css', 'assets/css/main.css', 'assets/css/home.css']) {
				await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
			}
			if (PROTOTYPE) await p.addStyleTag({ content: PROTOTYPE });
			await p.evaluate(() => document.fonts.ready);
			await p.waitForTimeout(200);

			const s = await snapshot(p);
			const d0 = +(s.captionBase - s.labelBase0).toFixed(2);
			const d1 = +(s.captionBase - s.labelBase1).toFixed(2);
			const dv = +(s.starsBase - s.statRects[0].t).toFixed(2);
			worst = Math.max(worst, Math.abs(d0), Math.abs(d1));
			console.log(
				`${String(w).padStart(4)} ${s.statsDisplay}/${s.statsAlign} Δcap=L1 ${String(d0).padStart(7)} Δcap=L2 ${String(d1).padStart(7)}` +
				` capMt=${s.captionMt} capLh=${s.captionLh} labLh=${s.labelLh}` +
				` ovf=${s.overflow}\n      ${s.items.join('\n      ')}`
			);
			await ctx.close();
		}
	}
	console.log(`\nworst |Δ| = ${worst.toFixed(2)}px`);
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

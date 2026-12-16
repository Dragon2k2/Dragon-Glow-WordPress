/* Precise geometry: does the (now desktop-sized) German CTA row still fit its
   copy column at laptop widths, and does it clear the product visual?

   Reports, per viewport: copy column box, both pill boxes, the visual frame's
   left edge, and the two clearances that matter:
     - pill right  vs copy column right  (positive = spills into the column gap)
     - pill right  vs visual frame left  (negative = overlaps the product art)
   Also reports the document overflow of `.dg-home-hero` only, so decorative
   blobs elsewhere on the page cannot pollute the result. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const THEME_CSS = ['style.css', 'assets/css/main.css', 'assets/css/home.css'];
const BASE = 'https://dragonglow.freehosting.dev';
const VIEWPORTS = [1440, 1280, 1279, 1200, 1100, 1024];
const LANGS = ['en', 'de'];

async function probe(p) {
	return p.evaluate(() => {
		const wrap = document.querySelector('.dg-home-hero .flex.flex-wrap.items-center.gap-4.pt-2.w-full');
		const a = document.querySelector('.dg-home-hero__cta-primary');
		const b = document.querySelector('.dg-home-hero__cta-secondary');
		const visual = document.querySelector('.dg-home-hero__visual');
		if (!wrap || !a || !b) return { error: 'CTA not found' };
		const box = (el) => {
			if (!el) return null;
			const r = el.getBoundingClientRect();
			return { l: +r.left.toFixed(1), r: +r.right.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), t: +r.top.toFixed(1) };
		};
		const W = box(wrap);
		const A = box(a);
		const B = box(b);
		const V = box(visual);
		// The copy column is the hero's first grid item, i.e. the wrapper that
		// holds the headline, paragraph, CTAs and stats.
		const copy = wrap.closest('.dg-home-hero > div, .dg-home-hero > section');
		const C = box(copy);
		const sb = getComputedStyle(b);
		return {
			dir: getComputedStyle(wrap).flexDirection,
			rows: Math.abs(A.t - B.t) < 2 ? 1 : 2,
			wrap: W,
			copy: C,
			pill1: A,
			pill2: B,
			visual: V,
			fontSize: sb.fontSize,
			whiteSpace: sb.whiteSpace,
			spillPastColumn: C ? +(Math.max(A.r, B.r) - C.r).toFixed(1) : null,
			clearanceToVisual: V ? +(V.l - Math.max(A.r, B.r)).toFixed(1) : null,
		};
	});
}

async function runLang(browser, lang) {
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
	const p = await ctx.newPage();
	await p.route('**/*', (route) => {
		const u = route.request().url();
		if (route.request().resourceType() === 'image' || /analytics|gtag|facebook|doubleclick/.test(u)) return route.abort();
		if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return route.abort();
		return route.continue();
	});
	await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__cta-secondary', { state: 'attached' });
	await p.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|home))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of THEME_CSS) await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(150);

	const rows = [];
	for (const w of VIEWPORTS) {
		await p.setViewportSize({ width: w, height: 1000 });
		await p.waitForTimeout(60);
		rows.push({ w, ...(await probe(p)) });
	}
	await ctx.close();
	return rows;
}

(async () => {
	const t0 = Date.now();
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const all = await Promise.all(LANGS.map((lang) => runLang(browser, lang).then((rows) => [lang, rows])));
	for (const [lang, rows] of all) {
		console.log(`\n### ${lang.toUpperCase()}`);
		for (const r of rows) {
			if (r.error) {
				console.log(`${String(r.w).padStart(5)}px  ${r.error}`);
				continue;
			}
			const pad = (s, n) => String(s).padStart(n);
			console.log(
				`${pad(r.w, 5)}px dir=${r.dir.padEnd(6)} rows=${r.rows} fs=${r.fontSize.padEnd(5)} ws=${r.whiteSpace.padEnd(7)}` +
					` col=[${pad(r.copy.l, 4)}..${pad(r.copy.r, 6)}]` +
					` p1=${pad(r.pill1.w, 6)}x${r.pill1.h}` +
					` p2=${pad(r.pill2.w, 6)}x${r.pill2.h}` +
					` spill=${pad(r.spillPastColumn, 6)}` +
					` clearance=${pad(r.clearanceToVisual, 7)}`
			);
		}
	}
	console.log(`\nelapsed ${((Date.now() - t0) / 1000).toFixed(1)}s`);
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});

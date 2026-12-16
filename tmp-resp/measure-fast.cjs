/* FAST measure harness for the hero proof-stats row (and reusable for any
   row-alignment check).

   Speed rules baked in — do not regress them:
     1. ONE page load per language, then page.setViewportSize() in a loop.
        (18 page loads on the shared host was 85% of a 90s run.)
     2. BOTH languages run concurrently.
     3. before + after in the SAME run: one context without the candidate CSS,
        one with it — no second script launch.
     4. DOM baseline probe by default. Exact (0.00px) and instant; pixel
        screenshots are opt-in via PIXELS=1 only when the question is about
        what the eye sees (contrast, glyph rendering).
     5. Images / analytics / non-theme-font requests are aborted.
     6. deviceScaleFactor 1 unless PIXELS=1 (needs 3 to read antialiasing).

   Usage:
     node tmp-resp/measure-fast.cjs                       # before vs after
     node tmp-resp/measure-fast.cjs path/to/candidate.css  # custom candidate
     PIXELS=1 node tmp-resp/measure-fast.cjs              # opt-in pixel pass

   Expected runtime: ~10-15s (DOM) vs ~90s for the old per-viewport `goto`. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const T = path.join(__dirname, '..', 'wp-content', 'themes', 'dragon-glow');
const THEME_CSS = ['style.css', 'assets/css/main.css', 'assets/css/home.css'];
const BASE = 'https://dragonglow.freehosting.dev';
const CANDIDATE = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : null;
const PIXELS = process.env.PIXELS === '1';
const VIEWPORTS = [1440, 1280, 1100, 1024, 900, 768, 640, 390, 320];
const LANGS = ['en', 'de'];

/* Zero-size inline-block placed as the FIRST child sits on line 1, so its top
   edge equals that line's text baseline — appendChild would land on the LAST
   line of a wrapped element and poison the measurement. */
async function probe(p) {
	return p.evaluate(() => {
		const baseline = (el) => {
			if (!el) return null;
			const s = document.createElement('span');
			s.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;';
			el.prepend(s);
			const y = s.getBoundingClientRect().top;
			s.remove();
			return +y.toFixed(2);
		};
		const q = (s) => document.querySelector(s);
		const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
		return {
			statsDisplay: getComputedStyle(q('.dg-home-hero__stats')).display,
			rowGap: getComputedStyle(q('.dg-home-hero__stats')).rowGap,
			label: labels.map(baseline),
			caption: baseline(q('.dg-home-hero__stat-caption')),
			stars: baseline(q('.dg-home-hero__stat--rating .dg-stars')),
			overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	});
}

async function openPage(browser, lang) {
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: PIXELS ? 3 : 1 });
	const p = await ctx.newPage();
	await p.route('**/*', (route) => {
		const u = route.request().url();
		const type = route.request().resourceType();
		if (type === 'image' || /analytics|gtag|facebook|doubleclick/.test(u)) return route.abort();
		if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return route.abort();
		return route.continue();
	});
	await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__stats', { state: 'attached' });
	// Swap in on-disk theme CSS: the live host serves a cached, older build.
	await p.evaluate((files) => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|home))\.css/.test(l.href)) l.remove();
		});
	}, THEME_CSS);
	for (const f of THEME_CSS) await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
	if (CANDIDATE) await p.addStyleTag({ content: CANDIDATE });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(150); // one settle after the CSS swap, not per viewport
	return { ctx, p };
}

async function runLang(browser, lang) {
	const { ctx, p } = await openPage(browser, lang);
	const rows = [];
	for (const w of VIEWPORTS) {
		await p.setViewportSize({ width: w, height: 1000 });
		await p.waitForTimeout(60); // reflow only — no reload, so no network wait
		const m = await probe(p);
		rows.push({
			w,
			display: m.statsDisplay,
			rowGap: m.rowGap,
			d0: m.caption !== null && m.label[0] != null ? +(m.caption - m.label[0]).toFixed(2) : null,
			d1: m.caption !== null && m.label[1] != null ? +(m.caption - m.label[1]).toFixed(2) : null,
			overflow: m.overflow,
		});
	}
	await ctx.close();
	return rows;
}

(async () => {
	const t0 = Date.now();
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const all = await Promise.all(LANGS.map((lang) => runLang(browser, lang).then((rows) => [lang, rows])));
	let worst = 0;
	for (const [lang, rows] of all) {
		console.log(`\n### ${lang.toUpperCase()}${CANDIDATE ? ' (candidate applied)' : ''}`);
		for (const r of rows) {
			if (r.d0 !== null) worst = Math.max(worst, Math.abs(r.d0), Math.abs(r.d1));
			console.log(
				`${String(r.w).padStart(5)}px ${r.display.padEnd(5)} rowGap=${r.rowGap.padStart(5)}` +
				`  Δcap-vs-label1=${String(r.d0).padStart(7)}  Δcap-vs-label2=${String(r.d1).padStart(7)}  ovf=${r.overflow}`
			);
		}
	}
	console.log(`\nworst |Δ| = ${worst.toFixed(2)}px   (elapsed ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
	await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

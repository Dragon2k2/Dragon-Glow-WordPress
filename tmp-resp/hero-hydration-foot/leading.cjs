/* Exact leading math for the stats labels: box bottom vs glyph foot, plus the
   computed font-size / line-height that produce the difference.
   ~7s, one page load per language. */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev';
const WIDTHS = [1280, 1440];
const LANGS = ['en', 'de'];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	for (const lang of LANGS) {
		const ctx = await browser.newContext({ viewport: { width: 1440, height: 1400 } });
		const p = await ctx.newPage();
		await p.emulateMedia({ reducedMotion: 'reduce' });
		await p.route('**/*', (r) => {
			const t = r.request().resourceType();
			const u = r.request().url();
			if (/analytics|gtag|facebook|doubleclick/.test(u)) return r.abort();
			if (t === 'image' && !/hero-image/.test(u)) return r.abort();
			if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return r.abort();
			return r.continue();
		});
		await p.goto(`${BASE}/?dg_lang=${lang}&cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await p.waitForSelector('.dg-home-hero__stats', { state: 'attached' });
		await p.evaluate(() => document.fonts.ready);
		await p.waitForTimeout(300);

		for (const w of WIDTHS) {
			await p.setViewportSize({ width: w, height: 1400 });
			await p.waitForTimeout(120);
			const m = await p.evaluate(() => {
				const f = (v) => +v.toFixed(2);
				const q = (s) => document.querySelector(s);
				const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
				const cap = q('.dg-home-hero__stat-caption');
				const stats = q('.dg-home-hero__stats');
				const frame = q('.dg-home-hero__product-frame');
				const copy = q('.dg-home-hero__copy');
				const footOf = (el) => {
					const r = document.createRange();
					r.selectNodeContents(el);
					const rects = [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
					return rects.length ? f(Math.max(...rects.map((x) => x.bottom))) : null;
				};
				const lab = labels.find((e) => /Lipid|Hydrat/i.test(e.textContent)) || labels[1];
				const cs = getComputedStyle(lab);
				const capCs = getComputedStyle(cap);
				const labBox = lab.getBoundingClientRect();
				const capBox = cap.getBoundingClientRect();
				return {
					labFs: cs.fontSize,
					labLh: cs.lineHeight,
					labBoxBottom: f(labBox.bottom),
					labFoot: footOf(lab),
					labTrailing: f(labBox.bottom - footOf(lab)),
					capFs: capCs.fontSize,
					capLh: capCs.lineHeight,
					capBoxBottom: f(capBox.bottom),
					capFoot: footOf(cap),
					capTrailing: f(capBox.bottom - footOf(cap)),
					statsBox: f(stats.getBoundingClientRect().bottom),
					copyBox: f(copy.getBoundingClientRect().bottom),
					frameBottom: f(frame.getBoundingClientRect().bottom),
					frameH: f(frame.getBoundingClientRect().height),
				};
			});
			console.log(`${lang.toUpperCase()} ${w}px`, JSON.stringify(m));
		}
		await ctx.close();
	}
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});

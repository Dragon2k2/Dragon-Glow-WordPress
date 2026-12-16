/* Which element is actually the deepest in the stats row, and where does the
   "Continuous Lipid Hydration" glyph foot land?
   Uses Range.getClientRects() so we read the TEXT box, not the element box —
   the element box includes line-height leading and would overstate the bottom.

   One page load per language. ~8s. */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev';
const WIDTHS = [1024, 1100, 1279, 1280, 1440];
const LANGS = ['en', 'de'];

async function probe(p) {
	return p.evaluate(() => {
		const f = (v) => +v.toFixed(1);
		const q = (s) => document.querySelector(s);
		const qa = (s) => [...document.querySelectorAll(s)];

		// Glyph foot of an element: last client rect of its text, ignoring
		// whitespace-only rects.
		const foot = (el) => {
			if (!el) return null;
			const r = document.createRange();
			r.selectNodeContents(el);
			const rects = [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
			if (!rects.length) return null;
			return f(Math.max(...rects.map((x) => x.bottom)));
		};
		const boxBottom = (el) => (el ? f(el.getBoundingClientRect().bottom) : null);

		const frame = q('.dg-home-hero__product-frame');
		const stats = q('.dg-home-hero__stats');
		const labels = qa('.dg-home-hero__stat-label');
		const captions = qa('.dg-home-hero__stat-caption');
		const values = qa('.dg-home-hero__stat-value');
		const rf = frame.getBoundingClientRect();

		const hydration = labels.find((el) => /Lipid|Hydrat/i.test(el.textContent));

		return {
			frameBottom: f(rf.bottom),
			frameH: f(rf.height),
			ratio: f(rf.width / rf.height),
			statsBoxBottom: boxBottom(stats),
			labelFeet: labels.map(foot),
			labelBoxes: labels.map(boxBottom),
			captionFeet: captions.map(foot),
			captionBoxes: captions.map(boxBottom),
			valueFeet: values.map(foot),
			hydrationFoot: foot(hydration),
			hydrationLines: hydration ? [...document.createRange().getClientRects()].length : null,
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	});
}

async function run(browser, lang) {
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
	await p.waitForSelector('.dg-home-hero__product-frame', { state: 'attached' });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(300);
	const out = [];
	for (const w of WIDTHS) {
		await p.setViewportSize({ width: w, height: 1400 });
		await p.waitForTimeout(120);
		out.push({ w, ...(await probe(p)) });
	}
	await ctx.close();
	return out;
}

(async () => {
	const t0 = Date.now();
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const all = await Promise.all(LANGS.map((l) => run(browser, l).then((r) => [l, r])));
	for (const [lang, rows] of all) {
		console.log(`\n### ${lang.toUpperCase()}`);
		for (const r of rows) {
			console.log(
				`${String(r.w).padStart(5)}px frame=${String(r.frameH).padStart(6)} bot=${String(r.frameBottom).padStart(6)}` +
					` | statsBox=${String(r.statsBoxBottom).padStart(6)}` +
					` | labelFeet=${JSON.stringify(r.labelFeet)}` +
					` | capFeet=${JSON.stringify(r.captionFeet)}` +
					`\n            hydrationFoot=${r.hydrationFoot}  Δ(frame-hydration)=${f2(r.frameBottom - r.hydrationFoot)}` +
					`  Δ(frame-statsBox)=${f2(r.frameBottom - r.statsBoxBottom)} ovf=${r.ovf}`
			);
		}
	}
	console.log(`\nelapsed ${((Date.now() - t0) / 1000).toFixed(1)}s`);
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});

function f2(n) {
	return (Math.round(n * 10) / 10).toFixed(1);
}

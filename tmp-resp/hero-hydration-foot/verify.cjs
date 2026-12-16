/* Verify: does the frame bottom now land on the glyph foot of the stats label
   ("Continuous Lipid Hydration")? One page load per language, before + after.
   The live host lags the working tree, so the AFTER pass injects the shipped
   rule. Reduced motion keeps the bouncing orb from shifting measurements. ~9s. */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev';
const WIDTHS = [1024, 1100, 1279, 1280, 1440];
const LANGS = ['en', 'de'];

const CANDIDATE = `@media (min-width:1280px){
  .dg-home-hero .dg-home-hero__visual { align-self: stretch; }
  .dg-home-hero .dg-home-hero__product-frame {
    align-self: flex-start;
    height: calc(100% - 5px);
  }
}`;

async function probe(p) {
	return p.evaluate(() => {
		const f = (v) => +v.toFixed(2);
		const q = (s) => document.querySelector(s);
		const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
		const frame = q('.dg-home-hero__product-frame');
		const badge = q('.dg-home-hero__badge');
		const stats = q('.dg-home-hero__stats');
		const hyd = labels.find((e) => /Lipid|Hydrat/i.test(e.textContent)) || labels[1];
		const foot = (el) => {
			const r = document.createRange();
			r.selectNodeContents(el);
			const rects = [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
			return rects.length ? f(Math.max(...rects.map((x) => x.bottom))) : null;
		};
		const rf = frame.getBoundingClientRect();
		const rb = badge.getBoundingClientRect();
		return {
			frameH: f(rf.height),
			ratio: f(rf.width / rf.height),
			frameBottom: f(rf.bottom),
			statBoxBottom: f(stats.getBoundingClientRect().bottom),
			hydrationFoot: foot(hyd),
			// >0 = frame ends BELOW the glyph foot; 0 = flush.
			dFoot: f(rf.bottom - foot(hyd)),
			dTop: f(rf.top - rb.top),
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

	const sweep = async () => {
		const out = [];
		for (const w of WIDTHS) {
			await p.setViewportSize({ width: w, height: 1400 });
			await p.waitForTimeout(110);
			out.push({ w, ...(await probe(p)) });
		}
		return out;
	};

	const before = await sweep();
	await p.addStyleTag({ content: CANDIDATE });
	await p.waitForTimeout(200);
	const after = await sweep();
	await ctx.close();
	return { before, after };
}

const fmt = (r) =>
	`  ${String(r.w).padStart(5)}px frameH=${String(r.frameH).padStart(6)} ratio=${String(r.ratio).padStart(5)}` +
	` frameBot=${String(r.frameBottom).padStart(6)} hydFoot=${String(r.hydrationFoot).padStart(6)}` +
	` Δfoot=${String(r.dFoot).padStart(7)} Δtop=${String(r.dTop).padStart(6)} ovf=${r.ovf}`;

(async () => {
	const t0 = Date.now();
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const all = await Promise.all(LANGS.map((l) => run(browser, l).then((r) => [l, r])));
	for (const [lang, { before, after }] of all) {
		console.log(`\n### ${lang.toUpperCase()}  BEFORE`);
		before.forEach((r) => console.log(fmt(r)));
		console.log(`### ${lang.toUpperCase()}  AFTER`);
		after.forEach((r) => console.log(fmt(r)));
	}
	console.log(`\nelapsed ${((Date.now() - t0) / 1000).toFixed(1)}s`);
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});

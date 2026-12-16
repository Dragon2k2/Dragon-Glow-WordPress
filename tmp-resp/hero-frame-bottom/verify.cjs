/* Verify the frame-bottom fix by injecting ONLY the shipped candidate rule
   (the live host still serves the previous CSS build).
   One page load per language, before + after in the same run. ~8s. */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev';
const VIEWPORTS = [1280, 1440];
const LANGS = ['en', 'de'];

const CANDIDATE = `@media (min-width: 1280px){
  .dg-home-hero .dg-home-hero__visual { align-self: stretch; }
  .dg-home-hero .dg-home-hero__product-frame { height: 100%; }
}`;

async function probe(p) {
	return p.evaluate(() => {
		const f = (v) => +v.toFixed(1);
		const q = (s) => document.querySelector(s);
		const rf = q('.dg-home-hero__product-frame').getBoundingClientRect();
		const rs = q('.dg-home-hero__stats').getBoundingClientRect();
		const rb = q('.dg-home-hero__badge').getBoundingClientRect();
		const rv = q('.dg-home-hero__visual').getBoundingClientRect();
		const ro = q('.dg-home-hero__orb').getBoundingClientRect();
		const img = q('.dg-home-hero__product-frame img');
		const ri = img.getBoundingClientRect();
		const cs = getComputedStyle(img);
		return {
			frame: `${f(rf.width)}x${f(rf.height)}`,
			ratio: f(rf.width / rf.height),
			deltaBottom: f(rf.bottom - rs.bottom),
			deltaTop: f(rf.top - rb.top),
			visH: f(rv.height),
			imgH: f(ri.height),
			fit: cs.objectFit,
			orbBottom: f(ro.bottom),
			orbPastFrame: f(ro.bottom - rf.bottom),
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	});
}

async function run(browser, lang) {
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 1200 } });
	const p = await ctx.newPage();
	await p.route('**/*', (r) => {
		const t = r.request().resourceType();
		const u = r.request().url();
		if (/analytics|gtag|facebook|doubleclick/.test(u)) return r.abort();
		if (t === 'image' && !/hero-image/.test(u)) return r.abort();
		if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return r.abort();
		return r.continue();
	});
	await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__product-frame', { state: 'attached' });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(250);

	const sweep = async () => {
		const out = [];
		for (const w of VIEWPORTS) {
			await p.setViewportSize({ width: w, height: 1200 });
			await p.waitForTimeout(150);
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
	`  ${String(r.w).padStart(5)}px frame=${r.frame.padEnd(9)} ratio=${String(r.ratio).padStart(5)}` +
	` Δbottom=${String(r.deltaBottom).padStart(7)} Δtop=${String(r.deltaTop).padStart(6)}` +
	` visH=${String(r.visH).padStart(6)} imgH=${String(r.imgH).padStart(6)} fit=${r.fit}` +
	` orbPast=${String(r.orbPastFrame).padStart(6)} ovf=${r.ovf}`;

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

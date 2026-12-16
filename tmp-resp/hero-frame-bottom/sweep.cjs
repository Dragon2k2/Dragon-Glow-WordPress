/* One page load per language, full sweep. Answers three things at once:
     1. Is the frame bottom aligned with the stats bottom at EVERY tier?
     2. Is the frame top still aligned with the badge top?
     3. Are mobile / tablet untouched?
   BEFORE = whatever the host serves, AFTER = the shipped >=1280px rule.
   (The host lags the working tree, so the rule is injected for the AFTER pass.) */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev';
const WIDTHS = [390, 640, 768, 1023, 1024, 1100, 1279, 1280, 1440];
const LANGS = ['en', 'de'];

const CANDIDATE = `@media (min-width:1280px){
  .dg-home-hero .dg-home-hero__visual { align-self: stretch; }
  .dg-home-hero .dg-home-hero__product-frame { height: 100%; }
}`;

async function probe(p) {
	return p.evaluate(() => {
		const f = (v) => +v.toFixed(1);
		const q = (s) => document.querySelector(s);
		const frame = q('.dg-home-hero__product-frame');
		const stats = q('.dg-home-hero__stats');
		const badge = q('.dg-home-hero__badge');
		if (!frame || !stats || !badge) return { error: 'not found' };
		const rf = frame.getBoundingClientRect();
		const rs = stats.getBoundingClientRect();
		const rb = badge.getBoundingClientRect();
		return {
			frameH: f(rf.height),
			ratio: f(rf.width / rf.height),
			dTop: f(rf.top - rb.top),
			dBottom: f(rf.bottom - rs.bottom),
			visible: rf.height > 1,
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	});
}

async function run(browser, lang) {
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 1200 } });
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
	await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__product-frame', { state: 'attached' });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(250);

	const sweep = async () => {
		const out = [];
		for (const w of WIDTHS) {
			await p.setViewportSize({ width: w, height: 1200 });
			await p.waitForTimeout(90);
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
	r.error
		? `  ${String(r.w).padStart(5)}px ${r.error}`
		: `  ${String(r.w).padStart(5)}px frameH=${String(r.frameH).padStart(6)} ratio=${String(r.ratio).padStart(5)}` +
		  ` Δtop=${String(r.dTop).padStart(7)} Δbottom=${String(r.dBottom).padStart(7)} ovf=${r.ovf}`;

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

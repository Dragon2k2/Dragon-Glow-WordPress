/* Desktop hero: is the product frame's TOP edge on the same line as the badge
   pill's TOP edge? One page load per language, two viewports. ~6s total. */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev';
const VIEWPORTS = [1440, 1280];
const LANGS = ['en', 'de'];

async function probe(p) {
	return p.evaluate(() => {
		const f = (v) => +v.toFixed(1);
		const g = (s) => document.querySelector(s);
		const r = (s) => (g(s) ? g(s).getBoundingClientRect() : null);
		const hero = r('.dg-home-hero');
		const copy = r('.dg-home-hero__copy');
		const vis = r('.dg-home-hero__visual');
		const badge = r('.dg-home-hero__badge');
		const frame = r('.dg-home-hero__product-frame');
		const hcs = getComputedStyle(g('.dg-home-hero'));
		const vcs = getComputedStyle(g('.dg-home-hero__visual'));
		return {
			align: hcs.alignItems,
			visualAlignSelf: vcs.alignSelf,
			heroH: f(hero.height),
			copyH: f(copy.height),
			visH: f(vis.height),
			copyTop: f(copy.top),
			visTop: f(vis.top),
			badgeTop: f(badge.top),
			frameTop: f(frame.top),
			frameH: f(frame.height),
			frameW: f(frame.width),
			delta: f(frame.top - badge.top),
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	});
}

const fmt = (r) =>
	`${String(r.w).padStart(5)}px align=${r.align.padEnd(7)} self=${r.visualAlignSelf.padEnd(5)}` +
	` copyH=${String(r.copyH).padStart(6)} visH=${String(r.visH).padStart(6)}` +
	` badgeTop=${String(r.badgeTop).padStart(6)} frameTop=${String(r.frameTop).padStart(6)} Δ=${String(r.delta).padStart(6)}` +
	` frame=${r.frameW}x${r.frameH} ovf=${r.ovf}`;

async function run(browser, lang) {
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
	const p = await ctx.newPage();
	await p.route('**/*', (r) => {
		const t = r.request().resourceType();
		const u = r.request().url();
		if (t === 'image' || /analytics|gtag|facebook|doubleclick/.test(u)) return r.abort();
		if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return r.abort();
		return r.continue();
	});
	await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__product-frame', { state: 'attached' });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(200);
	const out = { before: [], after: [] };
	for (const w of VIEWPORTS) {
		await p.setViewportSize({ width: w, height: 1000 });
		await p.waitForTimeout(120);
		out.before.push({ w, ...(await probe(p)) });
	}
	// The live host still serves the pre-change CSS; append only the new rule.
	await p.addStyleTag({
		content: `@media (min-width: 1280px){.dg-home-hero .dg-home-hero__visual{align-self:start}}`,
	});
	await p.waitForTimeout(150);
	for (const w of VIEWPORTS) {
		await p.setViewportSize({ width: w, height: 1000 });
		await p.waitForTimeout(120);
		out.after.push({ w, ...(await probe(p)) });
	}
	await ctx.close();
	return out;
}

(async () => {
	const t0 = Date.now();
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const all = await Promise.all(LANGS.map((l) => run(browser, l).then((r) => [l, r])));
	for (const [lang, { before, after }] of all) {
		console.log(`\n### ${lang.toUpperCase()}  BEFORE`);
		for (const r of before) console.log(fmt(r));
		console.log(`### ${lang.toUpperCase()}  AFTER`);
		for (const r of after) console.log(fmt(r));
	}
	console.log(`\nelapsed ${((Date.now() - t0) / 1000).toFixed(1)}s`);
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});

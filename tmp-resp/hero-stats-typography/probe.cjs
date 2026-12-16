/* Laptop stat typography: what sizes are computed now, vs what desktop uses.
   One page load per language, before + after (after = desktop values forced in
   at the laptop tier, i.e. the effect of deleting the laptop overrides).
   Reduced motion keeps the orb still. ~9s. */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev';
const WIDTHS = [1024, 1100, 1279, 1280];
const LANGS = ['en', 'de'];

// What the laptop tier would compute if its font-size overrides were deleted
// (the desktop values, which live in the >=1280 block + the base rules).
const DESKTOP_VALUES = `@media (min-width:1024px) and (max-width:1279px){
  .dg-home-hero .dg-home-hero__stat-label { font-size: 1rem; line-height: 1.6; }
  .dg-home-hero .dg-home-hero__stat-caption {
    font-size: 1rem; line-height: 1.6; letter-spacing: .01em; max-width: none;
  }
  html:lang(de) .dg-home-hero .dg-home-hero__stat-label { font-size: .875rem; }
  html:lang(de) .dg-home-hero .dg-home-hero__stat-caption { font-size: .875rem; line-height: 1.6; }
}`;

async function probe(p) {
	return p.evaluate(() => {
		const f = (v) => +v.toFixed(2);
		const q = (s) => document.querySelector(s);
		const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
		const values = [...document.querySelectorAll('.dg-home-hero__stat-value')];
		const cap = q('.dg-home-hero__stat-caption');
		const stars = q('.dg-home-hero__stat--rating .dg-stars');
		const stats = q('.dg-home-hero__stats');
		const copy = q('.dg-home-hero__copy');
		const frame = q('.dg-home-hero__product-frame');
		const cs = (el) => (el ? getComputedStyle(el) : null);
		const star = q('.dg-home-hero__stat--rating .material-symbols-outlined');
		const rowRects = (el) => {
			const r = document.createRange();
			r.selectNodeContents(el);
			return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1).length;
		};
		return {
			valueFs: cs(values[0]) && cs(values[0]).fontSize,
			labelFs: cs(labels[0]) && cs(labels[0]).fontSize,
			labelLh: cs(labels[0]) && cs(labels[0]).lineHeight,
			labelLines: labels.map(rowRects),
			captionFs: cs(cap) && cs(cap).fontSize,
			captionLh: cs(cap) && cs(cap).lineHeight,
			captionLines: rowRects(cap),
			captionMaxW: cs(cap) && cs(cap).maxWidth,
			starSize: cs(star) && cs(star).fontSize,
			statsH: f(stats.getBoundingClientRect().height),
			statsW: f(stats.getBoundingClientRect().width),
			copyW: f(copy.getBoundingClientRect().width),
			statsRight: f(stats.getBoundingClientRect().right),
			copyRight: f(copy.getBoundingClientRect().right),
			frameH: f(frame.getBoundingClientRect().height),
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	});
}

async function run(browser, lang) {
	const ctx = await browser.newContext({ viewport: { width: 1280, height: 1400 } });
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
	await p.addStyleTag({ content: DESKTOP_VALUES });
	await p.waitForTimeout(200);
	const after = await sweep();
	await ctx.close();
	return { before, after };
}

const fmt = (r) =>
	`  ${String(r.w).padStart(5)}px value=${r.valueFs} label=${r.labelFs}/${r.labelLh} lines=${JSON.stringify(r.labelLines)}` +
	` cap=${r.captionFs}/${r.captionLh} lines=${r.captionLines} maxW=${r.captionMaxW} star=${r.starSize}` +
	` statsH=${String(r.statsH).padStart(6)} frameH=${String(r.frameH).padStart(6)}` +
	` inCol=${r.statsRight <= r.copyRight + 0.5} ovf=${r.ovf}`;

(async () => {
	const t0 = Date.now();
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const all = await Promise.all(LANGS.map((l) => run(browser, l).then((r) => [l, r])));
	for (const [lang, { before, after }] of all) {
		console.log(`\n### ${lang.toUpperCase()}  BEFORE (laptop overrides active)`);
		before.forEach((r) => console.log(fmt(r)));
		console.log(`### ${lang.toUpperCase()}  AFTER  (desktop values forced)`);
		after.forEach((r) => console.log(fmt(r)));
	}
	console.log(`\nelapsed ${((Date.now() - t0) / 1000).toFixed(1)}s`);
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});

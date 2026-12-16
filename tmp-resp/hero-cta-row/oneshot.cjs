/* ONE-SHOT: hero CTA row at the laptop tier, before vs after, in a single
   page load. The live host still serves the old CSS (ver 1.19.97), so the
   "after" pass appends ONLY the new rules — never the whole theme files, which
   would flip the Tailwind CDN cascade and collapse the hero grid.

   Runtime: one goto, then a viewport loop twice. ~6s total. */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev';
const VIEWPORTS = [1023, 1024, 1100, 1279, 1280];
const LANGS = ['en', 'de'];

// Exactly the block added to home.css (laptop tier). Kept verbatim so the
// measurement reflects the shipped rule, not a re-typed approximation.
const AFTER = `
@media (min-width: 1024px) and (max-width: 1279px) {
  .dg-home-hero .flex.flex-wrap.items-center.gap-4.pt-2.w-full {
    flex-wrap: nowrap; flex-direction: row; gap: 0.625rem;
  }
  .dg-home-hero .dg-home-hero__cta-primary,
  .dg-home-hero .dg-home-hero__cta-secondary {
    gap: 0.375rem; min-width: 0; font-size: 0.6875rem; white-space: nowrap;
  }
  .dg-home-hero .dg-home-hero__cta-primary { padding-inline: 0.875rem; }
  .dg-home-hero .dg-home-hero__cta-secondary { padding-inline: 0.75rem; }
  .dg-home-hero .dg-home-hero__cta-primary .material-symbols-outlined,
  .dg-home-hero .dg-home-hero__cta-secondary .material-symbols-outlined { font-size: 1rem; }
  html:lang(de) .dg-home-hero .flex.flex-wrap.items-center.gap-4.pt-2.w-full {
    flex-direction: column; flex-wrap: nowrap; align-items: flex-start; row-gap: 0.625rem;
  }
}
`;

async function probe(p) {
	return p.evaluate(() => {
		const f = (v) => +v.toFixed(1);
		const copy = document.querySelector('.dg-home-hero__copy');
		const a = document.querySelector('.dg-home-hero__cta-primary');
		const b = document.querySelector('.dg-home-hero__cta-secondary');
		if (!a || !b || !copy) return { error: 'not found' };
		const wrap = a.parentElement;
		const ra = a.getBoundingClientRect();
		const rb = b.getBoundingClientRect();
		const rc = copy.getBoundingClientRect();
		const lh = (el) => {
			const cs = getComputedStyle(el);
			const l = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
			return Math.round(el.getBoundingClientRect().height / l);
		};
		return {
			dir: getComputedStyle(wrap).flexDirection,
			copyW: f(rc.width),
			p1: f(ra.width),
			p2: f(rb.width),
			need: f(ra.width + rb.width + parseFloat(getComputedStyle(wrap).columnGap)),
			rows: Math.abs(f(ra.top) - f(rb.top)) < 2 ? 1 : 2,
			lines: lh(a) + '/' + lh(b),
			fs: getComputedStyle(a).fontSize,
			insideCol: f(Math.max(ra.right, rb.right)) <= f(rc.right) + 0.5,
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	});
}

async function run(browser, lang) {
	const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
	const p = await ctx.newPage();
	await p.route('**/*', (r) => {
		const t = r.request().resourceType();
		const u = r.request().url();
		if (t === 'image' || /analytics|gtag|facebook|doubleclick/.test(u)) return r.abort();
		if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return r.abort();
		return r.continue();
	});
	await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__cta-secondary', { state: 'attached' });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(150);

	const out = { before: [], after: [] };
	for (const w of VIEWPORTS) {
		await p.setViewportSize({ width: w, height: 1000 });
		await p.waitForTimeout(50);
		out.before.push({ w, ...(await probe(p)) });
	}

	await p.addStyleTag({ content: AFTER });
	await p.waitForTimeout(120);
	for (const w of VIEWPORTS) {
		await p.setViewportSize({ width: w, height: 1000 });
		await p.waitForTimeout(50);
		out.after.push({ w, ...(await probe(p)) });
	}
	await ctx.close();
	return out;
}

const fmt = (r) =>
	r.error
		? `  ${String(r.w).padStart(5)}px ${r.error}`
		: `  ${String(r.w).padStart(5)}px rows=${r.rows} dir=${r.dir.padEnd(6)} copy=${String(r.copyW).padStart(6)}` +
		  ` p1=${String(r.p1).padStart(6)} p2=${String(r.p2).padStart(6)} need=${String(r.need).padStart(6)}` +
		  ` lines=${r.lines} fs=${r.fs} inCol=${r.insideCol} ovf=${r.ovf}`;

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

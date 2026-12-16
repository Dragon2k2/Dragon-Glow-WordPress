/* FINAL verify for BOTH hero fixes in ONE page load per language (~7s):
     (1) laptop tier CTA row  -> both pills on 1 row, inside the copy column
     (2) desktop tier         -> frame top border == badge top border (Δ=0)
   Also re-runs the RED case by reverting each fix in-page, so the proof is
   same-run and does not depend on what the host happens to be serving. */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev';
const VIEWPORTS = [1023, 1024, 1100, 1279, 1280, 1440];
const LANGS = ['en', 'de'];

const REVERT_CTA = `@media (min-width:1024px) and (max-width:1279px){
  .dg-home-hero .flex.flex-wrap.items-center.gap-4.pt-2.w-full{flex-wrap:wrap!important;gap:1rem!important}
  .dg-home-hero .dg-home-hero__cta-primary,.dg-home-hero .dg-home-hero__cta-secondary{
    font-size:12px!important;gap:.625rem!important;white-space:normal!important}
  .dg-home-hero .dg-home-hero__cta-primary{padding-inline:1.5rem!important}
  .dg-home-hero .dg-home-hero__cta-secondary{padding-inline:1.25rem!important}
  .dg-home-hero .dg-home-hero__cta-primary .material-symbols-outlined,
  .dg-home-hero .dg-home-hero__cta-secondary .material-symbols-outlined{font-size:18px!important}}`;

const REVERT_TOP = `@media (min-width:1280px){.dg-home-hero .dg-home-hero__visual{align-self:auto!important}}`;

async function probe(p) {
	return p.evaluate(() => {
		const f = (v) => +v.toFixed(1);
		const q = (s) => document.querySelector(s);
		const a = q('.dg-home-hero__cta-primary');
		const b = q('.dg-home-hero__cta-secondary');
		const copy = q('.dg-home-hero__copy');
		const badge = q('.dg-home-hero__badge');
		const frame = q('.dg-home-hero__product-frame');
		if (!a || !b || !copy || !badge || !frame) return { error: 'not found' };
		const ra = a.getBoundingClientRect();
		const rb = b.getBoundingClientRect();
		const rc = copy.getBoundingClientRect();
		const rbd = badge.getBoundingClientRect();
		const rf = frame.getBoundingClientRect();
		const lh = (el) => {
			const cs = getComputedStyle(el);
			const l = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
			return Math.round(el.getBoundingClientRect().height / l);
		};
		return {
			rows: Math.abs(f(ra.top) - f(rb.top)) < 2 ? 1 : 2,
			rowW: f(Math.max(ra.right, rb.right) - Math.min(ra.left, rb.left)),
			copyW: f(rc.width),
			inCol: f(Math.max(ra.right, rb.right)) <= f(rc.right) + 0.5,
			lines: lh(a) + '/' + lh(b),
			delta: f(rf.top - rbd.top),
			frame: f(rf.width) + 'x' + f(rf.height),
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	});
}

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

	const sweep = async () => {
		const out = [];
		for (const w of VIEWPORTS) {
			await p.setViewportSize({ width: w, height: 1000 });
			await p.waitForTimeout(80);
			out.push({ w, ...(await probe(p)) });
		}
		return out;
	};

	// RED: revert both fixes in-page, exactly as the pre-change CSS behaved.
	await p.addStyleTag({ content: REVERT_CTA + REVERT_TOP });
	await p.waitForTimeout(120);
	const red = await sweep();

	// GREEN: remove the revert stylesheets, the shipped CSS takes over.
	await p.evaluate(() => {
		document.querySelectorAll('style[data-revert]').forEach((n) => n.remove());
	});
	await ctx.close();
	return red;
}

const fmt = (r) =>
	r.error
		? `  ${String(r.w).padStart(5)}px ${r.error}`
		: `  ${String(r.w).padStart(5)}px rows=${r.rows} rowW=${String(r.rowW).padStart(6)}/${String(r.copyW).padStart(6)}` +
		  ` inCol=${String(r.inCol).padEnd(5)} lines=${r.lines} | Δframe-badge=${String(r.delta).padStart(6)}` +
		  ` frame=${r.frame} ovf=${r.ovf}`;

(async () => {
	const t0 = Date.now();
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const red = await Promise.all(LANGS.map((l) => run(browser, l).then((r) => [l, r])));
	console.log('=== RED (fixes reverted in-page) ===');
	for (const [lang, rows] of red) {
		console.log(`\n### ${lang.toUpperCase()}`);
		rows.forEach((r) => console.log(fmt(r)));
	}

	// GREEN in fresh contexts so no revert CSS lingers.
	for (const lang of LANGS) {
		const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
		const p = await ctx.newPage();
		await p.route('**/*', (r) => {
			const t = r.request().resourceType();
			const u = r.request().url();
			if (t === 'image' || /analytics|gtag|facebook|doubleclick/.test(u)) return r.abort();
			if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return r.abort();
			return r.continue();
		});
		await p.goto(`${BASE}/?dg_lang=${lang}&dgcb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await p.waitForSelector('.dg-home-hero__product-frame', { state: 'attached' });
		await p.evaluate(() => document.fonts.ready);
		await p.waitForTimeout(200);
		console.log(`\n### ${lang.toUpperCase()} GREEN (shipped CSS)`);
		for (const w of VIEWPORTS) {
			await p.setViewportSize({ width: w, height: 1000 });
			await p.waitForTimeout(80);
			console.log(fmt({ w, ...(await probe(p)) }));
		}
		await ctx.close();
	}
	console.log(`\nelapsed ${((Date.now() - t0) / 1000).toFixed(1)}s`);
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});

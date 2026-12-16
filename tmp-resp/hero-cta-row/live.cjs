/* Live-site probe (NO CSS override): what the host actually serves, at the
   laptop tier and just below it, in both languages.

   Answers: does the served CSS stack the hero CTAs, at which widths, and is
   the layout viewport (minus scrollbar) falling into a different tier than the
   nominal window width.

   Usage: node tmp-resp/hero-cta-row/live.cjs */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev';
const VIEWPORTS = [1280, 1279, 1100, 1024, 1015, 1009, 1000, 900, 768];
const LANGS = ['en', 'de'];

async function probe(p) {
	return p.evaluate(() => {
		const f = (v) => +v.toFixed(1);
		const wrap = document.querySelector('.dg-home-hero .flex.flex-wrap.items-center.gap-4.pt-2.w-full');
		const copy = document.querySelector('.dg-home-hero__copy');
		const a = document.querySelector('.dg-home-hero__cta-primary');
		const b = document.querySelector('.dg-home-hero__cta-secondary');
		if (!wrap || !a || !b || !copy) return { error: 'not found' };
		const cs = getComputedStyle(wrap);
		const ra = a.getBoundingClientRect();
		const rb = b.getBoundingClientRect();
		const rw = wrap.getBoundingClientRect();
		const rc = copy.getBoundingClientRect();
		const sa = getComputedStyle(a);
		return {
			inner: window.innerWidth,
			client: document.documentElement.clientWidth,
			dir: cs.flexDirection,
			gap: cs.columnGap,
			wrapW: f(rw.width),
			copyW: f(rc.width),
			p1: f(ra.width),
			p2: f(rb.width),
			p1w: sa.width === '' ? '' : sa.width,
			p1max: sa.maxWidth,
			rows: Math.abs(f(ra.top) - f(rb.top)) < 2 ? 1 : 2,
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	});
}

async function runLang(browser, lang) {
	const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 });
	const p = await ctx.newPage();
	await p.route('**/*', (route) => {
		const u = route.request().url();
		const type = route.request().resourceType();
		if (type === 'image' || /analytics|gtag|facebook|doubleclick/.test(u)) return route.abort();
		if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return route.abort();
		return route.continue();
	});
	await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__cta-secondary', { state: 'attached' });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(150);

	const rows = [];
	for (const w of VIEWPORTS) {
		await p.setViewportSize({ width: w, height: 1000 });
		await p.waitForTimeout(60);
		rows.push({ w, ...(await probe(p)) });
	}
	const cssHrefs = await p.evaluate(() =>
		[...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.href).filter((h) => /dragon-glow/.test(h))
	);
	await ctx.close();
	return { rows, cssHrefs };
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const all = await Promise.all(LANGS.map((lang) => runLang(browser, lang).then((r) => [lang, r])));
	for (const [lang, { rows, cssHrefs }] of all) {
		console.log(`\n### LIVE ${lang.toUpperCase()}`);
		for (const r of rows) {
			if (r.error) {
				console.log(`${String(r.w).padStart(5)}px ${r.error}`);
				continue;
			}
			console.log(
				`${String(r.w).padStart(5)}px rows=${r.rows} dir=${r.dir.padEnd(6)} inner=${r.inner} client=${r.client}` +
					` wrap=${String(r.wrapW).padStart(6)} copy=${String(r.copyW).padStart(6)} p1=${String(r.p1).padStart(6)} p2=${String(r.p2).padStart(6)}` +
					` cssW=${r.p1w} maxW=${r.p1max} gap=${r.gap} ovf=${r.ovf}`
			);
		}
		console.log('  css:', cssHrefs.join('\n       '));
	}
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});

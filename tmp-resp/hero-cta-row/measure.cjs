/* Hero CTA row — accurate harness.

   IMPORTANT: do NOT strip the live <link> stylesheets. Tailwind is a CDN
   <script> that injects its own <style> at RUNTIME, i.e. after the theme links,
   so the theme's file-loaded `.dg-home-hero { grid-template-columns: 1fr }`
   loses to `lg:grid-cols-12`. Re-injecting the theme files as <style> tags
   flips that order and collapses the hero grid to a single column (measured:
   12 tracks of 52px -> 6 tracks of 912px). This harness therefore measures the
   LIVE cascade and only appends the candidate CSS on top, exactly like a real
   shipped rule would apply.

   Usage:
     node tmp-resp/hero-cta-row/measure.cjs                  # before (no candidate)
     node tmp-resp/hero-cta-row/measure.cjs candidate.css    # with candidate
*/
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = 'https://dragonglow.freehosting.dev';
const VIEWPORTS = [1440, 1280, 1279, 1150, 1100, 1024];
const LANGS = ['en', 'de'];
const CANDIDATE = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : null;

async function probe(p) {
	return p.evaluate(() => {
		const f = (v) => +v.toFixed(1);
		const copy = document.querySelector('.dg-home-hero__copy');
		const wrap =
			document.querySelector('.dg-home-hero__actions') ||
			document.querySelector('.dg-home-hero .flex.flex-wrap.items-center.gap-4.pt-2.w-full');
		const a = document.querySelector('.dg-home-hero__cta-primary');
		const b = document.querySelector('.dg-home-hero__cta-secondary');
		if (!wrap || !a || !b || !copy) return { error: 'not found' };
		const ra = a.getBoundingClientRect();
		const rb = b.getBoundingClientRect();
		const rw = wrap.getBoundingClientRect();
		const rc = copy.getBoundingClientRect();
		const lineCount = (el) => {
			const cs = getComputedStyle(el);
			const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
			return Math.round(el.getBoundingClientRect().height / lh);
		};
		const ta = a.querySelector('[data-dg-loading-text]');
		const tb = b.querySelector('[data-dg-loading-text]');
		return {
			dir: getComputedStyle(wrap).flexDirection,
			gap: getComputedStyle(wrap).columnGap,
			wrapW: f(rw.width),
			copyW: f(rc.width),
			p1: { w: f(ra.width), top: f(ra.top), right: f(ra.right), fs: getComputedStyle(a).fontSize, pad: getComputedStyle(a).paddingLeft },
			p2: { w: f(rb.width), top: f(rb.top), right: f(rb.right), fs: getComputedStyle(b).fontSize, pad: getComputedStyle(b).paddingLeft },
			rows: Math.abs(f(ra.top) - f(rb.top)) < 2 ? 1 : 2,
			lines: { a: lineCount(a), b: lineCount(b) },
			tw: { a: ta ? f(ta.getBoundingClientRect().width) : null, b: tb ? f(tb.getBoundingClientRect().width) : null },
			cols: getComputedStyle(document.querySelector('.dg-home-hero')).gridTemplateColumns,
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	});
}

async function runLang(browser, lang) {
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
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
	await p.waitForTimeout(200);
	if (CANDIDATE) {
		await p.addStyleTag({ content: CANDIDATE });
		await p.waitForTimeout(120);
	}
	const rows = [];
	for (const w of VIEWPORTS) {
		await p.setViewportSize({ width: w, height: 1000 });
		await p.waitForTimeout(70);
		rows.push({ w, ...(await probe(p)) });
	}
	await ctx.close();
	return rows;
}

(async () => {
	const t0 = Date.now();
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const all = await Promise.all(LANGS.map((lang) => runLang(browser, lang).then((rows) => [lang, rows])));
	for (const [lang, rows] of all) {
		console.log(`\n### ${lang.toUpperCase()}${CANDIDATE ? ' (candidate)' : ' (baseline)'}`);
		for (const r of rows) {
			if (r.error) {
				console.log(`${String(r.w).padStart(5)}px ${r.error}`);
				continue;
			}
			console.log(
				`${String(r.w).padStart(5)}px rows=${r.rows} dir=${r.dir.padEnd(6)} copy=${String(r.copyW).padStart(6)} wrap=${String(r.wrapW).padStart(6)}` +
					` p1=${String(r.p1.w).padStart(6)}(txt ${String(r.tw.a).padStart(5)}, ${r.p1.fs}/${r.p1.pad})` +
					` p2=${String(r.p2.w).padStart(6)}(txt ${String(r.tw.b).padStart(5)}, ${r.p2.fs}/${r.p2.pad})` +
					` lines=${r.lines.a}/${r.lines.b} gap=${r.gap} ovf=${r.ovf}`
			);
		}
	}
	console.log(`\nelapsed ${((Date.now() - t0) / 1000).toFixed(1)}s`);
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});

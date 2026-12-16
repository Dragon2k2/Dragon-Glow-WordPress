/* True before/after for THIS change only: serve the edited CSS, then serve it
   again with the deleted laptop-tier rules re-added. Same page, same fonts, so
   the delta is exactly today's edit. ~10s. */
const { chromium } = require('playwright');
const fs = require('fs');

const home = fs.readFileSync('wp-content/themes/dragon-glow/assets/css/home.css', 'utf8');
const style = fs.readFileSync('wp-content/themes/dragon-glow/style.css', 'utf8');

// The rules deleted from the laptop tier, tokens inlined (the tokens themselves
// were removed from style.css too).
const RESTORED = `
@media (min-width:1024px) and (max-width:1279px){
  .dg-home-hero .dg-home-hero__stat-label { font-size: .75rem; line-height: 1.35; }
  .dg-home-hero .dg-home-hero__stat-caption {
    max-width: 11rem; font-size: .75rem; letter-spacing: .01em; line-height: 1.6;
  }
  html:lang(de) .dg-home-hero .dg-home-hero__stat-label { font-size: .6875rem; }
  html:lang(de) .dg-home-hero .dg-home-hero__stat-caption { font-size: .6875rem; line-height: 1.35; }
}`;

const probe = () =>
	(function () {
		const f = (v) => +(+v).toFixed(2);
		const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
		const cap = document.querySelector('.dg-home-hero__stat-caption');
		const stats = document.querySelector('.dg-home-hero__stats').getBoundingClientRect();
		const copy = document.querySelector('.dg-home-hero__copy').getBoundingClientRect();
		const frame = document.querySelector('.dg-home-hero__product-frame').getBoundingClientRect();
		const lines = (el) => {
			const r = document.createRange();
			r.selectNodeContents(el);
			return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1).length;
		};
		return {
			labelFs: getComputedStyle(labels[0]).fontSize,
			capFs: getComputedStyle(cap).fontSize,
			lines: labels.map(lines),
			capLines: lines(cap),
			statsH: f(stats.height),
			copyH: f(copy.height),
			frameH: f(frame.height),
			statsBottom: f(stats.bottom),
			frameBottom: f(frame.bottom),
			// >0 → frame sticks out BELOW the stats row
			overhang: f(frame.bottom - stats.bottom),
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	})();

async function load(browser, lang, w, extraCss) {
	const ctx = await browser.newContext({ viewport: { width: w, height: 1000 } });
	const p = await ctx.newPage();
	await p.emulateMedia({ reducedMotion: 'reduce' });
	await p.route('**/*', (r) => {
		const u = r.request().url();
		if (/assets\/css\/home\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: home });
		if (/themes\/dragon-glow\/style\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: style });
		if (/analytics|gtag|facebook/.test(u)) return r.abort();
		if (r.request().resourceType() === 'image') return r.abort();
		return r.continue();
	});
	await p.goto(`https://dragonglow.freehosting.dev/?dg_lang=${lang}&cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__stats');
	await p.evaluate(() => document.fonts.ready);
	if (extraCss) await p.addStyleTag({ content: extraCss });
	await p.waitForTimeout(320);
	const r = await p.evaluate(probe);
	await ctx.close();
	return r;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const jobs = [];
	for (const lang of ['en', 'de']) for (const w of [1024, 1100, 1279]) jobs.push([lang, w]);

	const rows = await Promise.all(
		jobs.map(async ([lang, w]) => {
			const after = await load(browser, lang, w, null);
			const before = await load(browser, lang, w, RESTORED);
			return [lang, w, before, after];
		}),
	);
	rows.sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0].localeCompare(b[0])));

	const line = (tag, r) =>
		`${tag.padEnd(7)} label=${r.labelFs.padStart(5)} cap=${r.capFs.padStart(5)} wraps=${JSON.stringify(r.lines)}/${r.capLines}` +
		` statsH=${String(r.statsH).padStart(6)} copyH=${String(r.copyH).padStart(6)} frameH=${String(r.frameH).padStart(5)}` +
		` overhang=${String(r.overhang).padStart(7)} ovf=${r.ovf}`;

	for (const [lang, w, before, after] of rows) {
		console.log(`\n${lang} ${w}px`);
		console.log(`  ${line('before', before)}`);
		console.log(`  ${line('after', after)}`);
		console.log(`  Δ statsH=${(after.statsH - before.statsH).toFixed(2)}  Δ copyH=${(after.copyH - before.copyH).toFixed(2)}  Δ overhang=${(after.overhang - before.overhang).toFixed(2)}`);
	}
	await browser.close();
})();

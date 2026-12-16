/* Verify the edited home.css/style.css from disk against the live page by
   fulfilling the CSS requests with the local file bodies (order preserved, so
   no cascade flip vs Tailwind CDN).
   Goal: every typographic property of the hero proof stats at the laptop tier
   (1024–1279px) must equal the desktop tier (>=1280px) for the same language.
   ~10s total. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = 'https://dragonglow.freehosting.dev';
const ROOT = 'wp-content/themes/dragon-glow';
const WIDTHS = [1023, 1024, 1100, 1279, 1280, 1440];
const LANGS = ['en', 'de'];

const LOCAL = {
	'home.css': fs.readFileSync(path.join(ROOT, 'assets/css/home.css'), 'utf8'),
	'style.css': fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8'),
};

const PROPS = ['fontSize', 'lineHeight', 'letterSpacing', 'fontWeight', 'maxWidth'];

const probe = () =>
	// eslint-disable-next-line no-undef
	(function () {
		const f = (v) => +(+v).toFixed(2);
		const q = (s) => document.querySelector(s);
		const pick = (el) => {
			if (!el) return null;
			const cs = getComputedStyle(el);
			const o = {};
			for (const p of ['fontSize', 'lineHeight', 'letterSpacing', 'fontWeight', 'maxWidth']) o[p] = cs[p];
			// line count of the rendered text (excludes leading/padding)
			const r = document.createRange();
			r.selectNodeContents(el);
			o.lines = [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1).length;
			o.box = f(el.getBoundingClientRect().height);
			return o;
		};
		const stats = q('.dg-home-hero__stats');
		const copy = q('.dg-home-hero__copy');
		const frame = q('.dg-home-hero__product-frame');
		const rStats = stats.getBoundingClientRect();
		const rCopy = copy.getBoundingClientRect();
		return {
			value: pick(q('.dg-home-hero__stat-value')),
			label: pick(q('.dg-home-hero__stat-label')),
			caption: pick(q('.dg-home-hero__stat-caption')),
			star: pick(q('.dg-home-hero__stat--rating .material-symbols-outlined')),
			half: pick(q('.dg-home-hero__stat--rating .dg-star-half')),
			statsH: f(rStats.height),
			statsW: f(rStats.width),
			insideCopy: rStats.right <= rCopy.right + 0.5,
			copyW: f(rCopy.width),
			frameH: f(frame.getBoundingClientRect().height),
			frameTop: f(frame.getBoundingClientRect().top),
			copyBottom: f(rCopy.bottom),
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	})();

async function run(browser, lang) {
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 1500 } });
	const p = await ctx.newPage();
	await p.emulateMedia({ reducedMotion: 'reduce' });
	await p.route('**/*', (r) => {
		const u = r.request().url();
		const t = r.request().resourceType();
		if (/assets\/css\/home\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css; charset=utf-8', body: LOCAL['home.css'] });
		if (/themes\/dragon-glow\/style\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css; charset=utf-8', body: LOCAL['style.css'] });
		if (/analytics|gtag|facebook|doubleclick|hotjar/.test(u)) return r.abort();
		if (t === 'image' && !/hero|glaze/i.test(u)) return r.abort();
		if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni|material/i.test(u)) return r.abort();
		return r.continue();
	});
	await p.goto(`${BASE}/?dg_lang=${lang}&cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__stats', { state: 'attached' });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(350);
	const out = [];
	for (const w of WIDTHS) {
		await p.setViewportSize({ width: w, height: 1500 });
		await p.waitForTimeout(120);
		out.push({ w, ...(await p.evaluate(probe)) });
	}
	await ctx.close();
	return out;
}

const cmp = (a, b) => PROPS.filter((k) => a[k] !== b[k]).map((k) => `${k}: ${a[k]} != ${b[k]}`);

(async () => {
	const t0 = Date.now();
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const res = await Promise.all(LANGS.map((l) => run(browser, l).then((r) => [l, r])));
	let fails = 0;

	for (const [lang, rows] of res) {
		const desk = rows.find((r) => r.w === 1280);
		console.log(`\n===== ${lang.toUpperCase()} =====`);
		for (const r of rows) {
			const tier = r.w < 1024 ? 'tablet' : r.w < 1280 ? 'LAPTOP' : 'desktop';
			const diffs = [
				...cmp(desk.label, r.label).map((d) => `label.${d}`),
				...cmp(desk.caption, r.caption).map((d) => `caption.${d}`),
				...cmp(desk.value, r.value).map((d) => `value.${d}`),
				...cmp(desk.star, r.star).map((d) => `star.${d}`),
				...cmp(desk.half, r.half).map((d) => `half.${d}`),
			];
			const mustMatch = r.w >= 1024;
			const ok = !mustMatch || diffs.length === 0;
			if (!ok) fails++;
			console.log(
				`${ok ? 'PASS' : 'FAIL'} ${String(r.w).padStart(5)}px ${tier.padEnd(7)}` +
					` value=${r.value.fontSize.padStart(5)} label=${r.label.fontSize.padStart(5)}/${r.label.lineHeight.padStart(7)}x${r.label.lines}` +
					` cap=${r.caption.fontSize.padStart(5)}/${r.caption.lineHeight.padStart(7)}x${r.caption.lines} capMax=${r.caption.maxWidth}` +
					` star=${r.star.fontSize} statsH=${String(r.statsH).padStart(6)} inside=${r.insideCopy} ovf=${r.ovf}`,
			);
			if (mustMatch && !ok) console.log(`        diffs vs 1280 → ${diffs.join(' | ')}`);
		}
	}
	console.log(`\n${fails === 0 ? 'ALL PASS' : fails + ' FAILING VIEWPORT(S)'}   (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
	await browser.close();
	process.exit(fails === 0 ? 0 : 1);
})().catch((e) => {
	console.error(e);
	process.exit(1);
});

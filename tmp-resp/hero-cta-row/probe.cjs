/* Diagnostic: hero CTA row geometry inside the copy column.
   Measures the copy column width, the wrap box, each pill's top/size, and
   whether anything overflows — to prove WHERE the two pills stop sharing a row.

   Usage: node tmp-resp/hero-cta-row/probe.cjs [candidate.css]
   Candidate CSS is injected AFTER the on-disk theme CSS (after-check). */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const THEME_CSS = ['style.css', 'assets/css/main.css', 'assets/css/home.css'];
const BASE = 'https://dragonglow.freehosting.dev';
const VIEWPORTS = [1440, 1280, 1279, 1100, 1024];
const LANGS = ['en', 'de'];
const CANDIDATE = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : null;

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
		return {
			lang: document.documentElement.lang,
			dir: cs.flexDirection,
			wrapCss: cs.width,
			wrapW: f(rw.width),
			copyW: f(rc.width),
			copyRight: f(rc.right),
			pill1: { w: f(ra.width), top: f(ra.top), left: f(ra.left), right: f(ra.right) },
			pill2: { w: f(rb.width), top: f(rb.top), left: f(rb.left), right: f(rb.right) },
			rows: Math.abs(f(ra.top) - f(rb.top)) < 2 ? 1 : 2,
			row: a.innerText.replace(/\s+/g, ' ').trim() + ' | ' + b.innerText.replace(/\s+/g, ' ').trim(),
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
			maxRight: f(Math.max(ra.right, rb.right)),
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
	await p.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|home))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of THEME_CSS) await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
	if (CANDIDATE) await p.addStyleTag({ content: CANDIDATE });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(150);

	const rows = [];
	for (const w of VIEWPORTS) {
		await p.setViewportSize({ width: w, height: 1000 });
		await p.waitForTimeout(60);
		rows.push({ w, ...(await probe(p)) });
	}
	await ctx.close();
	return rows;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const all = await Promise.all(LANGS.map((lang) => runLang(browser, lang).then((rows) => [lang, rows])));
	for (const [lang, rows] of all) {
		console.log(`\n### ${lang.toUpperCase()}${CANDIDATE ? ' (candidate)' : ''}`);
		for (const r of rows) {
			if (r.error) {
				console.log(`${String(r.w).padStart(5)}px ${r.error}`);
				continue;
			}
			console.log(
				`${String(r.w).padStart(5)}px rows=${r.rows} dir=${r.dir.padEnd(6)} wrap=${String(r.wrapW).padStart(6)} (css ${r.wrapCss}) copy=${String(r.copyW).padStart(6)}` +
					`  p1=${String(r.pill1.w).padStart(6)}@x${String(r.pill1.left).padStart(6)} y${String(r.pill1.top).padStart(4)}` +
					`  p2=${String(r.pill2.w).padStart(6)}@x${String(r.pill2.left).padStart(6)} y${String(r.pill2.top).padStart(4)}` +
					`  maxR=${String(r.maxRight).padStart(6)} copyR=${String(r.copyRight).padStart(6)} ovf=${r.ovf}`
			);
		}
	}
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});

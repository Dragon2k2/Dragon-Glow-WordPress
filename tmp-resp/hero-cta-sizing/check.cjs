/* FAST check: hero CTA row (primary + secondary) at laptop and desktop tiers.
   One page load per language, then setViewportSize() in a loop; local theme CSS
   is injected over the live one so we measure the working tree, not the host.

   Answers: do both pills fit on one row, what is each pill's size, does the row
   overflow the copy column, and how many rows does it occupy.
   Runtime target: ~10-15s. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const THEME_CSS = ['style.css', 'assets/css/main.css', 'assets/css/home.css'];
const BASE = 'https://dragonglow.freehosting.dev';
const VIEWPORTS = [1440, 1280, 1279, 1100, 1024];
const LANGS = ['en', 'de'];

async function probe(p) {
	return p.evaluate(() => {
		const wrap = document.querySelector('.dg-home-hero .flex.flex-wrap.items-center.gap-4.pt-2.w-full');
		const a = document.querySelector('.dg-home-hero__cta-primary');
		const b = document.querySelector('.dg-home-hero__cta-secondary');
		if (!wrap || !a || !b) return { error: 'CTA not found' };
		const cs = getComputedStyle(wrap);
		const ra = a.getBoundingClientRect();
		const rb = b.getBoundingClientRect();
		const rw = wrap.getBoundingClientRect();
		const sa = getComputedStyle(a);
		const sb = getComputedStyle(b);
		const fin = (v) => +v.toFixed(1);
		return {
			dir: cs.flexDirection,
			rows: Math.abs(fin(ra.top) - fin(rb.top)) < 2 ? 1 : 2,
			ra: { w: fin(ra.width), h: fin(ra.height), top: fin(ra.top), left: fin(ra.left) },
			rb: { w: fin(rb.width), h: fin(rb.height), top: fin(rb.top), left: fin(rb.left) },
			wrapW: fin(rw.width),
			need: fin(ra.width + rb.width + 16),
			fs: sa.fontSize + ' / ' + sb.fontSize,
			pad: sa.paddingLeft + ' / ' + sb.paddingLeft,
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
	await p.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|home))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of THEME_CSS) await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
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
	const t0 = Date.now();
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const all = await Promise.all(LANGS.map((lang) => runLang(browser, lang).then((rows) => [lang, rows])));
	for (const [lang, rows] of all) {
		console.log(`\n### ${lang.toUpperCase()}`);
		for (const r of rows) {
			if (r.error) {
				console.log(`${String(r.w).padStart(5)}px  ${r.error}`);
				continue;
			}
			console.log(
				`${String(r.w).padStart(5)}px dir=${r.dir.padEnd(6)} rows=${r.rows}` +
					`  pill1=${String(r.ra.w).padStart(6)}x${String(r.ra.h).padStart(4)}` +
					`  pill2=${String(r.rb.w).padStart(6)}x${String(r.rb.h).padStart(4)}` +
					`  need=${String(r.need).padStart(6)} col=${String(r.wrapW).padStart(6)}` +
					`  fs=${r.fs} pad=${r.pad}  ovf=${r.ovf}`
			);
		}
	}
	console.log(`\nelapsed ${((Date.now() - t0) / 1000).toFixed(1)}s`);
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});

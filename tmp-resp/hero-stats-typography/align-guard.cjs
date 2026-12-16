/* Regression guard for the two earlier hero alignments, using the on-disk CSS:
   1) badge top border vs product-frame top border (must be flush)
   2) product-frame bottom border vs the glyph foot of the second stat label
   Also records the copy/frame heights so a taller stats row is visible.
   ~7s. */
const { chromium } = require('playwright');
const fs = require('fs');

const home = fs.readFileSync('wp-content/themes/dragon-glow/assets/css/home.css', 'utf8');
const style = fs.readFileSync('wp-content/themes/dragon-glow/style.css', 'utf8');

const probe = () =>
	(function () {
		const f = (v) => +(+v).toFixed(2);
		const badge = document.querySelector('.dg-home-hero__badge');
		const frame = document.querySelector('.dg-home-hero__product-frame');
		const copy = document.querySelector('.dg-home-hero__copy');
		const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
		const target = labels[1] || labels[0];
		const r = document.createRange();
		r.selectNodeContents(target);
		const last = [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1).pop();
		// Range rects are text-box rects: they already exclude the trailing
		// half-leading below the last line. Do NOT subtract it again.
		const glyphFoot = last.bottom;
		const b = badge.getBoundingClientRect();
		const fr = frame.getBoundingClientRect();
		const c = copy.getBoundingClientRect();
		return {
			dTop: f(fr.top - b.top),
			dBottom: f(fr.bottom - glyphFoot),
			statsH: f(document.querySelector('.dg-home-hero__stats').getBoundingClientRect().height),
			copyH: f(c.height),
			frameH: f(fr.height),
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	})();

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const jobs = [];
	for (const lang of ['en', 'de'])
		for (const w of [1024, 1100, 1279, 1280, 1440]) jobs.push([lang, w]);

	const results = await Promise.all(
		jobs.map(async ([lang, w]) => {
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
			await p.waitForSelector('.dg-home-hero__product-frame');
			await p.evaluate(() => document.fonts.ready);
			await p.waitForTimeout(350);
			const r = await p.evaluate(probe);
			await ctx.close();
			return [lang, w, r];
		}),
	);

	results.sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0].localeCompare(b[0])));
	let bad = 0;
	for (const [lang, w, r] of results) {
		const ok = Math.abs(r.dTop) <= 1 && Math.abs(r.dBottom) <= 1.5;
		if (!ok) bad++;
		console.log(
			`${ok ? 'PASS' : 'FAIL'} ${lang} ${String(w).padStart(5)}px  badgeTopΔ=${String(r.dTop).padStart(6)}  glyphFootΔ=${String(r.dBottom).padStart(6)}` +
				`  statsH=${String(r.statsH).padStart(6)} copyH=${String(r.copyH).padStart(6)} frameH=${String(r.frameH).padStart(6)} ovf=${r.ovf}`,
		);
	}
	console.log(bad === 0 ? 'ALIGNMENT OK' : `${bad} MISALIGNED`);
	await browser.close();
	process.exit(bad === 0 ? 0 : 1);
})();

/* Laptop tier (1024–1279px): where does the frame bottom sit relative to the
   glyph foot of "Continuous Lipid Hydration"? Also records the visual column
   width so the resulting aspect ratio is visible. On-disk CSS is served in
   place of the remote copies. ~10s. */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const home = fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8');
const style = fs.readFileSync(`${TREE}/style.css`, 'utf8');

const probe = () =>
	(function () {
		const f = (v) => +(+v).toFixed(2);
		const frame = document.querySelector('.dg-home-hero__product-frame');
		const visual = document.querySelector('.dg-home-hero__visual');
		const copy = document.querySelector('.dg-home-hero__copy');
		const badge = document.querySelector('.dg-home-hero__badge');
		const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
		const target = labels[1] || labels[0];
		const r = document.createRange();
		r.selectNodeContents(target);
		const rects = [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
		const foot = rects[rects.length - 1];
		const stats = document.querySelector('.dg-home-hero__stats');
		const fr = frame.getBoundingClientRect();
		const vr = visual.getBoundingClientRect();
		const cr = copy.getBoundingClientRect();
		const br = badge.getBoundingClientRect();
		const sr = stats.getBoundingClientRect();
		return {
			frameW: f(fr.width),
			frameH: f(fr.height),
			aspect: f(fr.width / fr.height),
			copyH: f(cr.height),
			statsH: f(sr.height),
			// negative → frame bottom ABOVE the glyph foot, positive → below
			dFoot: f(fr.bottom - foot.bottom),
			dStats: f(fr.bottom - sr.bottom),
			dBadgeTop: f(fr.top - br.top),
			visualW: f(vr.width),
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	})();

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const jobs = [];
	for (const lang of ['en', 'de']) for (const w of [1024, 1100, 1200, 1279]) jobs.push([lang, w]);
	const rows = await Promise.all(
		jobs.map(async ([lang, w]) => {
			const ctx = await browser.newContext({ viewport: { width: w, height: 1200 } });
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
			await p.waitForTimeout(320);
			const m = await p.evaluate(probe);
			await ctx.close();
			return [lang, w, m];
		}),
	);
	rows.sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0].localeCompare(b[0])));
	for (const [lang, w, m] of rows)
		console.log(
			`${lang} ${String(w).padStart(5)}px  frame ${m.frameW}×${m.frameH} (aspect ${m.aspect})  visualW=${m.visualW}` +
				`  copyH=${m.copyH} statsH=${m.statsH}  Δfoot=${String(m.dFoot).padStart(7)}  Δstats=${String(m.dStats).padStart(7)}` +
				`  ΔbadgeTop=${m.dBadgeTop}  ovf=${m.ovf}`,
		);
	await browser.close();
})();

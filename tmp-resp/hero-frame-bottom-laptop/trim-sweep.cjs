/* Sweep the bottom trim for the laptop tier (candidate C: frame absolute,
   filling the stretched visual column) and report the residual against the
   deepest glyph line of the proof stats, for several trims — one page load per
   (lang, width), trims applied in place. ~14s. */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const home = fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8');
const style = fs.readFileSync(`${TREE}/style.css`, 'utf8');

const C = `@media (min-width:1024px) and (max-width:1279px){
  .dg-home-hero .dg-home-hero__visual { align-self: stretch; }
  .dg-home-hero .dg-home-hero__product-frame {
    position: absolute; top: 0; left: 50%; transform: translateX(-50%);
    height: calc(100% - var(--trim));
  }
}`;

const probe = () =>
	(function () {
		const f = (v) => +(+v).toFixed(2);
		const rectsOf = (el) => {
			const r = document.createRange();
			r.selectNodeContents(el);
			return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
		};
		const frame = document.querySelector('.dg-home-hero__product-frame').getBoundingClientRect();
		const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
		const captions = [...document.querySelectorAll('.dg-home-hero__stat-caption')];
		const feet = [...labels, ...captions].map((el) => ({
			lines: rectsOf(el).length,
			foot: f(rectsOf(el).pop().bottom),
		}));
		const deepest = Math.max(...feet.map((x) => x.foot));
		const hyd = feet[1] ? feet[1].foot : deepest;
		return {
			frameBottom: f(frame.bottom),
			deepest,
			hyd,
			lines: feet.map((x) => x.lines),
			dDeepest: f(frame.bottom - deepest),
			dHydration: f(frame.bottom - hyd),
		};
	})();

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const caselist = [];
	for (const lang of ['en', 'de']) for (const w of [1024, 1100, 1200, 1279]) caselist.push([lang, w]);
	const TRIMS = [3, 4, 5, 6, 7];

	const rows = [];
	for (let i = 0; i < caselist.length; i += 2) {
		const batch = caselist.slice(i, i + 2);
		const done = await Promise.all(
			batch.map(async ([lang, w]) => {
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
				await p.addStyleTag({ content: C });
				await p.waitForTimeout(280);
				const perTrim = [];
				for (const t of TRIMS) {
					await p.evaluate((tt) => {
						document.querySelector('.dg-home-hero__product-frame').style.setProperty('--trim', tt + 'px');
					}, t);
					await p.waitForTimeout(60);
					perTrim.push([t, await p.evaluate(probe)]);
				}
				await ctx.close();
				return [lang, w, perTrim];
			}),
		);
		rows.push(...done);
	}

	rows.sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]);
	for (const [lang, w, perTrim] of rows) {
		const head = `lines=${JSON.stringify(perTrim[0][1].lines)}`;
		console.log(
			`${lang} ${String(w).padStart(5)}px ${head}  ` +
				perTrim.map(([t, m]) => `trim${t}:${String(m.dDeepest).padStart(6)}/${String(m.dHydration).padStart(6)}`).join('  '),
		);
	}
	console.log('\n(values = frame.bottom - foot ; left = deepest row line, right = Hydration label)');
	await browser.close();
})();

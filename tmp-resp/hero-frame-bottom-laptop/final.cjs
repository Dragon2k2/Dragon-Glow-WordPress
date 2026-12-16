/* Final gate for the laptop-tier frame alignment.

   The "before" variant is the CURRENT tree plus a small override that puts the
   laptop tier back the way it was (in-flow frame with the fixed 650px height),
   so the only difference between the two variants is exactly this edit — that
   is what makes the "other tiers unchanged" assertions meaningful.

   A) 1024–1279px: frame bottom on the deepest glyph line of the proof stats
      (the line the user means by "the foot of Hydration": the two labels share
      that line whenever they wrap to the same number of lines), |Δ| ≤ 1.5px;
      top flush with the badge; frame stays inside and centred in its column.
   B) 320–1023px and ≥1280px: geometry BIT-identical to the pre-edit state.
   ~35s. */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const home = fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8');
const style = fs.readFileSync(`${TREE}/style.css`, 'utf8');

const REVERT = `@media (min-width:1024px) and (max-width:1279px){
  .dg-home-hero .dg-home-hero__visual { align-self: start; position: static; }
  .dg-home-hero .dg-home-hero__product-frame {
    position: static; left: auto; transform: none; height: 40.625rem;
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
		const frame = document.querySelector('.dg-home-hero__product-frame');
		const visual = document.querySelector('.dg-home-hero__visual');
		const badge = document.querySelector('.dg-home-hero__badge');
		const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
		const hyd = labels.find((l) => /Lipid|Hydrat/i.test(l.textContent)) || labels[1] || labels[0];
		const feet = [...labels, ...document.querySelectorAll('.dg-home-hero__stat-caption')].map((el) => rectsOf(el).pop().bottom);
		const deepest = Math.max(...feet);
		const hydFoot = rectsOf(hyd).pop().bottom;
		const fr = frame.getBoundingClientRect();
		const vr = visual.getBoundingClientRect();
		const br = badge.getBoundingClientRect();
		return {
			fw: f(fr.width),
			fh: f(fr.height),
			ft: f(fr.top),
			fl: f(fr.left),
			vh: f(vr.height),
			dDeepest: f(fr.bottom - deepest),
			dHydration: f(fr.bottom - hydFoot),
			dBadgeTop: f(fr.top - br.top),
			insideCol: fr.left >= vr.left - 0.5 && fr.right <= vr.right + 0.5,
			centred: Math.abs(fr.left - vr.left - (vr.right - fr.right)) < 1.5,
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	})();

async function measure(browser, extraCss, lang, w) {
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
	if (extraCss) await p.addStyleTag({ content: extraCss });
	await p.waitForTimeout(300);
	const r = await p.evaluate(probe);
	await ctx.close();
	return r;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let fails = 0;

	for (const lang of ['en', 'de']) {
		console.log(`\n===== ${lang.toUpperCase()} =====`);
		const widths = [320, 390, 768, 1023, 1024, 1100, 1200, 1279, 1280, 1440];
		for (let i = 0; i < widths.length; i += 2) {
			const batch = widths.slice(i, i + 2);
			const done = await Promise.all(
				batch.map(async (w) => {
					const before = await measure(browser, REVERT, lang, w);
					const after = await measure(browser, null, lang, w);
					return [w, before, after];
				}),
			);
			for (const [w, before, after] of done) {
				const laptop = w >= 1024 && w <= 1279;
				if (laptop) {
					const ok =
						Math.abs(after.dDeepest) <= 1.5 &&
						Math.abs(after.dBadgeTop) <= 0.5 &&
						after.insideCol &&
						after.centred &&
						after.ovf === 0;
					if (!ok) fails++;
					console.log(
						`${ok ? 'PASS' : 'FAIL'} ${String(w).padStart(5)}px LAPTOP   frame=${after.fw}×${after.fh}` +
							`  Δdeepest=${String(after.dDeepest).padStart(6)}  ΔHydration=${String(after.dHydration).padStart(7)}` +
							`  Δbadge=${after.dBadgeTop}  inside=${after.insideCol} centred=${after.centred} ovf=${after.ovf}` +
							`   (was ${before.fw}×${before.fh}, Δdeepest ${before.dDeepest})`,
					);
				} else {
					const keys = ['fw', 'fh', 'ft', 'fl', 'vh', 'dDeepest', 'dHydration', 'dBadgeTop', 'ovf'];
					const diff = keys.filter((k) => before[k] !== after[k]);
					const ok = diff.length === 0;
					if (!ok) fails++;
					console.log(
						`${ok ? 'PASS' : 'FAIL'} ${String(w).padStart(5)}px unchanged` +
							(ok ? `   frame ${after.fw}×${after.fh}` : ` → ${diff.map((k) => `${k}: ${before[k]}→${after[k]}`).join(', ')}`),
					);
				}
			}
		}
	}
	console.log(`\n${fails === 0 ? 'ALL PASS' : fails + ' FAILING'}`);
	await browser.close();
	process.exit(fails === 0 ? 0 : 1);
})();

/* Per-column glyph foot at the laptop tier with candidate C applied, to see
   whether the two proof labels wrap to the same number of lines (i.e. whether
   "the foot of the Hydration label" and "the deepest line of the stats row"
   are the same horizontal line). */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const home = fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8');
const style = fs.readFileSync(`${TREE}/style.css`, 'utf8');

const C = `@media (min-width:1024px) and (max-width:1279px){
  .dg-home-hero .dg-home-hero__visual { align-self: stretch; }
  .dg-home-hero .dg-home-hero__product-frame {
    position: absolute; top: 0; left: 50%; transform: translateX(-50%);
    height: calc(100% - var(--hero-frame-bottom-trim));
  }
}`;

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	for (const [lang, w] of [
		['de', 1024],
		['de', 1100],
		['de', 1200],
		['en', 1100],
	]) {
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
		await p.waitForTimeout(300);
		const out = await p.evaluate(() => {
			const f = (v) => +(+v).toFixed(2);
			const rectsOf = (el) => {
				const r = document.createRange();
				r.selectNodeContents(el);
				return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
			};
			const stats = document.querySelector('.dg-home-hero__stats');
			const frame = document.querySelector('.dg-home-hero__product-frame').getBoundingClientRect();
			const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
			const captions = [...document.querySelectorAll('.dg-home-hero__stat-caption')];
			const deepest = Math.max(...labels.map((l) => rectsOf(l).pop().bottom));
			return {
				statsBottom: f(stats.getBoundingClientRect().bottom),
				frameBottom: f(frame.bottom),
				deepestText: f(deepest),
				labels: labels.map((l) => ({
					lines: rectsOf(l).length,
					width: f(l.getBoundingClientRect().width),
					foot: f(rectsOf(l).pop().bottom),
				})),
				caption: captions.length ? { lines: rectsOf(captions[0]).length, foot: f(rectsOf(captions[0]).pop().bottom) } : null,
			};
		});
		console.log(
			`${lang} ${w}px  statsBottom=${out.statsBottom} deepestText=${out.deepestText} frameBottom=${out.frameBottom}` +
				`  labels=${JSON.stringify(out.labels)} caption=${JSON.stringify(out.caption)}`,
		);
		await ctx.close();
	}
	await browser.close();
})();

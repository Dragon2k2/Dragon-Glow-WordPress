/* Why is the DE 1100px residual +18px with candidate C? Dump the bottom edge of
   each stats column (label column vs rating column) and the copy's own box. */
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
		['de', 1100],
		['de', 1024],
		['en', 1279],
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
			const stats = document.querySelector('.dg-home-hero__stats');
			const copy = document.querySelector('.dg-home-hero__copy');
			const cols = [...stats.children].map((c) => ({
				cls: String(c.className).replace('dg-home-hero__stat', '').trim() || '(plain)',
				bottom: f(c.getBoundingClientRect().bottom),
				top: f(c.getBoundingClientRect().top),
				h: f(c.getBoundingClientRect().height),
				text: c.textContent.trim().replace(/\s+/g, ' ').slice(0, 26),
			}));
			return {
				statsTop: f(stats.getBoundingClientRect().top),
				statsBottom: f(stats.getBoundingClientRect().bottom),
				statsH: f(stats.getBoundingClientRect().height),
				copyBottom: f(copy.getBoundingClientRect().bottom),
				frameBottom: f(document.querySelector('.dg-home-hero__product-frame').getBoundingClientRect().bottom),
				cols,
			};
		});
		console.log(`\n${lang} ${w}px`, JSON.stringify(out, null, 1));
		await ctx.close();
	}
	await browser.close();
})();

/* Final metric selection. Keep the pill's chrome identical to English (same
   padding 6px/10px, same gap 6px, same 16px line-height) and shrink only the
   German label's type — font-size and letter-spacing — which is the only thing
   that actually differs between the two languages. Sweeps the smallest useful
   combinations and reports gutter at the narrowest widths. ~14s. */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const home = fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8');
const style = fs.readFileSync(`${TREE}/style.css`, 'utf8');

const TIER = '@media (min-width:1024px) and (max-width:1279px){';
const SPEC = 'html:lang(de) .dg-home-hero .dg-home-hero__sticker span.font-label-sm';
const cand = (fs2, ls) => `${TIER}
  ${SPEC} { font-size: ${fs2}px; letter-spacing: ${ls}em; line-height: 16px; }
}`;

const probe = () =>
	(function () {
		const f = (v) => +(+v).toFixed(2);
		const frame = document.querySelector('.dg-home-hero__product-frame').getBoundingClientRect();
		const pills = [...document.querySelectorAll('.dg-home-hero__sticker')];
		const [a, b] = pills.map((p) => p.getBoundingClientRect());
		const labelOf = (el) =>
			[...el.children].find((s) => s.tagName === 'SPAN' && !s.classList.contains('material-symbols-outlined') && !s.classList.contains('w-2.5'));
		const rectsOf = (el) => {
			const r = document.createRange();
			r.selectNodeContents(el);
			return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
		};
		const labels = pills.map(labelOf);
		return {
			h1: f(a.height),
			h2: f(b.height),
			w1: f(a.width),
			w2: f(b.width),
			gutter: f(a.left - b.right),
			inside: a.right <= frame.right + 0.5 && b.left >= frame.left - 0.5,
			lines: labels.map((l) => (l ? rectsOf(l).length : 0)),
		};
	})();

async function open(browser, lang, w) {
	const ctx = await browser.newContext({ viewport: { width: w, height: 1200 }, deviceScaleFactor: 2 });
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
	await p.waitForSelector('.dg-home-hero__sticker');
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(320);
	return { ctx, p };
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const en = await open(browser, 'en', 1024);
	const enM = await en.p.evaluate(probe);
	await en.ctx.close();
	console.log(`EN reference @1024: h=${enM.h1}/${enM.h2}  w=${enM.w1}/${enM.w2}  gutter=${enM.gutter}\n`);

	const GRID = [
		[8, 0.08],
		[8, 0.05],
		[8, 0.03],
		[7.5, 0.05],
		[7, 0.08],
	];

	for (const w of [1024, 1100, 1279]) {
		const { ctx, p } = await open(browser, 'de', w);
		console.log(`— DE ${w}px (padding/gap unchanged: 6px 10px / 6px) —`);
		for (const [fs2, ls] of GRID) {
			await p.evaluate((css) => {
				let el = document.getElementById('dg-cand');
				if (!el) {
					el = document.createElement('style');
					el.id = 'dg-cand';
					document.head.appendChild(el);
				}
				el.textContent = css;
			}, cand(fs2, ls));
			await p.waitForTimeout(28);
			const m = await p.evaluate(probe);
			const ok = m.gutter >= 6 && m.inside && m.lines.every((n) => n === 1);
			console.log(
				`   ${ok ? 'FIT ' : 'nope'} ${`${fs2}px ls ${ls}em`.padEnd(18)} w=${String(m.w1).padStart(6)}+${String(m.w2).padStart(6)}` +
					`  gutter=${String(m.gutter).padStart(7)}  h=${m.h1}/${m.h2}  lines=${JSON.stringify(m.lines)} inside=${m.inside}`,
			);
		}
		await ctx.close();
	}
	await browser.close();
})();

/* Pick DE metrics that (a) fit both pills inside the frame with a real gutter,
   and (b) keep the pill the SAME height as the English pill, so the component
   looks identical in both languages. Reports EN as the reference.
   ~14s. */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const home = fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8');
const style = fs.readFileSync(`${TREE}/style.css`, 'utf8');

const TIER = '@media (min-width:1024px) and (max-width:1279px){';
const SPEC = 'html:lang(de) .dg-home-hero .dg-home-hero__sticker span.font-label-sm';

const cand = (fs2, ls, lh, padX, gap) => `${TIER}
  ${SPEC} { font-size: ${fs2}px; letter-spacing: ${ls}em; line-height: ${lh}px; }
  html:lang(de) .dg-home-hero .dg-home-hero__sticker { padding: 6px ${padX}px; gap: ${gap}px; }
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
			insideFrame: a.right <= frame.right + 0.5 && b.left >= frame.left - 0.5,
			lines: labels.map((l) => (l ? rectsOf(l).length : 0)),
			fs: labels[0] ? getComputedStyle(labels[0]).fontSize : null,
			labelW: labels.map((l) => (l ? f(rectsOf(l)[0].width) : null)),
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

	// EN reference heights (both are single-line 10px labels today)
	const en = await open(browser, 'en', 1024);
	const enM = await en.p.evaluate(probe);
	await en.ctx.close();
	console.log(`EN 1024px reference: pill heights ${enM.h1} / ${enM.h2}, widths ${enM.w1} / ${enM.w2}, gutter ${enM.gutter}\n`);

	const CANDIDATES = [
		['8px ls.05 lh16 pad8 gap4', 8, 0.05, 16, 8, 4],
		['8px ls.05 lh18 pad8 gap4', 8, 0.05, 18, 8, 4],
		['8px ls.05 lh20 pad8 gap4', 8, 0.05, 20, 8, 4],
		['8px ls.05 lh20 pad10 gap6', 8, 0.05, 20, 10, 6],
		['8px ls.08 lh20 pad10 gap6', 8, 0.08, 20, 10, 6],
		['7px ls.08 lh18 pad10 gap6', 7, 0.08, 18, 10, 6],
	];

	for (const w of [1024, 1100, 1279]) {
		const { ctx, p } = await open(browser, 'de', w);
		console.log(`— DE ${w}px —`);
		for (const [name, fs2, ls, lh, padX, gap] of CANDIDATES) {
			await p.evaluate((css) => {
				let el = document.getElementById('dg-cand');
				if (!el) {
					el = document.createElement('style');
					el.id = 'dg-cand';
					document.head.appendChild(el);
				}
				el.textContent = css;
			}, cand(fs2, ls, lh, padX, gap));
			await p.waitForTimeout(28);
			const m = await p.evaluate(probe);
			const ok = m.gutter >= 6 && m.insideFrame && m.lines.every((n) => n === 1);
			console.log(
				`   ${ok ? 'FIT ' : 'nope'} ${name.padEnd(26)} pills ${String(m.w1).padStart(6)}+${String(m.w2).padStart(6)} gutter=${String(m.gutter).padStart(7)}` +
					`  heights ${m.h1}/${m.h2}  lines=${JSON.stringify(m.lines)} inside=${m.insideFrame}`,
			);
		}
		await ctx.close();
	}
	await browser.close();
})();

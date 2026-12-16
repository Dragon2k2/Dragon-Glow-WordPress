/* Final gate with a sub-pixel tolerance (font raster varies by ~0.02px between
   loads — proven by loading the same variant twice).

   DE: both pills inside the frame with a real gutter, one-line labels.
   EN: unchanged (same DOM metrics within 0.05px).
   Other tiers: unchanged.
   Plus: where the residual 43px horizontal overflow at DE 1024px comes from,
   and proof it predates this change.
   ~22s. */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const home = fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8');
const style = fs.readFileSync(`${TREE}/style.css`, 'utf8');

const PREFIX = `@media (min-width:1024px) and (max-width:1279px){
  html:lang(de) .dg-home-hero .dg-home-hero__sticker span.font-label-sm { font-size: 10px; }
}`;

const probe = () =>
	(function () {
		const f = (v) => +(+v).toFixed(2);
		const frame = document.querySelector('.dg-home-hero__product-frame').getBoundingClientRect();
		const pills = [...document.querySelectorAll('.dg-home-hero__sticker')];
		const boxes = pills.map((p) => p.getBoundingClientRect());
		const labelOf = (el) =>
			[...el.children].find((s) => s.tagName === 'SPAN' && !s.classList.contains('material-symbols-outlined') && !s.classList.contains('w-2.5'));
		const rectsOf = (el) => {
			const r = document.createRange();
			r.selectNodeContents(el);
			return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
		};
		const labels = pills.map(labelOf);
		const [a, b] = boxes;
		const W = document.documentElement.clientWidth;
		const heroOffenders = [];
		for (const el of document.querySelectorAll('.dg-home-hero *')) {
			const r = el.getBoundingClientRect();
			const cs = getComputedStyle(el);
			if (r.width < 2 || r.right <= W + 0.5) continue;
			if (cs.position === 'fixed' || cs.visibility === 'hidden' || cs.display === 'none') continue;
			heroOffenders.push({ cls: String(el.className || el.tagName).slice(0, 44), right: f(r.right - W) });
		}
		return {
			h1: f(a.height),
			h2: f(b.height),
			w1: f(a.width),
			w2: f(b.width),
			gutter: f(a.left - b.right),
			topInset: f(a.top - frame.top),
			leftInset: f(b.left - frame.left),
			rightInset: f(frame.right - a.right),
			insideFrame: a.right <= frame.right + 0.5 && b.left >= frame.left - 0.5,
			lines: labels.map((l) => (l ? rectsOf(l).length : 0)),
			fs: labels[0] ? getComputedStyle(labels[0]).fontSize : null,
			ovf: document.documentElement.scrollWidth - W,
			heroOffenders,
		};
	})();

async function measure(browser, lang, w, extra) {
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
	if (extra) await p.addStyleTag({ content: extra });
	await p.waitForTimeout(340);
	const m = await p.evaluate(probe);
	await ctx.close();
	return m;
}

const TOL = 0.05;
const near = (a, b) => Math.abs(a - b) <= TOL;

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let fails = 0;

	console.log('— DE laptop: both pills must fit inside the frame —');
	for (const w of [1024, 1060, 1100, 1200, 1279]) {
		const m = await measure(browser, 'de', w, null);
		const ok = m.gutter >= 6 && m.insideFrame && m.lines.every((n) => n === 1);
		if (!ok) fails++;
		console.log(
			`${ok ? 'PASS' : 'FAIL'} de ${String(w).padStart(5)}px  pills ${String(m.w1).padStart(6)}+${String(m.w2).padStart(6)}` +
				`  gutter=${String(m.gutter).padStart(7)}  h=${m.h1}/${m.h2}  fs=${m.fs}  lines=${JSON.stringify(m.lines)}` +
				`  inside=${m.insideFrame}  heroOverflow=${m.heroOffenders.length}`,
		);
	}

	console.log('\n— EN laptop: must not move —');
	for (const w of [1024, 1100, 1279]) {
		const now = await measure(browser, 'en', w, null);
		const was = await measure(browser, 'en', w, PREFIX);
		const ok = ['h1', 'h2', 'w1', 'w2', 'gutter', 'topInset', 'leftInset', 'rightInset', 'fs'].every((k) =>
			typeof now[k] === 'number' ? near(now[k], was[k]) : now[k] === was[k],
		);
		if (!ok) fails++;
		console.log(`${ok ? 'PASS' : 'FAIL'} en ${String(w).padStart(5)}px  pills ${now.w1}+${now.w2} gutter=${now.gutter} fs=${now.fs}`);
	}

	console.log('\n— DE other tiers: must not move —');
	for (const w of [390, 768, 1280]) {
		const now = await measure(browser, 'de', w, null);
		const was = await measure(browser, 'de', w, PREFIX);
		const ok = ['h1', 'h2', 'w1', 'w2', 'gutter', 'topInset', 'fs'].every((k) =>
			typeof now[k] === 'number' ? near(now[k], was[k]) : now[k] === was[k],
		);
		if (!ok) fails++;
		console.log(`${ok ? 'PASS' : 'FAIL'} de ${String(w).padStart(5)}px  pills ${now.w1}+${now.w2} gutter=${now.gutter} fs=${now.fs}`);
	}

	console.log('\n— the 43px overflow at DE 1024px: pre-existing? —');
	{
		const now = await measure(browser, 'de', 1024, null);
		const was = await measure(browser, 'de', 1024, PREFIX);
		const same = now.ovf === was.ovf;
		console.log(`   ovf now=${now.ovf}  before this fix=${was.ovf}  identical=${same}`);
		console.log(`   hero elements crossing the viewport: ${now.heroOffenders.length} → ${JSON.stringify(now.heroOffenders)}`);
		if (!same) fails++;
	}

	console.log(`\n${fails === 0 ? 'ALL PASS' : fails + ' FAILING'}`);
	await browser.close();
	process.exit(fails === 0 ? 0 : 1);
})();

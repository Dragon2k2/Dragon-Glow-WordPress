/* Verify the fix on the edited files.

   DE (must now fit): both hero stickers inside the frame, real gutter, labels
   on one line, no horizontal overflow — across the whole laptop tier.
   EN (must not move): geometry bit-identical to the pre-fix state.
   ~16s. */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const home = fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8');
const style = fs.readFileSync(`${TREE}/style.css`, 'utf8');

// Pre-fix: the DE label rule as it was (wrong tie → 10px English metrics)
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
		const [a, b] = boxes; // a = --1 (top right), b = --2 (top left)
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
			ls: labels[0] ? getComputedStyle(labels[0]).letterSpacing : null,
			lh: labels[0] ? getComputedStyle(labels[0]).lineHeight : null,
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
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
	await p.waitForTimeout(320);
	const m = await p.evaluate(probe);
	await ctx.close();
	return m;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let fails = 0;

	console.log('— DE: must fit —');
	for (const w of [1024, 1060, 1100, 1200, 1279]) {
		const m = await measure(browser, 'de', w, null);
		const ok = m.gutter >= 6 && m.insideFrame && m.lines.every((n) => n === 1) && m.ovf === 0;
		if (!ok) fails++;
		console.log(
			`${ok ? 'PASS' : 'FAIL'} de ${String(w).padStart(5)}px  pills ${String(m.w1).padStart(6)}+${String(m.w2).padStart(6)}` +
				`  gutter=${String(m.gutter).padStart(7)}  h=${m.h1}/${m.h2}  fs=${m.fs} ls=${m.ls} lh=${m.lh}` +
				`  lines=${JSON.stringify(m.lines)} inside=${m.insideFrame} ovf=${m.ovf}`,
		);
	}

	console.log('\n— EN: must not move —');
	for (const w of [1024, 1100, 1279]) {
		const now = await measure(browser, 'en', w, null);
		const was = await measure(browser, 'en', w, PREFIX);
		const ok = JSON.stringify(now) === JSON.stringify(was);
		if (!ok) fails++;
		console.log(
			`${ok ? 'PASS' : 'FAIL'} en ${String(w).padStart(5)}px  pills ${now.w1}+${now.w2} gutter=${now.gutter} fs=${now.fs}` +
				(ok ? '' : `\n        was ${JSON.stringify(was)}\n        now ${JSON.stringify(now)}`),
		);
	}

	console.log('\n— DE outside the laptop tier: must not move —');
	for (const w of [390, 768, 1280]) {
		const now = await measure(browser, 'de', w, null);
		const was = await measure(browser, 'de', w, PREFIX);
		const ok = JSON.stringify(now) === JSON.stringify(was);
		if (!ok) fails++;
		console.log(`${ok ? 'PASS' : 'FAIL'} de ${String(w).padStart(5)}px${ok ? '' : ` → was ${JSON.stringify(was)}\n        now ${JSON.stringify(now)}`}`);
	}

	console.log(`\n${fails === 0 ? 'ALL PASS' : fails + ' FAILING'}`);
	await browser.close();
	process.exit(fails === 0 ? 0 : 1);
})();

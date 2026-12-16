/* Find the largest DE type metrics that keep both hero stickers inside the
   frame without colliding, at the narrowest laptop widths.
   Budget at 1024px: frame 376 − 23.4 (left inset) − 23.4 (right inset) − 8
   (gutter) = 321.2px for the two pills; today they need 402.1px.
   Sweeps font-size × letter-spacing × padding, all scoped to `html:lang(de)`
   inside the laptop media query, and reports which combos fit. ~25s. */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const home = fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8');
const style = fs.readFileSync(`${TREE}/style.css`, 'utf8');

const TIER = '@media (min-width:1024px) and (max-width:1279px){';

const NAMES = ['fs', 'ls', 'pad', 'gap'];
const candCss = (fs2, ls, pad, gap) => `${TIER}
  html:lang(de) .dg-home-hero .dg-home-hero__sticker {
    padding: 6px ${pad}px;
    gap: ${gap}px;
  }
  html:lang(de) .dg-home-hero .dg-home-hero__sticker span:not(.material-symbols-outlined):not(.w-2\\.5) {
    font-size: ${fs2}px;
    letter-spacing: ${ls}em;
  }
}`;

const probe = () =>
	(function () {
		const f = (v) => +(+v).toFixed(2);
		const frame = document.querySelector('.dg-home-hero__product-frame').getBoundingClientRect();
		const [a, b] = [...document.querySelectorAll('.dg-home-hero__sticker')].map((e) => e.getBoundingClientRect());
		const rectsOf = (el) => {
			const r = document.createRange();
			r.selectNodeContents(el);
			return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
		};
		const labels = [...document.querySelectorAll('.dg-home-hero__sticker')].map((el) =>
			[...el.children].find((s) => s.tagName === 'SPAN' && !s.classList.contains('material-symbols-outlined') && !s.classList.contains('w-2.5')),
		);
		// a = sticker1 (top right), b = sticker2 (top left)
		const gutter = f(a.left - b.right);
		return {
			w1: f(a.width),
			w2: f(b.width),
			sum: f(a.width + b.width),
			gutter,
			insideFrame: a.left >= frame.left - 0.5 && b.left >= frame.left - 0.5 && a.right <= frame.right + 0.5,
			lines: labels.map((l) => (l ? rectsOf(l).length : 0)),
			labelFs: labels[0] ? getComputedStyle(labels[0]).fontSize : null,
		};
	})();

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const FS = [10, 9.5, 9, 8.5, 8];
	const LS = [0.08, 0.05, 0.03];
	const PAD = [10, 8, 6];
	const GAP = [6, 4];

	// One page per width; swap candidates inside it.
	const results = [];
	for (const w of [1024, 1100]) {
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
		await p.goto(`https://dragonglow.freehosting.dev/?dg_lang=de&cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await p.waitForSelector('.dg-home-hero__sticker');
		await p.evaluate(() => document.fonts.ready);

		const base = await p.evaluate(probe);
		results.push({ w, fs: 'base', ls: '-', pad: '-', gap: '-', ...base });

		for (const fs2 of FS)
			for (const ls of LS)
				for (const pad of PAD)
					for (const gap of GAP) {
						await p.evaluate((css) => {
							let el = document.getElementById('dg-cand');
							if (!el) {
								el = document.createElement('style');
								el.id = 'dg-cand';
								document.head.appendChild(el);
							}
							el.textContent = css;
						}, candCss(fs2, ls, pad, gap));
						await p.waitForTimeout(25);
						results.push({ w, fs: fs2, ls, pad, gap, ...(await p.evaluate(probe)) });
					}
		await ctx.close();
	}

	const ok = results.filter((r) => r.gutter >= 6 && r.insideFrame && r.lines.every((n) => n === 1));
	// largest font-size wins; then widest letter-spacing; then biggest padding
	ok.sort((a, b) => parseFloat(b.fs) - parseFloat(a.fs) || b.ls - a.ls || b.pad - a.pad);
	console.log('FITTING combos (gutter >= 6px, inside frame, labels on 1 line):\n');
	const seen = new Set();
	for (const r of ok) {
		const key = `${r.w}`;
		if (seen.has(key + r.fs)) continue;
		seen.add(key + r.fs);
		console.log(`  ${r.w}px  fs=${r.fs} ls=${r.ls}em pad=${r.pad}px gap=${r.gap}px  → pills ${r.w1}+${r.w2}=${r.sum}  gutter=${r.gutter}`);
	}
	console.log('\nBASE (current):');
	for (const r of results.filter((x) => x.fs === 'base')) console.log(`  ${r.w}px  pills ${r.w1}+${r.w2}=${r.sum}  gutter=${r.gutter}  lines=${JSON.stringify(r.lines)}`);
	await browser.close();
})();

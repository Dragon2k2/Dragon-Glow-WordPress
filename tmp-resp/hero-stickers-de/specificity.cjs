/* Phase 1/3 — confirm the specificity tie and find the winning DE metrics.

   Hypothesis: inside the 1024–1279px block, BOTH selectors below have the same
   specificity (0,4,1), so source order decides and the generic rule (later)
   wins, which is why the German 7px token never applied:
     html:lang(de) … .dg-home-hero__sticker .font-label-sm      (earlier)
     .dg-home-hero … .dg-home-hero__sticker span:not(…)…        (later, 10px)
   Fix candidate: add a type selector so the DE rule wins (0,4,2) — no reorder,
   no `!important`. Then sweep the DE metrics that keep both pills inside the
   frame with a real gutter.
   ~22s. */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const home = fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8');
const style = fs.readFileSync(`${TREE}/style.css`, 'utf8');

const TIER = '@media (min-width:1024px) and (max-width:1279px){';
// span.font-label-sm → (0,4,2) beats the generic (0,4,1)
const SPEC = 'html:lang(de) .dg-home-hero .dg-home-hero__sticker span.font-label-sm';

const cand = (fsPx, lsEm, padPx, gapPx) => `${TIER}
  ${SPEC} {
    font-size: ${fsPx}px;
    letter-spacing: ${lsEm}em;
  }
  html:lang(de) .dg-home-hero .dg-home-hero__sticker {
    padding: 6px ${padPx}px;
    gap: ${gapPx}px;
  }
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
			w1: f(a.width),
			w2: f(b.width),
			gutter: f(a.left - b.right),
			tops: { s1: f(a.top - frame.top), s2: f(b.top - frame.top) },
			rightInset: f(frame.right - a.right),
			leftInset: f(b.left - frame.left),
			insideFrame: a.right <= frame.right + 0.5 && b.left >= frame.left - 0.5,
			lines: labels.map((l) => (l ? rectsOf(l).length : 0)),
			fs: labels[0] ? getComputedStyle(labels[0]).fontSize : null,
			ls: labels[0] ? getComputedStyle(labels[0]).letterSpacing : null,
		};
	})();

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });

	const CANDIDATES = [
		['7px/0.08em/pad10/gap6', 7, 0.08, 10, 6],
		['8px/0.08em/pad10/gap6', 8, 0.08, 10, 6],
		['8px/0.05em/pad8/gap4', 8, 0.05, 8, 4],
		['9px/0.05em/pad8/gap4', 9, 0.05, 8, 4],
		['9px/0.03em/pad6/gap4', 9, 0.03, 6, 4],
		['9.5px/0.05em/pad8/gap4', 9.5, 0.05, 8, 4],
		['10px/0.03em/pad6/gap4', 10, 0.03, 6, 4],
	];

	for (const w of [1024, 1100, 1279]) {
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
		await p.waitForTimeout(320);

		const base = await p.evaluate(probe);
		console.log(`\n${w}px BASE   pills ${base.w1}+${base.w2}  gutter=${base.gutter}  fs=${base.fs}  lines=${JSON.stringify(base.lines)}`);

		for (const [name, fs2, ls, pad, gap] of CANDIDATES) {
			await p.evaluate((css) => {
				let el = document.getElementById('dg-cand');
				if (!el) {
					el = document.createElement('style');
					el.id = 'dg-cand';
					document.head.appendChild(el);
				}
				el.textContent = css;
			}, cand(fs2, ls, pad, gap));
			await p.waitForTimeout(30);
			const m = await p.evaluate(probe);
			const ok = m.gutter >= 6 && m.insideFrame && m.lines.every((n) => n === 1);
			console.log(
				`   ${ok ? 'FIT ' : 'nope'} ${name.padEnd(20)} pills ${m.w1}+${m.w2}  gutter=${String(m.gutter).padStart(7)}` +
					`  fs=${m.fs} ls=${m.ls} inside=${m.insideFrame} lines=${JSON.stringify(m.lines)}`,
			);
		}
		await ctx.close();
	}
	await browser.close();
})();

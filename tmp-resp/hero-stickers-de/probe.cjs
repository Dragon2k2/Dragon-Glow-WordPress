/* Phase 1 — evidence. DE at the laptop tier: measure both hero stickers and the
   frame they sit in. Reports box geometry, text line count, whether the label
   overflows its pill or the pill overflows the frame, and the computed type
   metrics. On-disk CSS is served in place of the remote copies. ~12s. */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const home = fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8');
const style = fs.readFileSync(`${TREE}/style.css`, 'utf8');

const probe = () =>
	(function () {
		const f = (v) => +(+v).toFixed(2);
		const frame = document.querySelector('.dg-home-hero__product-frame');
		const fr = frame.getBoundingClientRect();
		const rectsOf = (el) => {
			const r = document.createRange();
			r.selectNodeContents(el);
			return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
		};
		const stickers = [...document.querySelectorAll('.dg-home-hero__sticker')].map((el) => {
			const cs = getComputedStyle(el);
			const box = el.getBoundingClientRect();
			const label = el.querySelector('span:not(.material-symbols-outlined):not(.w-2\\.5)');
			const lcs = label ? getComputedStyle(label) : null;
			const lbox = label ? label.getBoundingClientRect() : null;
			const lines = label ? rectsOf(label) : [];
			return {
				idx: el.classList.contains('dg-home-hero__sticker--1') ? 1 : 2,
				text: label ? label.textContent.trim() : '',
				boxW: f(box.width),
				boxH: f(box.height),
				left: f(box.left - fr.left),
				right: f(fr.right - box.right),
				top: f(box.top - fr.top),
				// does the pill stick out of the frame on either side?
				overflowsFrame: f(Math.min(box.left - fr.left, fr.right - box.right)),
				labelFs: lcs && lcs.fontSize,
				labelLh: lcs && lcs.lineHeight,
				labelLs: lcs && lcs.letterSpacing,
				labelLines: lines.length,
				labelW: lbox ? f(lbox.width) : null,
				labelH: lbox ? f(lbox.height) : null,
				// label wider than its pill's content box?
				labelOverflowsPill: lbox
					? f(
							lbox.width -
								(box.width -
									parseFloat(cs.paddingLeft) -
									parseFloat(cs.paddingRight) -
									(parseFloat(cs.columnGap) || 0) * 2 -
									16 -
									16),
						)
					: null,
				padding: `${cs.paddingTop} ${cs.paddingRight} ${cs.paddingBottom} ${cs.paddingLeft}`,
				gap: cs.columnGap,
			};
		});
		return {
			frame: { w: f(fr.width), h: f(fr.height) },
			stickers,
			// do the two pills collide with each other?
			gapBetween: (() => {
				const [a, b] = [...document.querySelectorAll('.dg-home-hero__sticker')].map((e) => e.getBoundingClientRect());
				if (!a || !b) return null;
				const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
				const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
				return { overlapX: f(overlapX), overlapY: f(overlapY), collide: overlapX > 0 && overlapY > 0 };
			})(),
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	})();

async function run(browser, lang, w) {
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
	await p.waitForTimeout(350);
	const data = await p.evaluate(probe);
	if (process.env.SHOT) {
		const box = await p.locator('.dg-home-hero__product-frame').boundingBox();
		await p.screenshot({
			path: `tmp-resp/hero-stickers-de/${lang}-${w}.png`,
			clip: { x: box.x - 10, y: box.y - 10, width: box.width + 20, height: 190 },
		});
	}
	await ctx.close();
	return data;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const cases = [];
	for (const lang of ['de', 'en']) for (const w of [1024, 1100, 1200, 1279, 1280]) cases.push([lang, w]);
	for (let i = 0; i < cases.length; i += 2) {
		const done = await Promise.all(cases.slice(i, i + 2).map(async ([l, w]) => [l, w, await run(browser, l, w)]));
		for (const [lang, w, d] of done) {
			console.log(`\n${lang} ${w}px  frame=${d.frame.w}×${d.frame.h}  ovf=${d.ovf}  collide=${JSON.stringify(d.gapBetween)}`);
			for (const s of d.stickers)
				console.log(
					`   sticker${s.idx} "${s.text}"  pill=${s.boxW}×${s.boxH} insets L${s.left}/R${s.right}/T${s.top} frameOverflow=${s.overflowsFrame}` +
						`  text ${s.labelFs}/${s.labelLh} ls=${s.labelLs} lines=${s.labelLines} w=${s.labelW}` +
						`  pad=${s.padding} gap=${s.gap}`,
				);
		}
	}
	await browser.close();
})();

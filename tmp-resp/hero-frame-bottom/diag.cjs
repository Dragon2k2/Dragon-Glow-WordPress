/* Why didn't height:100% take effect? Read the *computed* values of the three
   boxes involved, plus which CSS rules matched. ~5s, one page load. */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev';

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 1200 } });
	const p = await ctx.newPage();
	await p.route('**/*', (r) => {
		const t = r.request().resourceType();
		const u = r.request().url();
		if (t === 'image' || /analytics|gtag|facebook|doubleclick/.test(u)) return r.abort();
		if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return r.abort();
		return r.continue();
	});
	await p.goto(`${BASE}/?dg_lang=en`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__product-frame', { state: 'attached' });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(300);

	const info = await p.evaluate(() => {
		const q = (s) => document.querySelector(s);
		const dump = (el, tag) => {
			if (!el) return { tag, missing: true };
			const cs = getComputedStyle(el);
			const r = el.getBoundingClientRect();
			return {
				tag,
				h: +r.height.toFixed(1),
				w: +r.width.toFixed(1),
				alignSelf: cs.alignSelf,
				height: cs.height,
				minHeight: cs.minHeight,
				maxHeight: cs.maxHeight,
				aspectRatio: cs.aspectRatio,
				display: cs.display,
				flex: cs.flex,
			};
		};
		const hero = q('.dg-home-hero');
		const rowH = getComputedStyle(hero).gridTemplateRows;
		// Which stylesheet won for `height` on the frame?
		let matched = [];
		for (const sheet of document.styleSheets) {
			let rules;
			try {
				rules = sheet.cssRules;
			} catch (e) {
				continue;
			}
			const walk = (list) => {
				for (const rule of list) {
					if (rule.cssRules && !rule.selectorText) {
						walk(rule.cssRules);
						continue;
					}
					if (!rule.selectorText) continue;
					for (const sel of rule.selectorText.split(',')) {
						const s = sel.trim();
						if (!/product-frame|__visual/.test(s)) continue;
						try {
							if (!q('.dg-home-hero__product-frame')?.matches(s) && !q('.dg-home-hero__visual')?.matches(s)) continue;
						} catch (e) {
							continue;
						}
						const txt = rule.style.cssText;
						if (!/height|align-self|aspect/.test(txt)) continue;
						matched.push({ sel: s, css: txt, media: sheet.media.mediaText || 'all' });
					}
				}
			};
			walk(rules);
		}
		return {
			gridRows: rowH,
			hero: dump(hero, 'hero'),
			visual: dump(q('.dg-home-hero__visual'), 'visual'),
			frame: dump(q('.dg-home-hero__product-frame'), 'frame'),
			copy: dump(q('.dg-home-hero__copy'), 'copy'),
			matched,
		};
	});
	console.log(JSON.stringify(info, null, 2));
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});

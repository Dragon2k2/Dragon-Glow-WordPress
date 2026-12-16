/* Final gate.
   A) mobile/tablet (320–1023px): the stats typography must be BIT-identical
      to HEAD (this change only touched the 1024–1279px tier + its tokens).
   B) 1024–1279px: every typographic property must equal the desktop tier.
   C) no horizontal overflow introduced by the stats row anywhere.
   ~14s. */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const variants = {
	HEAD: {
		home: fs.readFileSync('tmp-resp/hero-stats-typography/home-HEAD.css', 'utf8'),
		style: fs.readFileSync('tmp-resp/hero-stats-typography/style-HEAD.css', 'utf8'),
	},
	tree: {
		home: fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8'),
		style: fs.readFileSync(`${TREE}/style.css`, 'utf8'),
	},
};

const probe = () =>
	(function () {
		const f = (v) => +(+v).toFixed(2);
		const pick = (el) => {
			if (!el) return null;
			const cs = getComputedStyle(el);
			const r = document.createRange();
			r.selectNodeContents(el);
			return {
				fs: cs.fontSize,
				lh: cs.lineHeight,
				ls: cs.letterSpacing,
				fw: cs.fontWeight,
				maxW: cs.maxWidth,
				lines: [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1).length,
			};
		};
		const stats = document.querySelector('.dg-home-hero__stats').getBoundingClientRect();
		const copy = document.querySelector('.dg-home-hero__copy').getBoundingClientRect();
		let heroOvf = 0;
		for (const el of document.querySelectorAll('.dg-home-hero *')) {
			const r = el.getBoundingClientRect();
			const cs = getComputedStyle(el);
			if (r.width < 2 || cs.visibility === 'hidden' || cs.display === 'none') continue;
			heroOvf = Math.max(heroOvf, f(r.right - document.documentElement.clientWidth));
		}
		return {
			value: pick(document.querySelector('.dg-home-hero__stat-value')),
			label: pick(document.querySelector('.dg-home-hero__stat-label')),
			caption: pick(document.querySelector('.dg-home-hero__stat-caption')),
			star: pick(document.querySelector('.dg-home-hero__stat--rating .material-symbols-outlined')),
			statsH: f(stats.height),
			insideCopy: stats.right <= copy.right + 0.5,
			heroOvf: Math.max(0, heroOvf),
		};
	})();

async function measure(browser, variant, lang, w) {
	const ctx = await browser.newContext({ viewport: { width: w, height: 1000 } });
	const p = await ctx.newPage();
	await p.emulateMedia({ reducedMotion: 'reduce' });
	const css = variants[variant];
	await p.route('**/*', (r) => {
		const u = r.request().url();
		if (/assets\/css\/home\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: css.home });
		if (/themes\/dragon-glow\/style\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: css.style });
		if (/analytics|gtag|facebook/.test(u)) return r.abort();
		if (r.request().resourceType() === 'image') return r.abort();
		return r.continue();
	});
	await p.goto(`https://dragonglow.freehosting.dev/?dg_lang=${lang}&cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__stats');
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(300);
	const r = await p.evaluate(probe);
	await ctx.close();
	return r;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const LANGS = ['en', 'de'];
	const FIXED = [320, 390, 640, 768, 1023];
	const LAPTOP = [1024, 1100, 1279];
	let fails = 0;

	for (const lang of LANGS) {
		// A) mobile/tablet must not move
		for (const w of FIXED) {
			const [head, tree] = await Promise.all([measure(browser, 'HEAD', lang, w), measure(browser, 'tree', lang, w)]);
			const ok = same(head, tree);
			if (!ok) fails++;
			console.log(
				`${ok ? 'PASS' : 'FAIL'} A ${lang} ${String(w).padStart(5)}px unchanged-vs-HEAD` +
					(ok ? '' : `  HEAD=${JSON.stringify(head)}\n              tree=${JSON.stringify(tree)}`),
			);
		}

		// B) laptop typography == desktop
		const desk = await measure(browser, 'tree', lang, 1280);
		for (const w of LAPTOP) {
			const lap = await measure(browser, 'tree', lang, w);
			const typoOk = ['value', 'label', 'caption', 'star'].every((k) => same(desk[k], lap[k]));
			const layoutOk = lap.insideCopy && lap.heroOvf === 0;
			const ok = typoOk && layoutOk;
			if (!ok) fails++;
			console.log(
				`${ok ? 'PASS' : 'FAIL'} B ${lang} ${String(w).padStart(5)}px laptop==desktop` +
					`  value=${lap.value.fs} label=${lap.label.fs}/${lap.label.lines}L cap=${lap.caption.fs}/${lap.caption.lines}L` +
					` insideCopy=${lap.insideCopy} heroOvf=${lap.heroOvf}`,
			);
			if (!typoOk)
				for (const k of ['value', 'label', 'caption', 'star'])
					if (!same(desk[k], lap[k])) console.log(`        ${k}: desktop=${JSON.stringify(desk[k])} laptop=${JSON.stringify(lap[k])}`);
		}
	}
	console.log(`\n${fails === 0 ? 'ALL PASS' : fails + ' FAILING'}`);
	await browser.close();
	process.exit(fails === 0 ? 0 : 1);
})();

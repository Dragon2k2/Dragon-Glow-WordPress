/* Regression proof: at the laptop tier the frame's bottom never aligned with
   the stats glyph foot (fixed-height frame, align-self: start) — that is
   pre-existing behaviour, not something this change introduced. Compare the
   edited tree against HEAD using identical measurement. ~12s. */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const variants = {
	tree: {
		home: fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8'),
		style: fs.readFileSync(`${TREE}/style.css`, 'utf8'),
	},
	HEAD: {
		home: fs.readFileSync('tmp-resp/hero-stats-typography/home-HEAD.css', 'utf8'),
		style: fs.readFileSync('tmp-resp/hero-stats-typography/style-HEAD.css', 'utf8'),
	},
};

const probe = () =>
	(function () {
		const f = (v) => +(+v).toFixed(2);
		const frame = document.querySelector('.dg-home-hero__product-frame');
		const copy = document.querySelector('.dg-home-hero__copy');
		const stats = document.querySelector('.dg-home-hero__stats');
		const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
		const target = labels[1] || labels[0];
		const r = document.createRange();
		r.selectNodeContents(target);
		const rects = [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
		const foot = rects.pop();
		const b = frame.getBoundingClientRect();
		const s = stats.getBoundingClientRect();
		return {
			dFoot: f(b.bottom - foot.bottom),
			dStatsBox: f(b.bottom - s.bottom),
			frameH: f(b.height),
			statsH: f(s.height),
			copyH: f(copy.getBoundingClientRect().height),
			label: getComputedStyle(target).fontSize,
			cap: getComputedStyle(document.querySelector('.dg-home-hero__stat-caption')).fontSize,
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	})();

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const jobs = [];
	for (const lang of ['en', 'de']) for (const w of [1024, 1100, 1279, 1280, 1440]) jobs.push([lang, w]);

	const rows = await Promise.all(
		jobs.map(async ([lang, w]) => {
			const got = {};
			for (const [name, css] of Object.entries(variants)) {
				const ctx = await browser.newContext({ viewport: { width: w, height: 1000 } });
				const p = await ctx.newPage();
				await p.emulateMedia({ reducedMotion: 'reduce' });
				await p.route('**/*', (r) => {
					const u = r.request().url();
					if (/assets\/css\/home\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: css.home });
					if (/themes\/dragon-glow\/style\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: css.style });
					if (/analytics|gtag|facebook/.test(u)) return r.abort();
					if (r.request().resourceType() === 'image') return r.abort();
					return r.continue();
				});
				await p.goto(`https://dragonglow.freehosting.dev/?dg_lang=${lang}&cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
				await p.waitForSelector('.dg-home-hero__product-frame');
				await p.evaluate(() => document.fonts.ready);
				await p.waitForTimeout(320);
				got[name] = await p.evaluate(probe);
				await ctx.close();
			}
			return [lang, w, got];
		}),
	);

	rows.sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0].localeCompare(b[0])));
	const fmt = (r) =>
		`frameH=${String(r.frameH).padStart(6)} statsH=${String(r.statsH).padStart(6)} copyH=${String(r.copyH).padStart(6)}` +
		` label=${r.label.padStart(5)} cap=${r.cap.padStart(5)} dBottom=${String(r.dStatsBox).padStart(7)} ovf=${r.ovf}`;

	for (const [lang, w, g] of rows) {
		const same = (k) => g.tree[k] === g.HEAD[k];
		const layoutSame = ['frameH', 'copyH', 'ovf'].every(same);
		const typoChanged = !same('label') || !same('cap');
		const tag = w >= 1280 ? (g.tree.dStatsBox === g.HEAD.dStatsBox ? 'desktop-unchanged' : 'desktop-CHANGED') : 'laptop';
		console.log(`\n${lang} ${w}px  [${tag}]`);
		console.log(`   HEAD ${fmt(g.HEAD)}`);
		console.log(`   tree ${fmt(g.tree)}`);
		console.log(`   layout(frameH/copyH/ovf) identical: ${layoutSame}   typography changed: ${typoChanged}`);
	}
	await browser.close();
})();

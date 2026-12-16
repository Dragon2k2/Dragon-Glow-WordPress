/* Regression for the DE→EN direction. The live EN page is served from a
   page cache that predates the template change, so its HTML has the tick only
   on the current option. Simulate that stale markup, then check BOTH
   directions still light up fill + tick while the reload is pending. */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';
const ACTIVE = 'rgb(243, 234, 213)';

const probe = () => {
	const ACTIVE_BG = 'rgb(243, 234, 213)';
	return [...document.querySelectorAll('.dg-language__option')].map((o) => {
		const c = o.querySelector('.dg-language__check');
		return {
			lang: o.getAttribute('hreflang'),
			cur: o.getAttribute('aria-current'),
			paint: getComputedStyle(o).backgroundColor === ACTIVE_BG,
			tick: c ? getComputedStyle(c).display !== 'none' : 'NO-SPAN',
			w: +o.getBoundingClientRect().width.toFixed(2),
		};
	});
};

async function setup(b, lang, dev, stale) {
	const ctx = await b.newContext(dev ? { ...devices[dev] } : { viewport: { width: 1440, height: 900 } });
	const p = await ctx.newPage();
	await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-language', { state: 'attached' });
	await p.evaluate(() => document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
		if (/dragon-glow\/(style|assets\/css\/(main|account|header-nav))\.css/.test(l.href)) l.remove();
	}));
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/account.css', 'assets/css/header-nav.css']) {
		await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
	}
	if (stale) {
		// reproduce the cached HTML: tick only on the server's current option
		await p.evaluate(() => document.querySelectorAll('.dg-language__option:not([aria-current]) .dg-language__check').forEach((c) => c.remove()));
	}
	await p.evaluate((src) => {
		document.querySelectorAll('script[src*="language-switcher"]').forEach((s) => s.remove());
		const s = document.createElement('script');
		s.textContent = src;
		document.body.append(s);
		document.dispatchEvent(new Event('DOMContentLoaded'));
	}, fs.readFileSync(path.join(T, 'assets/js/language-switcher.js'), 'utf8'));
	await p.evaluate(() => document.fonts.ready);
	await p.evaluate(() => document.addEventListener('click', (e) => { if (e.target.closest('.dg-language__option')) e.preventDefault(); }, true));
	if (dev) { await p.evaluate(() => document.querySelector('#dg-mobile-menu-toggle')?.click()); await p.waitForTimeout(350); }
	await p.evaluate(() => document.querySelectorAll('[data-dg-language]').forEach((d) => { d.open = true; }));
	await p.waitForTimeout(280);
	return p;
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	let fail = 0;
	const ok = (c, m, x) => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}  (${x})`); };
	const fmt = (rows) => rows.map((r) => `${r.lang}${r.cur === 'true' ? '*' : ''}${r.paint ? '[P]' : ''}${r.tick === true ? '[✓]' : r.tick === 'NO-SPAN' ? '[NO-SPAN]' : ''}`).join('  ');

	const cases = [
		['desktop', null, 'en', 'de'], ['desktop', null, 'de', 'en'],
		['Pixel 5', 'Pixel 5', 'en', 'de'], ['Pixel 5', 'Pixel 5', 'de', 'en'],
		['iPad Mini', 'iPad Mini', 'en', 'de'], ['iPad Mini', 'iPad Mini', 'de', 'en'],
	];
	for (const [label, dev, from, to] of cases) {
		const p = await setup(b, from, dev, true);
		const before = await p.evaluate(probe);
		const pt = await p.evaluate((t) => {
			const o = [...document.querySelectorAll(`.dg-language__option[hreflang="${t}"]`)].find((x) => x.getBoundingClientRect().width > 0);
			const r = o.getBoundingClientRect();
			return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
		}, to);
		if (dev) await p.touchscreen.tap(pt.x, pt.y); else await p.mouse.click(pt.x, pt.y);
		await p.waitForTimeout(500);
		const after = await p.evaluate(probe);
		const name = `${label} ${from.toUpperCase()}→${to.toUpperCase()}`;
		console.log(`\n=== ${name} (stale HTML) ===`);
		console.log('  before', fmt(before));
		console.log('  after ', fmt(after));
		const t = after.find((r) => r.lang === to);
		const o = after.find((r) => r.lang === from);
		ok(t.paint && t.tick === true, `[${name}] tapped shows fill + tick`, `${t.paint}/${t.tick}`);
		ok(!o.paint && o.tick === false, `[${name}] previous lost fill + tick`, `${o.paint}/${o.tick}`);
		ok(t.w === o.w, `[${name}] rows equal width`, `${t.w}/${o.w}`);
		await p.context().close();
	}

	console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
	await b.close();
	process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

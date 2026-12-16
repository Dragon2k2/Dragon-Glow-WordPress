/* The tick must travel with the fill: while the reload is pending, the tapped
   language shows both the active background AND the ✓; the old one shows
   neither. Also: no layout shift versus the pre-change markup. */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';
const ACTIVE = 'rgb(243, 234, 213)';

const probe = () => {
	const ACTIVE_BG = 'rgb(243, 234, 213)';
	const rows = [...document.querySelectorAll('.dg-language__option')].map((o) => {
		const check = o.querySelector('.dg-language__check');
		const cs = check ? getComputedStyle(check) : null;
		const option = o.getBoundingClientRect();
		return {
			lang: o.getAttribute('hreflang'),
			cur: o.getAttribute('aria-current'),
			paint: getComputedStyle(o).backgroundColor === ACTIVE_BG,
			checkShown: !!check && cs.display !== 'none',
			checkColor: cs ? cs.color : null,
			w: +option.width.toFixed(2),
			h: +option.height.toFixed(2),
			paintW: +(o.querySelector('.dg-language__text').getBoundingClientRect().width).toFixed(2),
		};
	});
	return rows;
};

async function prep(b, dev, w, files = ['style.css', 'assets/css/main.css', 'assets/css/account.css', 'assets/css/header-nav.css']) {
	const ctx = await b.newContext(dev ? { ...devices[dev] } : { viewport: { width: w, height: 900 } });
	const p = await ctx.newPage();
	await p.goto(BASE + '/?dg_lang=de', { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-language', { state: 'attached' });
	await p.evaluate(() => document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
		if (/dragon-glow\/(style|assets\/css\/(main|account|header-nav))\.css/.test(l.href)) l.remove();
	}));
	for (const f of files) await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
	await p.evaluate((src) => {
		document.querySelectorAll('script[src*="language-switcher"]').forEach((s) => s.remove());
		const s = document.createElement('script');
		s.textContent = src;
		document.body.append(s);
		document.dispatchEvent(new Event('DOMContentLoaded'));
	}, fs.readFileSync(path.join(T, 'assets/js/language-switcher.js'), 'utf8'));
	await p.evaluate(() => document.fonts.ready);
	await p.evaluate(() => document.addEventListener('click', (e) => { if (e.target.closest('.dg-language__option')) e.preventDefault(); }, true));
	if (dev) {
		await p.evaluate(() => document.querySelector('#dg-mobile-menu-toggle')?.click());
		await p.waitForTimeout(350);
	}
	await p.evaluate(() => document.querySelectorAll('[data-dg-language]').forEach((d) => { d.open = true; }));
	await p.waitForTimeout(300);
	return p;
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	let fail = 0;
	const ok = (c, m, x) => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}  (${x})`); };

	for (const [label, dev] of [['Pixel 5', 'Pixel 5'], ['iPhone SE', 'iPhone SE'], ['iPad Mini', 'iPad Mini'], ['iPad Pro 11', 'iPad Pro 11'], ['desktop', null]]) {
		const p = await prep(b, dev, 1440);
		const before = await p.evaluate(probe);
		const pt = await p.evaluate(() => {
			const o = [...document.querySelectorAll('.dg-language__option[hreflang="en"]')].find((x) => x.getBoundingClientRect().width > 0);
			const r = o.getBoundingClientRect();
			return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
		});
		if (dev) await p.touchscreen.tap(pt.x, pt.y);
		else await p.mouse.click(pt.x, pt.y);
		await p.waitForTimeout(500);
		const after = await p.evaluate(probe);
		const fmt = (rows) => rows.map((r) => `${r.lang}${r.cur === 'true' ? '*' : ''}${r.paint ? '[P]' : ''}${r.checkShown ? '[✓]' : ''}:${r.w}x${r.h}`).join('  ');
		console.log(`\n=== ${label} ===`);
		console.log(' before ', fmt(before));
		console.log(' after  ', fmt(after));

		const en = after.find((r) => r.lang === 'en');
		const de = after.find((r) => r.lang === 'de');
		ok(en.checkShown && en.paint, `[${label}] tapped row shows ✓ + fill mid-reload`, `${en.checkShown}/${en.paint}`);
		ok(!de.checkShown && !de.paint, `[${label}] old row lost ✓ + fill`, `${de.checkShown}/${de.paint}`);
		ok(en.w === de.w, `[${label}] both rows still equal width (no shift)`, `${en.w} vs ${de.w}`);
		const beforeEn = before.find((r) => r.lang === 'en');
		ok(en.w === beforeEn.w && en.h === beforeEn.h, `[${label}] tapping did not resize "en"`, `${beforeEn.w}x${beforeEn.h} → ${en.w}x${en.h}`);
		ok(after.filter((r) => r.checkShown).length === 1, `[${label}] exactly one ✓ visible`, JSON.stringify(after.filter((r) => r.checkShown).map((r) => r.lang)));
		if (dev) await p.screenshot({ path: path.join(__dirname, `tick-${label.split(' ')[1]}.png`) });
		await p.context().close();
	}

	// baseline: how wide were rows before this change (server-rendered tick only)?
	const legacy = path.join(__dirname, 'legacy-header-nav.css');
	if (fs.existsSync(legacy)) {
		const p = await prep(b, null, 1440, ['style.css', 'assets/css/main.css', 'assets/css/account.css', path.relative(T, legacy).replace(/\\/g, '/')]);
		const rows = await p.evaluate(probe);
		console.log('\nlegacy rows', rows.map((r) => `${r.lang}:${r.w}x${r.h}`).join('  '));
		await p.close();
	}

	console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
	await b.close();
	process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

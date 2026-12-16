/* Final: mid-reload paint on touch + desktop, both switchers stay in sync,
   keyboard activation works, and the current language is not disturbed. */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';
const ACTIVE = 'rgb(243, 234, 213)';

const probe = () => {
	const ACTIVE_BG = 'rgb(243, 234, 213)';
	const out = [];
	document.querySelectorAll('[data-dg-language]').forEach((root, i) => {
		const isDrawer = !!root.closest('.dg-mobile-menu__language');
		out.push({
			where: isDrawer ? 'drawer' : 'header',
			rows: [...root.querySelectorAll('.dg-language__option')].map((o) => ({
				lang: o.getAttribute('hreflang'),
				cur: o.getAttribute('aria-current'),
				paint: getComputedStyle(o).backgroundColor === ACTIVE_BG,
			})),
		});
	});
	return out;
};

async function prep(b, dev, w) {
	const ctx = await b.newContext(dev ? { ...devices[dev] } : { viewport: { width: w, height: 900 } });
	const p = await ctx.newPage();
	await p.goto(BASE + '/?dg_lang=de', { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-language', { state: 'attached' });
	await p.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|account|header-nav))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/account.css', 'assets/css/header-nav.css']) {
		await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
	}
	await p.evaluate((src) => {
		document.querySelectorAll('script[src*="language-switcher"]').forEach((s) => s.remove());
		const s = document.createElement('script');
		s.textContent = src;
		document.body.append(s);
		document.dispatchEvent(new Event('DOMContentLoaded'));
	}, fs.readFileSync(path.join(T, 'assets/js/language-switcher.js'), 'utf8'));
	await p.evaluate(() => document.fonts.ready);
	// keep the old document on screen (a reload in flight)
	await p.evaluate(() => {
		document.addEventListener('click', (e) => {
			if (e.target.closest('.dg-language__option')) e.preventDefault();
		}, true);
	});
	if (dev) {
		await p.evaluate(() => { const t = document.querySelector('#dg-mobile-menu-toggle'); if (t) t.click(); });
		await p.waitForTimeout(400);
	}
	return p;
}

async function openPanel(p, dev) {
	await p.evaluate(() => {
		document.querySelectorAll('[data-dg-language]').forEach((d) => { if (!d.closest('.dg-mobile-menu__language')) d.open = true; });
	});
	await p.waitForTimeout(200);
	await p.evaluate(() => {
		document.querySelectorAll('.dg-mobile-menu__language [data-dg-language]').forEach((d) => { d.open = true; });
	});
	await p.waitForTimeout(250);
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	let fail = 0;
	const ok = (c, m, x) => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}  (${x})`); };

	for (const [label, dev] of [['phone Pixel 5', 'Pixel 5'], ['phone iPhone SE', 'iPhone SE'], ['tablet iPad Mini', 'iPad Mini'], ['tablet iPad Pro 11', 'iPad Pro 11'], ['desktop 1440', null]]) {
		const p = await prep(b, dev, 1440);
		await openPanel(p, dev);
		const before = await p.evaluate(probe);

		// tap/click the English option in whichever switcher is visible
		const pt = await p.evaluate(() => {
			const vis = [...document.querySelectorAll('.dg-language__option[hreflang="en"]')].find((o) => o.getBoundingClientRect().width > 0);
			const r = vis.getBoundingClientRect();
			return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
		});
		if (dev) await p.touchscreen.tap(pt.x, pt.y);
		else await p.mouse.click(pt.x, pt.y);
		await p.waitForTimeout(500);

		const after = await p.evaluate(probe);
		console.log(`\n=== ${label} ===`);
		before.forEach((s) => console.log(`  before ${s.where}: ${s.rows.map((r) => `${r.lang}${r.cur === 'true' ? '*' : ''}${r.paint ? '[P]' : ''}`).join(' ')}`));
		after.forEach((s) => console.log(`  after  ${s.where}: ${s.rows.map((r) => `${r.lang}${r.cur === 'true' ? '*' : ''}${r.paint ? '[P]' : ''}`).join(' ')}`));
		after.forEach((s) => {
			const painted = s.rows.filter((r) => r.paint).map((r) => r.lang);
			ok(painted.length === 1 && painted[0] === 'en', `[${label}] ${s.where}: only "en" painted mid-reload`, JSON.stringify(painted));
			ok(s.rows.find((r) => r.lang === 'en')?.cur === 'true', `[${label}] ${s.where}: aria-current on "en"`, s.rows.find((r) => r.lang === 'en')?.cur);
			ok(!s.rows.find((r) => r.lang === 'de')?.cur, `[${label}] ${s.where}: "de" cleared`, s.rows.find((r) => r.lang === 'de')?.cur);
		});
		if (dev) await p.screenshot({ path: path.join(__dirname, `mid-${label.split(' ')[1]}.png`) });
		await p.context().close();
	}

	// keyboard activation (Enter) must paint too
	const pk = await prep(b, null, 1440);
	await openPanel(pk, null);
	await pk.evaluate(() => document.querySelector('.dg-language__option[hreflang="en"]').focus());
	await pk.keyboard.press('Enter');
	await pk.waitForTimeout(400);
	const kb = await pk.evaluate(probe);
	const hdr = kb.find((s) => s.where === 'header');
	console.log('\n=== keyboard Enter ===', JSON.stringify(hdr.rows));
	ok(hdr.rows.find((r) => r.lang === 'en')?.paint === true, 'keyboard paints the chosen language', hdr.rows.find((r) => r.lang === 'en')?.paint);
	await pk.close();

	// tapping the ALREADY-current language must not disturb anything
	const ps = await prep(b, null, 1440);
	await openPanel(ps, null);
	const pt2 = await ps.evaluate(() => {
		const o = [...document.querySelectorAll('.dg-language__option[hreflang="de"]')].find((x) => x.getBoundingClientRect().width > 0);
		const r = o.getBoundingClientRect();
		return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
	});
	await ps.mouse.click(pt2.x, pt2.y);
	await ps.waitForTimeout(400);
	const same = await ps.evaluate(probe);
	console.log('=== tap current language ===', JSON.stringify(same.find((s) => s.where === 'header').rows));
	ok(same.find((s) => s.where === 'header').rows.filter((r) => r.cur === 'true').length === 1, 'still exactly one current', JSON.stringify(same.find((s) => s.where === 'header').rows.map((r) => r.cur)));
	await ps.close();

	console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
	await b.close();
	process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

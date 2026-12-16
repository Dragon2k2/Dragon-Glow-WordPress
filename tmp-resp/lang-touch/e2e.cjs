/* End-to-end on real navigation: tap "English" on a touch device, let the URL
   change, and confirm only the NEW current language is painted (no leftover). */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';
const ACTIVE = 'rgb(243, 234, 213)';

const probe = () => {
	const ACTIVE = 'rgb(243, 234, 213)';
	const panel = document.querySelector('.dg-mobile-menu__language .dg-language__panel') || document.querySelector('.dg-language__panel');
	if (!panel) return { rows: [], painted: [], hoverCapable: matchMedia('(hover: hover)').matches };
	const rows = [...panel.querySelectorAll('.dg-language__option')].map((o) => ({
		t: o.textContent.replace(/\s+/g, ' ').trim(),
		cur: o.hasAttribute('aria-current'),
		bg: getComputedStyle(o).backgroundColor,
	}));
	return { hoverCapable: matchMedia('(hover: hover)').matches, rows, painted: rows.filter((r) => r.bg === ACTIVE).map((r) => r.t) };
};

async function prep(b, dev) {
	const ctx = await b.newContext({ ...devices[dev] });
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
	await p.evaluate(() => document.fonts.ready);
	await p.evaluate(() => { const t = document.querySelector('#dg-mobile-menu-toggle'); if (t) t.click(); });
	await p.waitForTimeout(400);
	await p.evaluate(() => {
		const d = document.querySelector('.dg-mobile-menu__language .dg-language') || document.querySelector('.dg-language');
		if (d && d.tagName === 'DETAILS') d.open = true;
	});
	await p.waitForTimeout(350);
	return p;
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	let fail = 0;
	const ok = (c, m, x) => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}  (${x})`); };

	for (const dev of ['Pixel 5', 'iPad Mini']) {
		const p = await prep(b, dev);
		const start = await p.evaluate(probe);
		console.log(`\n=== ${dev} start ===`, JSON.stringify(start.painted));

		// real navigation (no click interception)
		const pt = await p.evaluate(() => {
			const o = document.querySelector('.dg-language__option:not([aria-current])');
			const r = o.getBoundingClientRect();
			return { x: r.x + r.width / 2, y: r.y + r.height / 2, href: o.href };
		});
		await Promise.all([p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {}), p.touchscreen.tap(pt.x, pt.y)]);
		await p.waitForTimeout(800);

		// reopen the drawer + panel on the new page
		const url = p.url();
		await p.evaluate(() => { const t = document.querySelector('#dg-mobile-menu-toggle'); if (t) t.click(); });
		await p.waitForTimeout(450);
		await p.evaluate(() => {
			const d = document.querySelector('.dg-mobile-menu__language .dg-language') || document.querySelector('.dg-language');
			if (d && d.tagName === 'DETAILS') d.open = true;
		});
		await p.waitForTimeout(400);
		const after = await p.evaluate(probe);
		const current = after.rows.filter((r) => r.cur).map((r) => r.t);
		console.log(` navigated → ${url}`);
		console.log(' after painted', JSON.stringify(after.painted), '| current', JSON.stringify(current));
		ok(after.painted.length === 1, `[${dev}] one painted row after navigating`, JSON.stringify(after.painted));
		ok(JSON.stringify(after.painted) === JSON.stringify(current), `[${dev}] painted === current`, `${after.painted} vs ${current}`);
		if (dev === 'Pixel 5') await p.screenshot({ path: path.join(__dirname, 'after-nav-390.png') });
		await p.context().close();
	}

	console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
	await b.close();
	process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

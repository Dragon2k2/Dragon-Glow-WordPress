/* Verify the touch fix on real touch emulation (hover: none) for phone AND
   tablet, and confirm desktop is unchanged (hover still paints). */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';

const probe = () => {
	const panel = document.querySelector('.dg-mobile-menu__language .dg-language__panel') || document.querySelector('.dg-language__panel');
	const rows = [...panel.querySelectorAll('.dg-language__option')].map((o) => {
		const c = getComputedStyle(o);
		return {
			t: o.textContent.replace(/\s+/g, ' ').trim(),
			cur: o.hasAttribute('aria-current'),
			hover: o.matches(':hover'),
			bg: c.backgroundColor,
			border: c.borderTopColor,
		};
	});
	const ACTIVE = 'rgb(243, 234, 213)';
	return {
		hoverCapable: matchMedia('(hover: hover)').matches,
		rows,
		painted: rows.filter((r) => r.bg === ACTIVE).map((r) => r.t),
		currentCount: rows.filter((r) => r.cur).length,
	};
};

async function setup(b, dev, w) {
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
	await p.evaluate(() => document.fonts.ready);
	return p;
}

async function openDrawer(p) {
	await p.evaluate(() => {
		const t = document.querySelector('#dg-mobile-menu-toggle');
		if (t) t.click();
	});
	await p.waitForTimeout(400);
	await p.evaluate(() => {
		const d = document.querySelector('.dg-mobile-menu__language .dg-language') || document.querySelector('.dg-language');
		if (d && d.tagName === 'DETAILS') d.open = true;
	});
	await p.waitForTimeout(350);
}

async function tapOther(p) {
	await p.evaluate(() => {
		document.querySelectorAll('.dg-language__option').forEach((a) => a.addEventListener('click', (e) => e.preventDefault(), { capture: true }));
	});
	const pt = await p.evaluate(() => {
		const o = document.querySelector('.dg-language__option:not([aria-current])');
		const r = o.getBoundingClientRect();
		return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
	});
	await p.touchscreen.tap(pt.x, pt.y);
	await p.waitForTimeout(500);
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	let fail = 0;
	const ok = (c, m, x) => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}  (${x})`); };

	for (const [label, dev] of [['phone Pixel 5', 'Pixel 5'], ['phone iPhone SE', 'iPhone SE'], ['tablet iPad Mini', 'iPad Mini'], ['tablet iPad Pro 11', 'iPad Pro 11']]) {
		const p = await setup(b, dev);
		await openDrawer(p);
		const before = await p.evaluate(probe);
		await tapOther(p);
		const after = await p.evaluate(probe);
		console.log(`\n=== ${label} (hover:hover = ${after.hoverCapable}) ===`);
		console.log(' before', JSON.stringify(before.painted), 'after', JSON.stringify(after.painted), 'tappedHover', after.rows.find((r) => !r.cur)?.hover);
		ok(after.hoverCapable === false, `[${label}] touch device (hover: none)`, after.hoverCapable);
		ok(after.painted.length === 1, `[${label}] exactly ONE painted row after tap`, JSON.stringify(after.painted));
		ok(after.painted[0] === after.rows.find((r) => r.cur)?.t, `[${label}] painted row IS the current one`, after.painted[0]);
		await p.context().close();
	}

	// desktop must keep its hover behaviour
	const pd = await setup(b, null, 1440);
	await pd.click('.dg-language > summary');
	await pd.waitForTimeout(350);
	const d0 = await pd.evaluate(probe);
	await pd.hover('.dg-language__option:not([aria-current])');
	await pd.waitForTimeout(300);
	const d1 = await pd.evaluate(probe);
	console.log('\n=== desktop 1440 (hover:hover =', d1.hoverCapable, ') ===');
	console.log(' idle painted', JSON.stringify(d0.painted), '| hovered painted', JSON.stringify(d1.painted));
	ok(d1.painted.length === 2, 'desktop: current + hovered both painted (unchanged)', JSON.stringify(d1.painted));
	ok(d1.rows.find((r) => !r.cur).hover === true, 'desktop: hover reaches the other row', true);
	await pd.close();

	console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
	await b.close();
	process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

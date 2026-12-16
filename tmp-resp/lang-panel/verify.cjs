/* Verify: row gutter > 0, panel margins even, active vs hover still distinct
   only by which row carries it, and the drawer panel matches. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';

function probe() {
	const panel = document.querySelector('.dg-language__panel');
	const opts = [...panel.querySelectorAll('.dg-language__option')];
	const pr = panel.getBoundingClientRect();
	const st = (el) => { const c = getComputedStyle(el); return { bg: c.backgroundColor, border: c.borderTopColor }; };
	const rows = opts.map((o) => {
		const r = o.getBoundingClientRect();
		return { t: o.textContent.replace(/\s+/g, ' ').trim(), x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), b: +r.bottom.toFixed(1), cur: o.hasAttribute('aria-current'), ...st(o) };
	});
	return {
		panel: { w: +pr.width.toFixed(1), h: +pr.height.toFixed(1), x: +pr.x.toFixed(1), y: +pr.y.toFixed(1), pad: getComputedStyle(panel).padding, display: getComputedStyle(panel).display, gap: getComputedStyle(panel).rowGap },
		rows,
		gapBetweenRows: rows.length > 1 ? +(rows[1].y - rows[0].b).toFixed(2) : null,
		insetL: +(rows[0].x - pr.x).toFixed(2),
		insetR: +(pr.right - (rows[0].x + rows[0].w)).toFixed(2),
		insetTop: +(rows[0].y - pr.y).toFixed(2),
		insetBottom: +(pr.bottom - rows[rows.length - 1].b).toFixed(2),
		docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
}

async function open(b, w) {
	const p = await b.newPage({ viewport: { width: w, height: 900 } });
	await p.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
	await p.waitForTimeout(200);
	return p;
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	let fail = 0;
	const ok = (c, m, x) => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}  (${x})`); };

	for (const w of [1024, 1280, 1440, 1920]) {
		const p = await open(b, w);
		await p.click('.dg-language > summary');
		await p.waitForTimeout(350);
		const idle = await p.evaluate(probe);
		console.log(`\n${w}px`, JSON.stringify(idle.panel), 'rows', idle.rows.map((r) => `${r.t} ${r.w}x${r.h}`).join(' | '));
		ok(idle.gapBetweenRows >= 3.5 && idle.gapBetweenRows <= 4.5, `[${w}] 4px gutter between rows`, idle.gapBetweenRows);
		ok(Math.abs(idle.insetL - idle.insetR) < 0.5, `[${w}] even side insets`, `${idle.insetL}/${idle.insetR}`);
		ok(Math.abs(idle.insetTop - 5) < 0.5 && Math.abs(idle.insetBottom - 5) < 0.5, `[${w}] even top/bottom insets`, `${idle.insetTop}/${idle.insetBottom}`);
		ok(idle.rows.every((r) => r.h >= 44), `[${w}] rows >= 44px tall`, idle.rows.map((r) => r.h).join(','));
		ok(idle.docOverflow <= 0, `[${w}] no overflow`, idle.docOverflow);

		// active vs hover both painted, rows no longer touch
		await p.hover('.dg-language__option:not([aria-current])');
		await p.waitForTimeout(300);
		const hov = await p.evaluate(probe);
		const act = hov.rows.find((r) => r.cur);
		const hovRow = hov.rows.find((r) => !r.cur);
		ok(act.bg === hovRow.bg && act.border === hovRow.border, `[${w}] active + hover share the brand fill`, `${act.bg}`);
		ok(hov.gapBetweenRows >= 3.5, `[${w}] gutter survives hover`, hov.gapBetweenRows);

		await p.screenshot({ path: path.join(__dirname, `panel-${w}.png`), clip: { x: Math.round(idle.panel.x - 8), y: Math.round(idle.panel.y - 8), width: Math.round(idle.panel.w + 16), height: Math.round(idle.panel.h + 16) } });
		await p.close();
	}

	// mobile drawer panel keeps the same rhythm
	const pm = await open(b, 390);
	await pm.evaluate(() => {
		const t = document.querySelector('#dg-mobile-menu-toggle');
		if (t) t.click();
	});
	await pm.waitForTimeout(500);
	const mob = await pm.evaluate(() => {
		const panel = document.querySelector('.dg-mobile-menu__language .dg-language__panel') || document.querySelector('.dg-language__panel');
		const opts = [...panel.querySelectorAll('.dg-language__option')];
		const r = opts.map((o) => o.getBoundingClientRect());
		return { display: getComputedStyle(panel).display, gap: getComputedStyle(panel).rowGap, rows: r.length, gapY: r.length > 1 ? +(r[1].y - r[0].bottom).toFixed(2) : null };
	});
	console.log('\n390px drawer', JSON.stringify(mob));
	ok(mob.gapY === null || mob.gapY >= 3.5, 'drawer keeps the gutter', mob.gapY);

	console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
	await b.close();
	process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

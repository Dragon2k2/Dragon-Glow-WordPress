/* Isolated A/B for THIS task only: working-tree CSS (disk) vs the same file
   with just the `.dg-login__register-link` block reverted to the pre-task
   border-bottom version. Nothing else differs, so any geometry delta is
   caused solely by this change. */
const { chromium } = require('playwright');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';
const SEL = '.dg-login__register-link';

const diskCss = fs.readFileSync(path.join(T, 'assets/css/login.css'), 'utf8');

// The exact pre-task declarations, replayed with a higher-specificity id scope
// so they win regardless of order.
const preTask = `
html body .dg-login__register-link{
	text-decoration: none;
	border-bottom: 1px solid #8c6d23;
	padding-bottom: 0;
}
html body .dg-login__register-link:hover{
	border-bottom-color: var(--auth-gold-900);
	text-decoration-color: currentColor;
}`;

async function measure(p) {
	await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' }), SEL);
	await p.waitForTimeout(240);
	const g = await p.evaluate((s) => {
		const a = document.querySelector(s);
		const b = a.getBoundingClientRect();
		const R = (sel) => { const e = document.querySelector(sel); return e ? +e.getBoundingClientRect().top.toFixed(2) : null; };
		return {
			x: b.x, y: b.y, w: b.width, h: b.height,
			linkTop: +b.top.toFixed(2), linkBottom: +b.bottom.toFixed(2),
			promptTop: R('.dg-login__register-prompt'),
			promptH: +document.querySelector('.dg-login__register-prompt').getBoundingClientRect().height.toFixed(2),
			footTop: R('.dg-login__footnote'),
			badgeTop: R('.dg-login__trust-badges'),
			docH: document.documentElement.scrollHeight,
		};
	}, SEL);
	const clip = { x: Math.round(g.x - 6), y: Math.round(g.y - 10), width: Math.round(g.w + 12), height: Math.round(g.h + 18) };
	const buf = await p.screenshot({ clip });
	const { data, info } = await sharp(buf).greyscale().raw().toBuffer({ resolveWithObject: true });
	const { width: W, height: H } = info;
	const rows = [];
	for (let y = 0; y < H; y++) {
		let dark = 0;
		for (let x = 0; x < W; x++) if (data[y * W + x] < 175) dark++;
		rows.push(dark);
	}
	let ruleRow = -1, best = 0;
	for (let y = 0; y < H; y++) if (rows[y] > W * 0.4 && rows[y] > best) { best = rows[y]; ruleRow = y; }
	let inkBottom = -1;
	for (let y = (ruleRow > 0 ? ruleRow - 1 : H - 1); y >= 0; y--) if (rows[y] > 0) { inkBottom = y; break; }
	return { ...g, gapPx: ruleRow > 0 ? +((ruleRow - inkBottom - 1) / 4).toFixed(2) : null, ruleWPx: +(best / 4).toFixed(1) };
}

async function makePage(b, extra) {
	const p = await b.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 4 });
	await p.goto(BASE + '/login/?cb=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector(SEL);
	await p.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|account|login))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/account.css']) {
		await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
	}
	await p.addStyleTag({ content: diskCss });
	if (extra) await p.addStyleTag({ content: extra });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(300);
	return p;
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const pBefore = await makePage(b, preTask);
	const pAfter = await makePage(b, '');
	let fail = 0;
	const ok = (c, m, x) => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}  (${x})`); };

	for (const w of [320, 360, 390, 480, 639, 640, 768, 1023, 1024, 1280, 1440, 1920]) {
		await pBefore.setViewportSize({ width: w, height: 1000 });
		await pAfter.setViewportSize({ width: w, height: 1000 });
		await pBefore.waitForTimeout(230);
		await pAfter.waitForTimeout(230);
		const a = await measure(pBefore);
		const z = await measure(pAfter);
		console.log(`${w}px  before gap ${a.gapPx} | after gap ${z.gapPx}   boxH ${a.h}->${z.h}`);
		ok(z.gapPx >= 2 && z.gapPx <= 3.5, `[${w}] underline hugs the glyphs`, z.gapPx);
		ok(z.gapPx < a.gapPx - 2, `[${w}] materially closer to the words`, `${a.gapPx} -> ${z.gapPx}`);
		ok(a.h === z.h && a.promptH === z.promptH && a.promptTop === z.promptTop
			&& a.footTop === z.footTop && a.badgeTop === z.badgeTop && a.docH === z.docH,
			`[${w}] nothing shifted`, `boxH ${a.h}/${z.h} prompt ${a.promptTop}/${z.promptTop} foot ${a.footTop}/${z.footTop} badge ${a.badgeTop}/${z.badgeTop} docH ${a.docH}/${z.docH}`);
	}

	// screenshots
	for (const [p, name] of [[pBefore, 'before'], [pAfter, 'after']]) {
		await p.setViewportSize({ width: 1440, height: 1000 });
		await p.waitForTimeout(200);
		await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' }), SEL);
		await p.waitForTimeout(240);
		const box = await p.evaluate(() => {
			const r = document.querySelector('.dg-login__register-prompt').getBoundingClientRect();
			return { x: Math.round(r.x - 34), y: Math.round(r.y - 16), width: Math.round(r.width + 68), height: Math.round(r.height + 32) };
		});
		await p.screenshot({ path: path.join(__dirname, `${name}.png`), clip: box });
	}

	console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
	await b.close();
	process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

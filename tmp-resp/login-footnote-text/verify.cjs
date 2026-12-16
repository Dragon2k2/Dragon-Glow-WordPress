/* Verify the shipped fix: read CSS from disk, assert
   - footnote TEXT baseline == quote text baseline (0.00)
   - bullet sits on that same text row (its centre within ±1px of the words)
   - the two column footer rules still share one axis (ruleDelta 0)
   - mobile/tablet (<1024px) untouched. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';

function probe() {
	const baseline = (host) => {
		const s = document.createElement('span');
		s.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
		host.insertBefore(s, host.firstChild);
		const y = s.getBoundingClientRect().bottom;
		s.remove();
		return y;
	};
	const q = document.querySelector('.dg-login__quote');
	const item = document.querySelector('.dg-login__footnote-item');
	const txt = item.querySelector('span:not(.material-symbols-outlined)');
	const icon = item.querySelector('.material-symbols-outlined');
	const dot = document.querySelector('.dg-login__dot');
	const band = document.querySelector('.dg-login__footnote');
	const ritual = document.querySelector('.dg-login__ritual');
	const R = (el) => { const b = el.getBoundingClientRect(); return { y: b.y, b: b.bottom, h: b.height, c: b.y + b.height / 2 }; };
	const rows = new Set([...band.children].map((c) => Math.round(c.getBoundingClientRect().y))).size;
	return {
		ruleDelta: +(R(band).y - R(ritual).y).toFixed(2),
		baseDelta: +(baseline(txt) - baseline(q)).toFixed(2),
		dotVsText: +(R(dot).c - R(txt).c).toFixed(2),
		iconVsText: +(R(icon).c - R(txt).c).toFixed(2),
		rows,
		docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
	await p.goto(BASE + '/login/?cb=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-login__footnote');
	await p.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|account|login))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/account.css', 'assets/css/login.css']) {
		await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
	}
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(400);

	let fail = 0;
	const ok = (cond, msg, extra) => { if (!cond) fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  ' + extra : ''}`); };

	for (const w of [1024, 1100, 1280, 1366, 1440, 1920]) {
		await p.setViewportSize({ width: w, height: 1000 });
		await p.waitForTimeout(180);
		const r = await p.evaluate(probe);
		console.log(`\n--- ${w}px ---`, JSON.stringify(r));
		ok(r.ruleDelta === 0, `ruleDelta = 0`, String(r.ruleDelta));
		ok(Math.abs(r.baseDelta) <= 0.01, `footnote baseline on quote baseline`, String(r.baseDelta));
		ok(Math.abs(r.dotVsText) <= 1, `bullet on the text row`, String(r.dotVsText));
		ok(Math.abs(r.iconVsText) <= 1, `icon on the text row`, String(r.iconVsText));
		ok(r.rows <= 2, `footnote on at most 2 rows (never fragmented)`, String(r.rows));
		ok(r.docOverflow <= 0, `no horizontal overflow`, String(r.docOverflow));
	}

	// stacked layouts must be untouched: no desktop tokens leaking
	for (const w of [320, 390, 640, 768, 1023]) {
		await p.setViewportSize({ width: w, height: 1000 });
		await p.waitForTimeout(180);
		const r = await p.evaluate(() => {
			const band = document.querySelector('.dg-login__footnote');
			const dot = document.querySelector('.dg-login__dot');
			const cs = getComputedStyle(band);
			return {
				alignItems: cs.alignItems,
				paddingTop: cs.paddingTop,
				dotAlign: getComputedStyle(dot).alignSelf,
				iconTopGap: (() => {
					const it = document.querySelector('.dg-login__footnote-item');
					const ic = it.querySelector('.material-symbols-outlined');
					return +(ic.getBoundingClientRect().y - it.getBoundingClientRect().y).toFixed(2);
				})(),
				docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
			};
		});
		console.log(`\n--- ${w}px (stacked) ---`, JSON.stringify(r));
		ok(r.alignItems === 'center', `stacked keeps align-items: center`, r.alignItems);
		ok(r.paddingTop === '29px', `stacked keeps padding-top: 29px`, r.paddingTop);
		ok(r.dotAlign === 'center', `stacked dot keeps centre alignment`, r.dotAlign);
		ok(r.docOverflow <= 0, `no horizontal overflow`, String(r.docOverflow));
	}

	console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
	await b.close();
	process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

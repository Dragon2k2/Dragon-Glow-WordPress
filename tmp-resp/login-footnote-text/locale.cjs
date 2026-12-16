/* Locale + visual confirmation.
   1) DE (dg_lang=de): the German copy is longer — assert the baselines still
      match and nothing wraps into a third row.
   2) Screenshot the two footer bands side by side at 1440px for a pixel check. */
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
	const dot = document.querySelector('.dg-login__dot');
	const band = document.querySelector('.dg-login__footnote');
	const ritual = document.querySelector('.dg-login__ritual');
	return {
		ruleDelta: +(band.getBoundingClientRect().y - ritual.getBoundingClientRect().y).toFixed(2),
		baseDelta: +(baseline(txt) - baseline(q)).toFixed(2),
		dotVsText: +((dot.getBoundingClientRect().y + dot.getBoundingClientRect().height / 2) - (txt.getBoundingClientRect().y + txt.getBoundingClientRect().height / 2)).toFixed(2),
		rows: new Set([...band.children].map((c) => Math.round(c.getBoundingClientRect().y))).size,
		quoteText: q.textContent.trim(),
		footText: band.textContent.replace(/\s+/g, ' ').trim(),
	};
}

async function load(p, url) {
	await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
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
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	let fail = 0;
	const ok = (c, m, x) => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}${x !== undefined ? '  ' + x : ''}`); };

	for (const [label, url] of [['EN', BASE + '/login/'], ['DE', BASE + '/login/?dg_lang=de']]) {
		const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
		await load(p, url + (url.includes('?') ? '&' : '?') + 'cb=' + Date.now());
		console.log(`\n=== ${label} ===`);
		for (const w of [1024, 1280, 1440]) {
			await p.setViewportSize({ width: w, height: 1000 });
			await p.waitForTimeout(180);
			const r = await p.evaluate(probe);
			console.log(` ${w}px`, JSON.stringify(r));
			ok(r.ruleDelta === 0, `[${label} ${w}] rules share one axis`, r.ruleDelta);
			ok(Math.abs(r.baseDelta) <= 0.01, `[${label} ${w}] baselines match`, r.baseDelta);
			ok(Math.abs(r.dotVsText) <= 1, `[${label} ${w}] bullet on text row`, r.dotVsText);
			ok(r.rows <= 2, `[${label} ${w}] at most 2 rows`, r.rows);
		}
		if (label === 'EN') {
			await p.setViewportSize({ width: 1440, height: 1000 });
			await p.waitForTimeout(200);
			await p.evaluate(() => document.querySelector('.dg-login__footnote').scrollIntoView({ block: 'end', behavior: 'instant' }));
			await p.waitForTimeout(200);
			const box = await p.evaluate(() => {
				const r = document.querySelector('.dg-login__ritual').getBoundingClientRect();
				const f = document.querySelector('.dg-login__footnote').getBoundingClientRect();
				const left = Math.min(r.x, f.x) - 12;
				const right = Math.max(r.right, f.right) + 12;
				const top = Math.min(r.y, f.y) - 12;
				const bottom = Math.max(r.bottom, r.bottom) + 6;
				return { x: Math.round(left), y: Math.round(top), width: Math.round(right - left), height: Math.round(bottom - top) };
			});
			await p.screenshot({ path: path.join(__dirname, 'footer-bands.png'), clip: box });
			console.log('shot → footer-bands.png', JSON.stringify(box));
		}
		await p.close();
	}
	console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
	await b.close();
	process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

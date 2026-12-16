/* DE verification + before/after screenshots of the two footer rules. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const ROOT = path.join(__dirname, '..', '..');
const BASE = 'https://dragonglow.freehosting.dev';

const probe = () => {
	const r = document.querySelector('.dg-login__ritual').getBoundingClientRect();
	const f = document.querySelector('.dg-login__footnote').getBoundingClientRect();
	const rEl = document.querySelector('.dg-login__ritual');
	const fEl = document.querySelector('.dg-login__footnote');
	return {
		ritualY: +r.top.toFixed(2),
		footY: +f.top.toFixed(2),
		delta: +(f.top - r.top).toFixed(2),
		fits: `${rEl.scrollHeight <= Math.ceil(rEl.clientHeight) + 1 ? 'ok' : 'CLIP'}/${fEl.scrollHeight <= Math.ceil(fEl.clientHeight) + 1 ? 'ok' : 'CLIP'}`,
		overflowX: document.documentElement.scrollWidth - innerWidth,
	};
};

async function mount(b, url, css) {
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__footnote');
	await page.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|account|login))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/account.css']) {
		await page.addStyleTag({ content: fs.readFileSync(path.join(THEME, f), 'utf8') });
	}
	await page.addStyleTag({ content: css });
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(600);
	return page;
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const HEAD = execSync('git show HEAD:wp-content/themes/dragon-glow/assets/css/login.css', { cwd: ROOT, encoding: 'utf8' });
	const WORK = fs.readFileSync(path.join(THEME, 'assets', 'css', 'login.css'), 'utf8');
	const DE = `${BASE}/login/?dg_lang=de&cb=${Date.now()}`;

	let bad = 0;
	for (const [label, css] of [['HEAD', HEAD], ['NEW', WORK]]) {
		const page = await mount(b, DE, css);
		const rows = [];
		for (const w of [1024, 1152, 1280, 1440]) {
			await page.setViewportSize({ width: w, height: 900 });
			await page.waitForTimeout(120);
			rows.push({ w, ...(await page.evaluate(probe)) });
		}
		console.log(`--- DE ${label} ---`);
		console.table(rows);
		if (label === 'NEW') {
			for (const r of rows) {
				if (Math.abs(r.delta) > 0.5) { console.error(`  x DE ${r.w}px off by ${r.delta}`); bad++; }
				if (r.fits !== 'ok/ok') { console.error(`  x DE ${r.w}px clipped`); bad++; }
				if (r.overflowX > 0) { console.error(`  x DE ${r.w}px overflow`); bad++; }
			}
		}
		await page.close();
	}

	// before / after crops covering both footer rules
	for (const [label, css] of [['before', HEAD], ['after', WORK]]) {
		const page = await mount(b, `${BASE}/login/?cb=${Date.now()}`, css);
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.waitForTimeout(400);
		const box = await page.evaluate(() => {
			const r = document.querySelector('.dg-login__ritual').getBoundingClientRect();
			const f = document.querySelector('.dg-login__footnote').getBoundingClientRect();
			const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
			const top = Math.max(0, r.top - 24);
			const bottom = Math.min(document.documentElement.clientHeight, Math.max(r.bottom, f.bottom) + 24);
			const left = Math.max(0, frame.left - 4);
			const right = Math.min(document.documentElement.clientWidth, frame.right + 4);
			return { x: left, y: top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) };
		});
		await page.screenshot({ path: path.join(__dirname, `${label}-footer-1440.png`), clip: box });
		await page.close();
	}

	if (bad) { console.error(`\nFAIL (${bad})`); process.exit(1); }
	console.log('\nPASS - DE aligned, no clipping, screenshots written.');
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

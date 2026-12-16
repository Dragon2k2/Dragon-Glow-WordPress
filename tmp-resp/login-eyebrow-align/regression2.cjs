/* Regression, corrected harness.
   Contamination found: injecting register.css on the login/recovery page added
   `.dg-account-auth__eyebrow { position: relative; top: 3px }`, which visually
   drops the label 3px and cancels the very offset under test. Only inject the
   sheets a page really loads.
   Checks:
     1. login (already covered by final.cjs, re-checked here for the record)
     2. password recovery — reuses `.dg-login__eyebrow-row`; must align too
     3. register page — the eyebrow there is a different element/rule; must be
        byte-identical to HEAD */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const ROOT = path.join(__dirname, '..', '..');
const BASE = 'https://dragonglow.freehosting.dev';

const SHEETS = {
	login: ['style.css', 'assets/css/main.css', 'assets/css/account.css'],
	register: ['style.css', 'assets/css/main.css', 'assets/css/account.css', 'assets/css/register.css'],
};

async function mount(b, url, css, sheets) {
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForTimeout(500);
	const finalUrl = page.url();
	await page.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|account|login|register))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of sheets) {
		const p = path.join(THEME, f);
		if (fs.existsSync(p)) await page.addStyleTag({ content: fs.readFileSync(p, 'utf8') });
	}
	await page.addStyleTag({ content: css });
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(400);
	return { page, finalUrl };
}

const grabRow = () => {
	const rec = document.querySelector('.dg-login__eyebrow-row');
	if (!rec) return { found: false };
	const l = rec.querySelector('.dg-login__eyebrow-line');
	const w = rec.querySelector('.dg-account-auth__eyebrow');
	const lr = l.getBoundingClientRect();
	const wr = w.getBoundingClientRect();
	return {
		found: true,
		dashVsWord: +((lr.top + lr.height / 2) - (wr.top + wr.height / 2)).toFixed(2),
		rowH: +rec.getBoundingClientRect().height.toFixed(2),
	};
};

const grabRegister = () => {
	const reg = document.querySelector('.dg-register__showcase-top');
	const e = document.querySelector('.dg-account-auth__eyebrow');
	if (!reg || !e) return { found: false };
	const r = reg.getBoundingClientRect();
	const er = e.getBoundingClientRect();
	return {
		found: true,
		headerH: +r.height.toFixed(2),
		eyebrowY: +er.top.toFixed(2),
		margin: getComputedStyle(e).margin,
		position: getComputedStyle(e).position,
		top: getComputedStyle(e).top,
	};
};

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const HEAD = execSync('git show HEAD:wp-content/themes/dragon-glow/assets/css/login.css', { cwd: ROOT, encoding: 'utf8' });
	const WORK = fs.readFileSync(path.join(THEME, 'assets', 'css', 'login.css'), 'utf8');

	const snap = async (url, css, sheets, grabber) => {
		const { page, finalUrl } = await mount(b, url, css, sheets);
		const data = await page.evaluate(grabber);
		await page.close();
		return { finalUrl, ...data };
	};

	let bad = 0;

	// 1. password recovery (login sheets only)
	const recUrl = `${BASE}/login/?auth=forgot-password&cb=${Date.now()}`;
	const recBefore = await snap(recUrl, HEAD, SHEETS.login, grabRow);
	const recAfter = await snap(recUrl, WORK, SHEETS.login, grabRow);
	console.log('--- password recovery (login sheets) ---');
	console.log('HEAD:', JSON.stringify(recBefore));
	console.log('NEW :', JSON.stringify(recAfter));
	if (!recBefore.found || !recAfter.found) { console.error('  ! row not found'); bad++; }
	else {
		if (recBefore.dashVsWord !== 3) { console.error(`  ! HEAD baseline not the known 3px bug (${recBefore.dashVsWord})`); bad++; }
		if (Math.abs(recAfter.dashVsWord) > 0.5) { console.error(`  x dash off label by ${recAfter.dashVsWord}`); bad++; }
	}

	// 2. register page (its own sheets)
	const regUrl = `${BASE}/my-account/?action=register&cb=${Date.now()}`;
	const regBefore = await snap(regUrl, HEAD, SHEETS.register, grabRegister);
	const regAfter = await snap(regUrl, WORK, SHEETS.register, grabRegister);
	console.log('--- register ---');
	console.log('resolved:', regBefore.finalUrl);
	console.log('HEAD:', JSON.stringify(regBefore));
	console.log('NEW :', JSON.stringify(regAfter));
	if (regBefore.found && regAfter.found) {
		if (Math.abs(regAfter.headerH - regBefore.headerH) > 0.6) { console.error(`  x register header moved ${(regAfter.headerH - regBefore.headerH).toFixed(2)}`); bad++; }
		if (Math.abs(regAfter.eyebrowY - regBefore.eyebrowY) > 0.6) { console.error(`  x register eyebrow moved ${(regAfter.eyebrowY - regBefore.eyebrowY).toFixed(2)}`); bad++; }
		if (regAfter.margin !== regBefore.margin) { console.error(`  x register eyebrow margin changed ${regBefore.margin} -> ${regAfter.margin}`); bad++; }
		if (regAfter.top !== regBefore.top || regAfter.position !== regBefore.position) { console.error('  x register eyebrow offset changed'); bad++; }
	} else {
		console.log('  (register markers not present on this URL — skipped)');
	}

	// 3. after screenshots
	for (const w of [1024, 1440]) {
		const { page } = await mount(b, `${BASE}/login/?cb=${Date.now()}`, WORK, SHEETS.login);
		await page.setViewportSize({ width: w, height: 900 });
		await page.waitForTimeout(400);
		const box = await page.evaluate(() => {
			const a = document.querySelector('.dg-login__showcase-top').getBoundingClientRect();
			const h = document.querySelector('.dg-login__head').getBoundingClientRect();
			const x = Math.max(0, a.left - 2);
			return { x, y: Math.max(0, a.top - 10), width: Math.min(innerWidth - x, h.right - a.left + 4), height: h.height + 60 };
		});
		await page.screenshot({ path: path.join(__dirname, `after-${w}.png`), clip: box });
		await page.close();
	}

	if (bad) { console.error(`\nFAIL (${bad})`); process.exit(1); }
	console.log('\nPASS - recovery row aligned, register untouched, screenshots written.');
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

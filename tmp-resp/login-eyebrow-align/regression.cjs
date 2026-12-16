/* Regression: the change is scoped to `.dg-login__eyebrow-row`, so
   - register.php (eyebrow sits in `.dg-register__showcase-top`, has its own rule)
   - password-recovery view (reuses `.dg-login__eyebrow-row`)
   must be checked for unintended movement.
   Also captures after-screenshots at 1024/1440. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const ROOT = path.join(__dirname, '..', '..');
const BASE = 'https://dragonglow.freehosting.dev';

const grab = () => {
	const q = (s) => document.querySelector(s);
	const out = {};
	const reg = q('.dg-register__showcase-top');
	if (reg) {
		const e = reg.querySelector('.dg-account-auth__eyebrow');
		const t = reg.getBoundingClientRect();
		const er = e.getBoundingClientRect();
		out.registerTopH = +t.height.toFixed(2);
		out.registerEyebrowY = +er.top.toFixed(2);
		out.registerEyebrowMargin = getComputedStyle(e).margin;
	}
	const rec = q('.dg-login__eyebrow-row');
	if (rec) {
		const l = rec.querySelector('.dg-login__eyebrow-line');
		const w = rec.querySelector('.dg-account-auth__eyebrow');
		const lr = l.getBoundingClientRect();
		const wr = w.getBoundingClientRect();
		out.recoveryDashVsWord = +((lr.top + lr.height / 2) - (wr.top + wr.height / 2)).toFixed(2);
		out.recoveryRowH = +rec.getBoundingClientRect().height.toFixed(2);
	}
	return out;
};

async function mount(b, url, css) {
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForTimeout(400);
	await page.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|account|login|register))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/account.css', 'assets/css/register.css']) {
		const p = path.join(THEME, f);
		if (fs.existsSync(p)) await page.addStyleTag({ content: fs.readFileSync(p, 'utf8') });
	}
	await page.addStyleTag({ content: css });
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(400);
	return page;
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const HEAD = execSync('git show HEAD:wp-content/themes/dragon-glow/assets/css/login.css', { cwd: ROOT, encoding: 'utf8' });
	const WORK = fs.readFileSync(path.join(THEME, 'assets', 'css', 'login.css'), 'utf8');

	const cases = [
		['register', `${BASE}/my-account/?action=register&cb=${Date.now()}`],
		['recovery', `${BASE}/login/?auth=forgot-password&cb=${Date.now()}`],
	];
	const snapshot = async (url, css) => {
		const p = await mount(b, url, css);
		const r = await p.evaluate(grab);
		await p.close();
		return r;
	};
	let bad = 0;
	for (const [name, url] of cases) {
		const before = await snapshot(url, HEAD);
		const after = await snapshot(url, WORK);
		console.log(`--- ${name} ---`);
		console.log('HEAD:', JSON.stringify(before));
		console.log('NEW :', JSON.stringify(after));
		if (before.registerTopH !== undefined && Math.abs(after.registerTopH - before.registerTopH) > 0.6) { console.error('  x register header moved'); bad++; }
		if (name === 'recovery' && Math.abs(after.recoveryDashVsWord) > 0.5) { console.error(`  x recovery dash off by ${after.recoveryDashVsWord}`); bad++; }
		if (name === 'recovery' && before.recoveryDashVsWord !== undefined && Math.abs(before.recoveryDashVsWord) < 2) { console.error('  x recovery baseline was already aligned - cannot prove fix'); bad++; }
	}

	// after-screenshots
	for (const w of [1024, 1440]) {
		const page = await mount(b, `${BASE}/login/?cb=${Date.now()}`, WORK);
		await page.setViewportSize({ width: w, height: 900 });
		await page.waitForTimeout(400);
		const box = await page.evaluate(() => {
			const a = document.querySelector('.dg-login__showcase-top').getBoundingClientRect();
			const h = document.querySelector('.dg-login__head').getBoundingClientRect();
			return { x: Math.max(0, a.left - 2), y: Math.max(0, a.top - 10), width: Math.min(innerWidth - Math.max(0, a.left - 2), h.right - a.left + 4), height: h.height + 60 };
		});
		await page.screenshot({ path: path.join(__dirname, `after-${w}.png`), clip: box });
		await page.close();
	}

	if (bad) { console.error(`\nFAIL (${bad})`); process.exit(1); }
	console.log('\nPASS - register header untouched; password-recovery row now level too; screenshots written.');
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

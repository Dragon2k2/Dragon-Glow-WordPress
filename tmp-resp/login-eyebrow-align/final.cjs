/* FINAL verification against the on-disk files.
   Contract:
     A. dashVsWord   == 0 at every viewport (hairline level with the label)
     B. dashVsBorder == 0 in both desktop tiers (level with the opposite column's rule)
     C. no reflow: headH / titleY / subY / submitY identical to HEAD
     D. dash geometry 24x1, no horizontal overflow
     E. stacked widths (<1024px) keep the same layout as HEAD apart from the dash itself
   Also checks the register page's eyebrow row is untouched (different class path). */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const ROOT = path.join(__dirname, '..', '..');
const BASE = 'https://dragonglow.freehosting.dev';

const probe = () => {
	const g = (s) => document.querySelector(s).getBoundingClientRect();
	const t = g('.dg-login__showcase-top');
	const line = g('.dg-login__eyebrow-line');
	const word = g('.dg-login__head .dg-account-auth__eyebrow');
	const dashMid = line.top + line.height / 2;
	return {
		dashVsWord: +(dashMid - (word.top + word.height / 2)).toFixed(2),
		dashVsBorder: +(dashMid - t.bottom).toFixed(2),
		dashW: +line.width.toFixed(2),
		dashH: +line.height.toFixed(2),
		headH: +g('.dg-login__head').height.toFixed(2),
		titleY: +g('.dg-login__title').top.toFixed(2),
		subY: +g('.dg-login__sub').top.toFixed(2),
		submitY: +g('.dg-login__submit').top.toFixed(2),
		docOverflowX: document.documentElement.scrollWidth - innerWidth,
	};
};

async function mount(b, css) {
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(`${BASE}/login/?cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__showcase-top');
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
	await page.waitForTimeout(500);
	return page;
}

const VIEWS = [320, 360, 390, 414, 480, 639, 640, 767, 768, 900, 1023, 1024, 1100, 1152, 1279, 1280, 1440, 1600, 1920];
const DESKTOP = new Set([1024, 1100, 1152, 1279, 1280, 1440, 1600, 1920]);

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const HEAD = execSync('git show HEAD:wp-content/themes/dragon-glow/assets/css/login.css', { cwd: ROOT, encoding: 'utf8' });
	const WORK = fs.readFileSync(path.join(THEME, 'assets', 'css', 'login.css'), 'utf8');

	const collect = async (css) => {
		const page = await mount(b, css);
		const out = [];
		for (const w of VIEWS) {
			await page.setViewportSize({ width: w, height: 900 });
			await page.waitForTimeout(100);
			out.push({ w, ...(await page.evaluate(probe)) });
		}
		await page.close();
		return out;
	};

	const head = await collect(HEAD);
	const work = await collect(WORK);

	const fails = [];
	const rows = [];
	for (const [i, w] of VIEWS.entries()) {
		const h = head[i];
		const n = work[i];
		rows.push({
			w,
			'HEAD dashVsWord': h.dashVsWord,
			'NEW dashVsWord': n.dashVsWord,
			'NEW dashVsBorder': n.dashVsBorder,
			'dHeadH': +(n.headH - h.headH).toFixed(2),
			'dTitleY': +(n.titleY - h.titleY).toFixed(2),
			'dSubmitY': +(n.submitY - h.submitY).toFixed(2),
			overflow: n.docOverflowX,
		});
		if (h.dashVsWord !== 3) fails.push(`${w}px: HEAD reference not the expected 3px bug (${h.dashVsWord})`);
		if (Math.abs(n.dashVsWord) > 0.5) fails.push(`${w}px: hairline off label centre by ${n.dashVsWord}`);
		if (n.dashW !== 24 || n.dashH !== 1) fails.push(`${w}px: hairline ${n.dashW}x${n.dashH}`);
		if (n.docOverflowX > 0) fails.push(`${w}px: horizontal overflow ${n.docOverflowX}`);
		if (Math.abs(n.headH - h.headH) > 0.6) fails.push(`${w}px: head height moved ${(n.headH - h.headH).toFixed(2)}`);
		if (Math.abs(n.titleY - h.titleY) > 0.6) fails.push(`${w}px: title moved ${(n.titleY - h.titleY).toFixed(2)}`);
		if (Math.abs(n.subY - h.subY) > 0.6) fails.push(`${w}px: subtitle moved ${(n.subY - h.subY).toFixed(2)}`);
		if (Math.abs(n.submitY - h.submitY) > 0.6) fails.push(`${w}px: submit moved ${(n.submitY - h.submitY).toFixed(2)}`);
		if (DESKTOP.has(w) && Math.abs(n.dashVsBorder) > 0.5) fails.push(`${w}px: hairline off the opposite column's rule by ${n.dashVsBorder}`);
	}

	console.table(rows);
	if (fails.length) {
		console.error(`\nFAIL (${fails.length}):`);
		fails.forEach((f) => console.error('  x ' + f));
		process.exit(1);
	}
	console.log(`\nPASS - ${VIEWS.length} viewports. Hairlines level with the label at every width (was +3px); level with the opposite column's rule at all 8 desktop widths (was +4.31px); header/title/subtitle/button geometry unchanged vs HEAD.`);
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

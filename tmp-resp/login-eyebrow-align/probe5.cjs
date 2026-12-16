/* Compare fix variants for surgical-ness:
   C1 (current file): display flex + margin reset + translateY(4.6px)
   C2: keep inline-flex + margin reset + margin-bottom 10px (4 + the 6px the
       eyebrow margin used to contribute) so `.dg-login__head` keeps its HEAD
       height, then the smallest vertical offset that lands the dash on the
       opposite column's rule.
   Reports, per variant: dashVsWord, dashVsBorder, titleY vs HEAD, headH vs HEAD. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const ROOT = path.join(__dirname, '..', '..');
const URL = `https://dragonglow.freehosting.dev/login/?cb=${Date.now()}`;

const probe = () => {
	const g = (s) => document.querySelector(s).getBoundingClientRect();
	const t = g('.dg-login__showcase-top');
	const line = g('.dg-login__eyebrow-line');
	const word = g('.dg-login__head .dg-account-auth__eyebrow');
	const dashMid = line.top + line.height / 2;
	return {
		dashVsWord: +(dashMid - (word.top + word.height / 2)).toFixed(2),
		dashVsBorder: +(dashMid - t.bottom).toFixed(2),
		titleY: +g('.dg-login__title').top.toFixed(2),
		headH: +g('.dg-login__head').height.toFixed(2),
		rowH: +g('.dg-login__head .dg-login__eyebrow-row').height.toFixed(2),
	};
};

async function load(b, css) {
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__showcase-top');
	for (const f of ['style.css', 'assets/css/main.css']) {
		await page.addStyleTag({ content: fs.readFileSync(path.join(THEME, f), 'utf8') });
	}
	await page.addStyleTag({ content: css });
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(400);
	return page;
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const headCss = execSync('git show HEAD:wp-content/themes/dragon-glow/assets/css/login.css', { cwd: ROOT, encoding: 'utf8' });
	const localCss = fs.readFileSync(path.join(THEME, 'assets', 'css', 'login.css'), 'utf8');

	const variants = {
		HEAD: headCss,
		C1_current: localCss,
		C2_inlineflex_keepHeight: headCss + `
.dg-login__eyebrow-row .dg-account-auth__eyebrow { margin: 0; }
.dg-login__eyebrow-row { margin-bottom: 10px; }
@media (min-width: 1024px) {
  .dg-login__eyebrow-row { transform: translateY(1px); }
}`,
	};

	const results = {};
	for (const [name, css] of Object.entries(variants)) {
		const page = await load(b, css);
		results[name] = [];
		for (const w of [1024, 1440, 1920]) {
			await page.setViewportSize({ width: w, height: 900 });
			await page.waitForTimeout(90);
			results[name].push({ w, ...(await page.evaluate(probe)) });
		}
		console.log(`=== ${name} ===`);
		console.table(results[name]);
		await page.close();
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

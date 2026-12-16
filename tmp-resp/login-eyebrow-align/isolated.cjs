/* Isolated measurement.
   The live host serves the working tree, so every `addStyleTag` test was being
   contaminated by the already-live new rules. Here we REMOVE all live
   login.css sheets first, then inject exactly one candidate stylesheet.
   Candidates: HEAD (git) and WORKING TREE (disk). */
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
	const rowEl = document.querySelector('.dg-login__head .dg-login__eyebrow-row');
	const dashMid = line.top + line.height / 2;
	return {
		dashVsWord: +(dashMid - (word.top + word.height / 2)).toFixed(2),
		dashVsBorder: +(dashMid - t.bottom).toFixed(2),
		rowH: +rowEl.getBoundingClientRect().height.toFixed(2),
		rowDisplay: getComputedStyle(rowEl).display,
		headH: +g('.dg-login__head').height.toFixed(2),
		titleY: +g('.dg-login__title').top.toFixed(2),
		submitY: +g('.dg-login__submit').top.toFixed(2),
	};
};

async function isolatedPage(b, css) {
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__showcase-top');
	// Strip the live theme stylesheets that own these components.
	await page.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/login\.css|account\.css|main\.css|style\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of ['style.css', 'assets/css/main.css']) {
		await page.addStyleTag({ content: fs.readFileSync(path.join(THEME, f), 'utf8') });
	}
	await page.addStyleTag({ content: css });
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(500);
	return page;
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const headCss = execSync('git show HEAD:wp-content/themes/dragon-glow/assets/css/login.css', { cwd: ROOT, encoding: 'utf8' });
	const workCss = fs.readFileSync(path.join(THEME, 'assets', 'css', 'login.css'), 'utf8');

	for (const [name, css] of Object.entries({ HEAD: headCss, WORKING: workCss })) {
		const page = await isolatedPage(b, css);
		const rows = [];
		for (const w of [1024, 1280, 1440, 1920]) {
			await page.setViewportSize({ width: w, height: 900 });
			await page.waitForTimeout(100);
			rows.push({ w, ...(await page.evaluate(probe)) });
		}
		console.log(`=== ${name} ===`);
		console.table(rows);
		await page.close();
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

/* Hypothesis test.
   H1: the 6px `margin-bottom` on `.dg-account-auth__eyebrow` (from account.css)
       inflates the inline-flex row 19.19 -> 25.19px, so `align-items: center`
       pushes each 1px dash 3px BELOW the text centre.
   H2: after neutralising it there is a residual line-box (strut) offset that
       must be compensated per-tier.

   Measures the delta between the left `.dg-login__showcase-top` border-bottom
   and the right dash centre for: baseline, H1 only, H1 + strut-neutral row. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const URL = `https://dragonglow.freehosting.dev/login/?cb=${Date.now()}`;
const VIEWPORTS = [1024, 1152, 1279, 1280, 1440, 1600];

const H1 = `.dg-login__eyebrow-row .dg-account-auth__eyebrow { margin: 0; }`;
const H2 = `${H1}
.dg-login__eyebrow-row { display: flex; justify-content: center; }`;

const measure = () => {
	const t = document.querySelector('.dg-login__showcase-top').getBoundingClientRect();
	const row = document.querySelector('.dg-login__head .dg-login__eyebrow-row').getBoundingClientRect();
	const line = document.querySelector('.dg-login__eyebrow-line').getBoundingClientRect();
	const word = document.querySelector('.dg-login__head .dg-account-auth__eyebrow').getBoundingClientRect();
	const dashMid = line.top + line.height / 2;
	const wordMid = word.top + word.height / 2;
	return {
		border: +t.bottom.toFixed(2),
		dashMid: +dashMid.toFixed(2),
		wordMid: +wordMid.toFixed(2),
		dashVsBorder: +(dashMid - t.bottom).toFixed(2),
		dashVsWord: +(dashMid - wordMid).toFixed(2),
		rowH: +row.height.toFixed(2),
	};
};

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__showcase-top');
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/login.css']) {
		await page.addStyleTag({ content: fs.readFileSync(path.join(THEME, f), 'utf8') });
	}
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(600);

	const variants = { baseline: null, H1, H2 };
	for (const [name, css] of Object.entries(variants)) {
		if (css) await page.addStyleTag({ content: css });
		console.log(`\n=== ${name} ===`);
		const rows = [];
		for (const w of VIEWPORTS) {
			await page.setViewportSize({ width: w, height: 900 });
			await page.waitForTimeout(100);
			rows.push({ w, ...(await page.evaluate(measure)) });
		}
		console.table(rows);
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

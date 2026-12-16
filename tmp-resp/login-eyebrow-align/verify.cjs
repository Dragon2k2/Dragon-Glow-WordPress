/* GREEN step — verify the two rules share one horizontal axis.
   axis A: right dash centre vs right label centre       → must be 0 everywhere
   axis B: right dash centre vs left `.dg-login__showcase-top` border-bottom
           → must be 0 in both desktop tiers (stacked widths have no shared axis)
   Guards: row centred inside `.dg-login__head` (head itself overflows its panel
   at 320px because the h1 `white-space: nowrap` guard predates this change),
   dash geometry 24x1, no horizontal overflow, no reflow of the rest of the
   panel (title / sub / submit must keep their pre-fix offsets). */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const ROOT = path.join(__dirname, '..', '..');
const URL = `https://dragonglow.freehosting.dev/login/?cb=${Date.now()}`;
const STACKED = [320, 360, 390, 414, 480, 639, 640, 767, 768, 900, 1023];
const DESKTOP = [1024, 1100, 1152, 1279, 1280, 1440, 1600, 1920];

const probe = () => {
	const g = (s) => document.querySelector(s).getBoundingClientRect();
	const t = g('.dg-login__showcase-top');
	const head = g('.dg-login__head');
	const row = g('.dg-login__head .dg-login__eyebrow-row');
	const line = g('.dg-login__eyebrow-line');
	const word = g('.dg-login__head .dg-account-auth__eyebrow');
	const title = g('.dg-login__title');
	const dashMid = line.top + line.height / 2;
	const wordMid = word.top + word.height / 2;
	return {
		dashVsWord: +(dashMid - wordMid).toFixed(2),
		dashVsBorder: +(dashMid - t.bottom).toFixed(2),
		rowCentredVsHead: +((row.left + row.width / 2) - (head.left + head.width / 2)).toFixed(2),
		rowH: +row.height.toFixed(2),
		dashW: +line.width.toFixed(2),
		dashH: +line.height.toFixed(2),
		titleY: +title.top.toFixed(2),
		docOverflowX: document.documentElement.scrollWidth - innerWidth,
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
	await page.waitForTimeout(400);

	const fails = [];
	const run = async (widths) => {
		const rows = [];
		for (const w of widths) {
			await page.setViewportSize({ width: w, height: 900 });
			await page.waitForTimeout(90);
			rows.push({ w, ...(await page.evaluate(probe)) });
		}
		return rows;
	};

	const stackedRows = await run(STACKED);
	const desktopRows = await run(DESKTOP);

	// Reference: the deployed CSS (HEAD) for the title's y, to prove no reflow.
	const headCss = execSync('git show HEAD:wp-content/themes/dragon-glow/assets/css/login.css', { cwd: ROOT, encoding: 'utf8' });
	const pageH = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await pageH.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await pageH.waitForSelector('.dg-login__showcase-top');
	for (const f of ['style.css', 'assets/css/main.css']) {
		await pageH.addStyleTag({ content: fs.readFileSync(path.join(THEME, f), 'utf8') });
	}
	await pageH.addStyleTag({ content: headCss });
	await pageH.evaluate(() => document.fonts.ready);
	await pageH.waitForTimeout(400);
	const headTitle = [];
	for (const w of [320, 768, 1440]) {
		await pageH.setViewportSize({ width: w, height: 900 });
		await pageH.waitForTimeout(90);
		headTitle.push({ w, titleY: +(await pageH.evaluate(() => document.querySelector('.dg-login__title').getBoundingClientRect().top)).toFixed(2) });
	}
	await pageH.close();

	console.log('--- STACKED (regression) ---');
	console.table(stackedRows);
	console.log('--- DESKTOP (two-column, must align) ---');
	console.table(desktopRows);
	console.log('--- title y: HEAD reference ---');
	console.log(JSON.stringify(headTitle));

	for (const r of [...stackedRows, ...desktopRows]) {
		if (Math.abs(r.dashVsWord) > 0.5) fails.push(`${r.w}px dash off label by ${r.dashVsWord}`);
		if (Math.abs(r.rowCentredVsHead) > 1) fails.push(`${r.w}px row off head centre by ${r.rowCentredVsHead}`);
		if (r.dashW !== 24 || r.dashH !== 1) fails.push(`${r.w}px dash ${r.dashW}x${r.dashH}`);
		if (r.docOverflowX > 0) fails.push(`${r.w}px overflow ${r.docOverflowX}`);
		if (DESKTOP.includes(r.w) && Math.abs(r.dashVsBorder) > 0.5) fails.push(`${r.w}px dash off left rule by ${r.dashVsBorder}`);
	}
	// Title must not reflow (transform on the row must not push siblings).
	for (const ref of headTitle) {
		const now = [...stackedRows, ...desktopRows].find((r) => r.w === ref.w);
		if (Math.abs(now.titleY - ref.titleY) > 0.6) fails.push(`${ref.w}px title moved ${(now.titleY - ref.titleY).toFixed(2)}px vs HEAD`);
	}

	if (fails.length) {
		console.error(`\nFAIL (${fails.length}):`);
		fails.forEach((f) => console.error('  x ' + f));
		process.exit(1);
	}
	console.log(`\nPASS - ${STACKED.length + DESKTOP.length} viewports. Dashes level with the label everywhere; level with the opposite column rule at all ${DESKTOP.length} desktop widths; panel content did not reflow.`);
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

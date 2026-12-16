/* Clean comparison harness.
   The live host serves the working tree, so every earlier test was contaminated.
   Here we strip the four theme sheets that own this area and re-inject them in
   their real cascade order: style.css → main.css → account.css → login.css(candidate).
   Candidates:
     HEAD          : git HEAD login.css (known bad)
     V1            : reset the leaked 6px margin on the eyebrow (inside the row)
     V2            : V1 + move that 6px to the row's own margin-bottom
                     (keeps `.dg-login__head` height, so nothing below moves)
     V3            : V2 + desktop translateY so the dashes land on the opposite
                     column's rule
   Success = dashVsWord 0, dashVsBorder ~0 (desktop), headH/titleY identical to HEAD. */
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
		headH: +g('.dg-login__head').height.toFixed(2),
		titleY: +g('.dg-login__title').top.toFixed(2),
		subY: +g('.dg-login__sub').top.toFixed(2),
		submitY: +g('.dg-login__submit').top.toFixed(2),
	};
};

async function pageWith(b, candidateCss) {
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__showcase-top');
	await page.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|account|login))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/account.css']) {
		await page.addStyleTag({ content: fs.readFileSync(path.join(THEME, f), 'utf8') });
	}
	await page.addStyleTag({ content: candidateCss });
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(500);
	return page;
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const HEAD = execSync('git show HEAD:wp-content/themes/dragon-glow/assets/css/login.css', { cwd: ROOT, encoding: 'utf8' });

	const V1 = HEAD + `
.dg-login__eyebrow-row .dg-account-auth__eyebrow { margin: 0; }`;
	const V2 = HEAD + `
.dg-login__eyebrow-row .dg-account-auth__eyebrow { margin: 0; }
.dg-login__eyebrow-row { margin-bottom: 10px; }`;
	const V3 = V2 + `
@media (min-width: 1024px) { .dg-login__eyebrow-row { transform: translateY(-4.3px); } }`;

	for (const [name, css] of Object.entries({ HEAD, V1, V2, V3 })) {
		const page = await pageWith(b, css);
		const rows = [];
		for (const w of [1024, 1440, 1920]) {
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

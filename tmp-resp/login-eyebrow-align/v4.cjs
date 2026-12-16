/* V4 — surgical candidate.
   Layout must stay byte-identical to HEAD (headH / titleY / subY / submitY),
   only the 1px hairlines move:
     • -3px  = half of the 6px bottom margin the shared eyebrow leaks into this
               flex row, i.e. re-centres the dash on the label's optical centre.
     • -1.31px on the row in the desktop tiers = residual left after that, so
               the dash lands exactly on the opposite column's border-bottom.
   Transforms never participate in layout, so nothing else can shift. */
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
	const wordMid = word.top + word.height / 2;
	return {
		dashVsWord: +(dashMid - wordMid).toFixed(2),
		dashVsBorder: +(dashMid - t.bottom).toFixed(2),
		wordVsBorder: +(wordMid - t.bottom).toFixed(2),
		headH: +g('.dg-login__head').height.toFixed(2),
		titleY: +g('.dg-login__title').top.toFixed(2),
		submitY: +g('.dg-login__submit').top.toFixed(2),
		docOverflowX: document.documentElement.scrollWidth - innerWidth,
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

	const V4 = HEAD + `
.dg-login__eyebrow-line { transform: translateY(-3px); }
@media (min-width: 1024px) { .dg-login__eyebrow-row { transform: translateY(-1.31px); } }`;

	for (const [name, css] of Object.entries({ HEAD, V4 })) {
		const page = await pageWith(b, css);
		const rows = [];
		for (const w of [320, 390, 768, 1024, 1280, 1440, 1920]) {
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

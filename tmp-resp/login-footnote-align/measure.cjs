/* RED step — measure the two bottom rules on the desktop two-column login:
     left  : `.dg-login__ritual` border-top   (inside the showcase column)
     right : `.dg-login__footnote` border-top (last child of the panel column)
   Reports both y positions, the delta, and the boxes that decide them
   (showcase bottom, ritual height, panel bottom, footnote height). */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const URL = `https://dragonglow.freehosting.dev/login/?cb=${Date.now()}`;
const VIEWPORTS = [320, 390, 639, 768, 1023, 1024, 1100, 1152, 1279, 1280, 1440, 1600, 1920];

const probe = () => {
	const g = (s) => {
		const el = document.querySelector(s);
		return el ? el.getBoundingClientRect() : null;
	};
	const cs = (s) => {
		const el = document.querySelector(s);
		return el ? getComputedStyle(el) : null;
	};
	const ritual = g('.dg-login__ritual');
	const foot = g('.dg-login__footnote');
	const show = g('.dg-login__showcase');
	const panel = g('.dg-login__panel-col');
	const frame = g('.dg-login__frame');
	if (!ritual || !foot) return { missing: true };
	const r = cs('.dg-login__ritual');
	const f = cs('.dg-login__footnote');
	const show2 = cs('.dg-login__showcase');
	return {
		ritualBorderY: +ritual.top.toFixed(2),
		footBorderY: +foot.top.toFixed(2),
		delta: +(foot.top - ritual.top).toFixed(2),
		ritualH: +ritual.height.toFixed(2),
		footH: +foot.height.toFixed(2),
		showBottom: +show.bottom.toFixed(2),
		panelBottom: +panel.bottom.toFixed(2),
		frameBottom: +frame.bottom.toFixed(2),
		ritualPadTop: r.paddingTop,
		footMarginTop: f.marginTop,
		footPadTop: f.paddingTop,
		showPadBottom: show2.paddingBottom,
		showJustify: show2.justifyContent,
		showGap: show2.gap,
		panelJustify: getComputedStyle(document.querySelector('.dg-login__panel-col')).justifyContent,
	};
};

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__footnote');
	// The live host may already serve the working tree; strip theme sheets and
	// re-inject from disk so the numbers describe exactly these files.
	await page.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|account|login))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/account.css', 'assets/css/login.css']) {
		await page.addStyleTag({ content: fs.readFileSync(path.join(THEME, f), 'utf8') });
	}
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(700);

	const rows = [];
	for (const w of VIEWPORTS) {
		await page.setViewportSize({ width: w, height: 900 });
		await page.waitForTimeout(150);
		rows.push({ w, ...(await page.evaluate(probe)) });
	}
	console.table(rows);
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

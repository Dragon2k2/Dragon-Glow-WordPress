/* Compare LIVE css (no injection) vs working-tree css. Also dump the panel
   column's justify-content so we know whether content is vertically centred. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const URL = `https://dragonglow.freehosting.dev/login/?cb=${Date.now()}`;

const probe = () => {
	const q = (s) => document.querySelector(s);
	const r = (s) => (q(s) ? q(s).getBoundingClientRect() : null);
	const panel = q('.dg-login__panel-col');
	const row = q('.dg-login__head .dg-login__eyebrow-row');
	const line = q('.dg-login__eyebrow-line');
	const top = q('.dg-login__showcase-top');
	if (!panel || !row || !line || !top) return { missing: true };
	const c = getComputedStyle(panel);
	return {
		frameTop: +r('.dg-login__frame').top.toFixed(2),
		borderBottom: +r('.dg-login__showcase-top').bottom.toFixed(2),
		rowTop: +r('.dg-login__head .dg-login__eyebrow-row').top.toFixed(2),
		rowH: +r('.dg-login__head .dg-login__eyebrow-row').height.toFixed(2),
		dashY: +(r('.dg-login__eyebrow-line').top + r('.dg-login__eyebrow-line').height / 2).toFixed(2),
		panelJustify: c.justifyContent,
		panelPadTop: c.paddingTop,
		headMargin: getComputedStyle(q('.dg-login__head')).margin,
		eyebrowMargin: getComputedStyle(q('.dg-login__head .dg-account-auth__eyebrow')).margin,
	};
};

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await b.newPage({ viewport: { width: 1024, height: 760 } });
	await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__showcase-top');
	await page.waitForTimeout(500);
	console.log('LIVE (deployed CSS):', JSON.stringify(await page.evaluate(probe), null, 2));

	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/login.css']) {
		await page.addStyleTag({ content: fs.readFileSync(path.join(THEME, f), 'utf8') });
	}
	await page.waitForTimeout(300);
	console.log('WORKING TREE (local css injected):', JSON.stringify(await page.evaluate(probe), null, 2));
	console.log('theme version:', await page.evaluate(() => [...document.querySelectorAll('link[href*="style.css"]')].map((l) => l.href).join('\n')));
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

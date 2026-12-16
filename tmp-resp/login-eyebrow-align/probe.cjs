const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const URL = `https://dragonglow.freehosting.dev/login/?cb=${Date.now()}`;

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__showcase-top');
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/login.css']) {
		await page.addStyleTag({ content: fs.readFileSync(path.join(THEME, f), 'utf8') });
	}
	await page.waitForTimeout(400);
	const out = await page.evaluate(() => {
		const q = (s) => document.querySelector(s);
		const info = (sel) => {
			const el = q(sel);
			if (!el) return null;
			const r = el.getBoundingClientRect();
			const c = getComputedStyle(el);
			return {
				sel,
				top: +r.top.toFixed(2), bottom: +r.bottom.toFixed(2), h: +r.height.toFixed(2), w: +r.width.toFixed(2),
				pad: `${c.paddingTop}/${c.paddingBottom}`,
				borderBottom: c.borderBottomWidth,
				font: c.fontSize, lh: c.lineHeight, disp: c.display, align: c.alignItems,
				transform: c.transform, opacity: c.opacity,
			};
		};
		return [
			'.dg-login__frame', '.dg-login__showcase', '.dg-login__showcase-top',
			'.dg-login__showcase-top .dg-login__eyebrow', '.dg-login__member-badge',
			'.dg-login__panel-col', '.dg-login__head', '.dg-login__eyebrow-row',
			'.dg-login__eyebrow-line', '.dg-login__head .dg-account-auth__eyebrow',
		].map(info).filter(Boolean);
	});
	console.table(out);
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

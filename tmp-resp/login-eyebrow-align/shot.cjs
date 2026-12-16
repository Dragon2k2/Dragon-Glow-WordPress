const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const URL = `https://dragonglow.freehosting.dev/login/?cb=${Date.now()}`;

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	for (const [w, name] of [[1440, 'before-1440'], [1024, 'before-1024']]) {
		const page = await b.newPage({ viewport: { width: w, height: 900 } });
		await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await page.waitForSelector('.dg-login__showcase-top');
		for (const f of ['style.css', 'assets/css/main.css', 'assets/css/login.css']) {
			await page.addStyleTag({ content: fs.readFileSync(path.join(THEME, f), 'utf8') });
		}
		await page.waitForTimeout(700);
		const box = await page.evaluate(() => {
			const a = document.querySelector('.dg-login__showcase-top').getBoundingClientRect();
			const bh = document.querySelector('.dg-login__head').getBoundingClientRect();
			return { x: Math.max(0, a.left - 4), y: Math.max(0, a.top - 8), width: Math.min(innerWidth, bh.right - a.left + 8), height: bh.height + 40 };
		});
		await page.screenshot({ path: path.join(__dirname, `${name}.png`), clip: box });
		const m = await page.evaluate(() => {
			const t = document.querySelector('.dg-login__showcase-top').getBoundingClientRect();
			const l = document.querySelector('.dg-login__eyebrow-line').getBoundingClientRect();
			return { line: +(t.bottom).toFixed(2), dash: +(l.top + l.height / 2).toFixed(2) };
		});
		console.log(name, JSON.stringify(m), 'delta', (m.dash - m.line).toFixed(2));
		await page.close();
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

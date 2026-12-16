/* Hypothesis probe — where does the 25.19px row height (vs 19.19px text)
   come from, and what pulls the 1px dashes 3px below the text centre? */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const URL = `https://dragonglow.freehosting.dev/login/?cb=${Date.now()}`;

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__eyebrow-row');
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/login.css']) {
		await page.addStyleTag({ content: fs.readFileSync(path.join(THEME, f), 'utf8') });
	}
	await page.waitForTimeout(300);

	const dump = await page.evaluate(() => {
		const row = document.querySelector('.dg-login__head .dg-login__eyebrow-row');
		const c = getComputedStyle(row);
		const kids = [...row.childNodes].map((n) => {
			if (n.nodeType === 3) return { type: 'text', value: JSON.stringify(n.nodeValue.trim()) };
			const r = n.getBoundingClientRect();
			const k = getComputedStyle(n);
			return {
				type: n.className, top: +r.top.toFixed(2), bottom: +r.bottom.toFixed(2), h: +r.height.toFixed(2),
				margin: k.margin, pad: k.padding, valign: k.verticalAlign, lh: k.lineHeight, fs: k.fontSize,
			};
		});
		return {
			row: {
				h: +row.getBoundingClientRect().height.toFixed(2),
				top: +row.getBoundingClientRect().top.toFixed(2),
				display: c.display, alignItems: c.alignItems, lineHeight: c.lineHeight,
				fontSize: c.fontSize, verticalAlign: c.verticalAlign, padding: c.padding, margin: c.margin,
			},
			kids,
			headOfRow: row.parentElement.className,
			headLH: getComputedStyle(row.parentElement).lineHeight,
		};
	});
	console.log(JSON.stringify(dump, null, 2));
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

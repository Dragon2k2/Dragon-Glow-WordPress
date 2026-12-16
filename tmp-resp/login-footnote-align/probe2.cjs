/* Content-stack heights per column, so we know which column is the taller one
   (that column defines the row height; the other one has slack). */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const URL = `https://dragonglow.freehosting.dev/login/?cb=${Date.now()}`;

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__footnote');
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
	for (const w of [1024, 1100, 1152, 1279, 1280, 1440, 1920]) {
		await page.setViewportSize({ width: w, height: 900 });
		await page.waitForTimeout(150);
		rows.push(await page.evaluate(() => {
			const box = (s) => {
				const el = document.querySelector(s);
				const r = el.getBoundingClientRect();
				const c = getComputedStyle(el);
				return { r, c };
			};
			const sum = (sel, padT, padB) => {
				const host = document.querySelector(sel);
				const hc = getComputedStyle(host);
				let total = 0;
				let gap = 0;
				[...host.children].forEach((el) => {
					const r = el.getBoundingClientRect();
					if (r.height === 0 && r.width === 0) return;
					total += r.height;
				});
				const kids = [...host.children].filter((el) => {
					const r = el.getBoundingClientRect();
					return r.height > 0 || r.width > 0;
				});
				if (kids.length > 1) {
					// horizontal gap + wrap gaps are not vertical, so measure real spacing
					let vgap = 0;
					for (let i = 1; i < kids.length; i++) {
						const a = kids[i - 1].getBoundingClientRect();
						const b2 = kids[i].getBoundingClientRect();
						vgap += Math.max(0, b2.top - a.bottom);
					}
					total += vgap;
				}
				const g = parseFloat(hc.rowGap) || 0;
				const count = kids.length - 1;
				return total + Math.max(0, count) * g + parseFloat(hc.paddingTop) + parseFloat(hc.paddingBottom);
			};
			return {
				w: innerWidth,
				showCaseStack: +sum('.dg-login__showcase').toFixed(2),
				panelStack: +sum('.dg-login__panel-col').toFixed(2),
				colH: +document.querySelector('.dg-login__showcase').getBoundingClientRect().height.toFixed(2),
				ritualH: +document.querySelector('.dg-login__ritual').getBoundingClientRect().height.toFixed(2),
				footH: +document.querySelector('.dg-login__footnote').getBoundingClientRect().height.toFixed(2),
				footMargin: getComputedStyle(document.querySelector('.dg-login__footnote')).marginTop,
			};
		}));
	}
	console.table(rows);
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

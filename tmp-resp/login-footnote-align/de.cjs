const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';

async function load(b, url) {
	const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-login__footnote');
	await p.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|account|login))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/account.css', 'assets/css/login.css']) {
		await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
	}
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(600);
	return p;
}

const m = () => {
	const r = document.querySelector('.dg-login__ritual').getBoundingClientRect();
	const f = document.querySelector('.dg-login__footnote').getBoundingClientRect();
	return { ritualH: +r.height.toFixed(2), footH: +f.height.toFixed(2), delta: +(f.top - r.top).toFixed(2) };
};

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	for (const [n, u] of [['EN', `${BASE}/login/?cb=${Date.now()}`], ['DE', `${BASE}/login/?dg_lang=de&cb=${Date.now()}`]]) {
		const p = await load(b, u);
		const rows = [];
		for (const w of [1024, 1152, 1280, 1440]) {
			await p.setViewportSize({ width: w, height: 900 });
			await p.waitForTimeout(120);
			rows.push({ w, ...(await p.evaluate(m)) });
		}
		console.log(`=== ${n} ===`);
		console.table(rows);
		await p.close();
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

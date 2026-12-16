/* Visual parity check: the two rules now share a y, but do the TEXTS under each
   rule start at a comparable distance from it? The footnote band is forced to
   the taller band's height, so if its content is vertically centred it gains
   ~27px of dead space above the text and the two columns stop reading as peers. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';

const probe = () => {
	const g = (s) => document.querySelector(s).getBoundingClientRect();
	const ritual = g('.dg-login__ritual');
	const quote = g('.dg-login__quote');
	const foot = g('.dg-login__footnote');
	const item = g('.dg-login__footnote-item');
	return {
		ruleDelta: +(foot.top - ritual.top).toFixed(2),
		ritualTextGap: +(quote.top - ritual.top).toFixed(2),
		footTextGap: +(item.top - foot.top).toFixed(2),
		textGapDiff: +((item.top - foot.top) - (quote.top - ritual.top)).toFixed(2),
		ritualTextCentre: +((quote.top + quote.bottom) / 2).toFixed(2),
		footTextCentre: +((item.top + item.bottom) / 2).toFixed(2),
		centreDelta: +(((item.top + item.bottom) / 2) - ((quote.top + quote.bottom) / 2)).toFixed(2),
	};
};

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await p.goto(`${BASE}/login/?cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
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
	const rows = [];
	for (const w of [1024, 1280, 1440]) {
		await p.setViewportSize({ width: w, height: 900 });
		await p.waitForTimeout(120);
		rows.push({ w, ...(await p.evaluate(probe)) });
	}
	console.table(rows);
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

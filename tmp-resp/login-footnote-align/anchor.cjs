/* The rules align now, but the footnote text floats 59px under its rule
   (centred inside the 106px band) versus 17px on the left. Compare ways to
   anchor the band's content:
     T1 : current — align-items: center (text centred in the band)
     T2 : align-items: flex-start (text hugs the band's padding-top = 29px)
     T3 : flex-start + padding-top levelled to the ritual's 16px
   Goal: rules on one axis AND the two texts reading as peers. */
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
	const icon = g('.dg-login__footnote-item .material-symbols-outlined');
	return {
		ruleDelta: +(foot.top - ritual.top).toFixed(2),
		leftTextGap: +(quote.top - ritual.top).toFixed(2),
		rightTextGap: +(item.top - foot.top).toFixed(2),
		gapDiff: +((item.top - foot.top) - (quote.top - ritual.top)).toFixed(2),
		iconInsideBand: icon.bottom <= foot.bottom + 0.5,
		footH: +foot.height.toFixed(2),
	};
};

async function mount(b, extra) {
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
	if (extra) await p.addStyleTag({ content: extra });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(600);
	return p;
}

const T2 = `@media (min-width:1024px){ .dg-login__footnote { align-items: flex-start; } }`;
const T3 = `@media (min-width:1024px){ .dg-login__footnote { align-items: flex-start; padding-top: 16px; } }`;

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	for (const [name, css] of [['T1 current', ''], ['T2 flex-start', T2], ['T3 flex-start + pad 16', T3]]) {
		const p = await mount(b, css);
		const rows = [];
		for (const w of [1024, 1280, 1440]) {
			await p.setViewportSize({ width: w, height: 900 });
			await p.waitForTimeout(120);
			rows.push({ w, ...(await p.evaluate(probe)) });
		}
		console.log(`=== ${name} ===`);
		console.table(rows);
		await p.close();
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

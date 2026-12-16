/* FULL verification of the two column footers sharing one axis.
   Contract
     A. desktop (≥1024px): ritual border-top y === footnote border-top y  (≤0.5px)
     B. both bands tall enough for their content (no clipped / overflowing text)
     C. stacked widths (<1024px): unchanged vs HEAD (no min-height, no pinning)
     D. no horizontal overflow anywhere
     E. the earlier eyebrow-row alignment still holds
   Compares against HEAD via git show, on the on-disk sheet. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const ROOT = path.join(__dirname, '..', '..');
const BASE = 'https://dragonglow.freehosting.dev';

const STACKED = [320, 360, 390, 414, 480, 639, 640, 767, 768, 900, 1023];
const DESKTOP = [1024, 1100, 1152, 1279, 1280, 1440, 1600, 1920];

const probe = () => {
	const g = (s) => {
		const el = document.querySelector(s);
		return el ? el.getBoundingClientRect() : null;
	};
	const ritual = g('.dg-login__ritual');
	const foot = g('.dg-login__footnote');
	const quote = g('.dg-login__quote');
	const steps = g('.dg-login__steps');
	const line = g('.dg-login__eyebrow-line');
	const word = g('.dg-login__head .dg-account-auth__eyebrow');
	const t = g('.dg-login__showcase-top');
	const ritualEl = document.querySelector('.dg-login__ritual');
	const footEl = document.querySelector('.dg-login__footnote');
	return {
		ritualY: +ritual.top.toFixed(2),
		footY: +foot.top.toFixed(2),
		footDelta: +(foot.top - ritual.top).toFixed(2),
		ritualH: +ritual.height.toFixed(2),
		footH: +foot.height.toFixed(2),
		// content must fit inside the bands
		ritualContentFits: ritualEl.scrollHeight <= Math.ceil(ritualEl.clientHeight) + 1,
		footContentFits: footEl.scrollHeight <= Math.ceil(footEl.clientHeight) + 1,
		quoteInsideRitual: quote.top >= ritual.top - 0.5 && quote.bottom <= ritual.bottom + 0.5,
		stepsInsideRitual: steps.top >= ritual.top - 0.5 && steps.bottom <= ritual.bottom + 0.5,
		eyebrowDashVsWord: +((line.top + line.height / 2) - (word.top + word.height / 2)).toFixed(2),
		eyebrowDashVsBorder: +((line.top + line.height / 2) - t.bottom).toFixed(2),
		overflowX: document.documentElement.scrollWidth - innerWidth,
	};
};

async function mount(b, css) {
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(`${BASE}/login/?cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__footnote');
	await page.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|account|login))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/account.css']) {
		await page.addStyleTag({ content: fs.readFileSync(path.join(THEME, f), 'utf8') });
	}
	await page.addStyleTag({ content: css });
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(600);
	return page;
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const HEAD = execSync('git show HEAD:wp-content/themes/dragon-glow/assets/css/login.css', { cwd: ROOT, encoding: 'utf8' });
	const WORK = fs.readFileSync(path.join(THEME, 'assets', 'css', 'login.css'), 'utf8');

	const run = async (css) => {
		const page = await mount(b, css);
		const out = {};
		for (const w of [...STACKED, ...DESKTOP]) {
			await page.setViewportSize({ width: w, height: 900 });
			await page.waitForTimeout(120);
			out[w] = await page.evaluate(probe);
		}
		await page.close();
		return out;
	};

	const head = await run(HEAD);
	const work = await run(WORK);
	const fails = [];
	const rows = [];

	for (const w of [...STACKED, ...DESKTOP]) {
		const h = head[w];
		const n = work[w];
		const isDesktop = DESKTOP.includes(w);
		rows.push({
			w,
			'HEAD Δ': h.footDelta,
			'NEW Δ': n.footDelta,
			ritualH: n.ritualH,
			footH: n.footH,
			fits: `${n.ritualContentFits ? 'ok' : 'CLIP'}/${n.footContentFits ? 'ok' : 'CLIP'}`,
			content: `${n.quoteInsideRitual && n.stepsInsideRitual ? 'ok' : 'OVERFLOW'}`,
			ovf: n.overflowX,
		});
		if (isDesktop) {
			if (Math.abs(n.footDelta) > 0.5) fails.push(`${w}px: footers still off by ${n.footDelta}`);
			if (!n.ritualContentFits || !n.footContentFits) fails.push(`${w}px: band content clipped`);
			if (!n.quoteInsideRitual || !n.stepsInsideRitual) fails.push(`${w}px: ritual content escapes its band`);
			if (Math.abs(n.eyebrowDashVsBorder) > 0.5) fails.push(`${w}px: eyebrow row regressed (${n.eyebrowDashVsBorder})`);
		}
		if (!isDesktop) {
			if (Math.abs(n.footDelta - h.footDelta) > 0.5) fails.push(`${w}px: stacked layout changed (${h.footDelta} -> ${n.footDelta})`);
			if (Math.abs(n.ritualH - h.ritualH) > 0.5) fails.push(`${w}px: ritual height changed ${(n.ritualH - h.ritualH).toFixed(2)}`);
		}
		if (n.overflowX > 0) fails.push(`${w}px: horizontal overflow ${n.overflowX}`);
	}

	console.table(rows);
	if (fails.length) {
		console.error(`\nFAIL (${fails.length})`);
		fails.forEach((f) => console.error('  x ' + f));
		process.exit(1);
	}
	console.log(`\nPASS - ${STACKED.length + DESKTOP.length} viewports. Footers level at all ${DESKTOP.length} desktop widths (was +6.19 / +32.28 / +33.78px); stacked layout untouched; no clipping or overflow.`);
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

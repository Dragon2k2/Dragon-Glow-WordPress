/* Real navigation (no interception) + how many switchers exist in the DOM,
   to confirm nothing regressed and any second switcher is in sync. */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';

const probe = () => {
	const ACTIVE = 'rgb(243, 234, 213)';
	const roots = [...document.querySelectorAll('[data-dg-language]')];
	return {
		count: roots.length,
		switchers: roots.map((r) => ({
			inDrawer: !!r.closest('.dg-mobile-menu__language'),
			rows: [...r.querySelectorAll('.dg-language__option')].map((o) => `${o.getAttribute('hreflang')}${o.getAttribute('aria-current') === 'true' ? '*' : ''}${getComputedStyle(o).backgroundColor === ACTIVE ? '[P]' : ''}`),
		})),
	};
};

async function prep(b, dev) {
	const ctx = await b.newContext(dev ? { ...devices[dev] } : { viewport: { width: 1440, height: 900 } });
	const p = await ctx.newPage();
	await p.goto(BASE + '/?dg_lang=de', { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-language', { state: 'attached' });
	await p.evaluate((src) => {
		// run the on-disk script (live page still serves the cached one)
		document.querySelectorAll('script[src*="language-switcher"]').forEach((s) => s.remove());
		const s = document.createElement('script');
		s.textContent = src;
		document.body.append(s);
		document.dispatchEvent(new Event('DOMContentLoaded'));
	}, fs.readFileSync(path.join(T, 'assets/js/language-switcher.js'), 'utf8'));
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(250);
	return p;
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	let fail = 0;
	const ok = (c, m, x) => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}  (${x})`); };

	for (const [label, dev] of [['Pixel 5', 'Pixel 5'], ['iPad Mini', 'iPad Mini'], ['desktop', null]]) {
		const p = await prep(b, dev);
		const start = await p.evaluate(probe);
		console.log(`\n=== ${label} === switchers=${start.count}`, JSON.stringify(start.switchers));

		// open the disclosure that is actually visible, then really click English
		const pt = await p.evaluate(() => {
			const o = [...document.querySelectorAll('.dg-language__option[hreflang="en"]')][0];
			const d = o.closest('[data-dg-language]');
			if (d && d.tagName === 'DETAILS') d.open = true;
			const r = o.getBoundingClientRect();
			return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width };
		});
		await p.waitForTimeout(300);
		await Promise.all([
			p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {}),
			dev ? p.touchscreen.tap(pt.x, pt.y) : p.mouse.click(pt.x, pt.y),
		]);
		await p.waitForTimeout(700);
		const url = p.url();
		const after = await p.evaluate(probe);
		console.log(` navigated → ${url}`);
		console.log(' after', JSON.stringify(after.switchers));
		ok(url.includes('dg_lang=en'), `[${label}] navigates to English`, url);
		ok(after.switchers.every((s) => s.rows.filter((r) => r.includes('*')).length === 1), `[${label}] one current per switcher`, JSON.stringify(after.switchers));
		ok(after.switchers.every((s) => s.rows.filter((r) => r.includes('[P]')).length <= 1), `[${label}] at most one painted per switcher`, JSON.stringify(after.switchers));
		await p.context().close();
	}

	console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
	await b.close();
	process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

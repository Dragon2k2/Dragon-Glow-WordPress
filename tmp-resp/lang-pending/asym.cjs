/* Why does EN→DE show the tick but DE→EN not?
   Look at what each language's page actually ships (markup + asset versions),
   then try the "reload pending" interaction on both. */
const { chromium, devices } = require('playwright');
const BASE = 'https://dragonglow.freehosting.dev';

const snapshot = () => {
	const root = document.querySelector('[data-dg-language]');
	const opts = [...root.querySelectorAll('.dg-language__option')].map((o) => {
		const check = o.querySelector('.dg-language__check');
		return {
			lang: o.getAttribute('hreflang'),
			cur: o.getAttribute('aria-current'),
			hasSpan: !!check,
			checkDisplay: check ? getComputedStyle(check).display : 'NO-SPAN',
		};
	});
	const css = [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href')).filter((h) => /header-nav/.test(h));
	return { opts, css };
};

async function run(b, lang, tapLang, dev) {
	const ctx = await b.newContext(dev ? { ...devices[dev] } : { viewport: { width: 1440, height: 900 } });
	const p = await ctx.newPage();
	await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-language', { state: 'attached' });

	// what the server sent (before any JS mutation)
	const shipped = await p.evaluate(() => ({
		ticks: [...document.querySelectorAll('.dg-language__option')].map((o) => `${o.getAttribute('hreflang')}:${o.querySelector('.dg-language__check') ? 'tick' : 'NO-TICK'}`),
		css: [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href')).filter((h) => /header-nav/.test(h)),
		hasJs: !!document.querySelector('script[src*="language-switcher"]'),
	})).catch(() => ({ error: 'evaluate failed' }));
	console.log(`\n--- page dg_lang=${lang} ---`);
	console.log(' shipped:', JSON.stringify(shipped));

	// keep the old document on screen (reload in flight)
	await p.evaluate(() => document.addEventListener('click', (e) => { if (e.target.closest('.dg-language__option')) e.preventDefault(); }, true));
	if (dev) { await p.evaluate(() => document.querySelector('#dg-mobile-menu-toggle')?.click()); await p.waitForTimeout(350); }
	await p.evaluate(() => document.querySelectorAll('[data-dg-language]').forEach((d) => { d.open = true; }));
	await p.waitForTimeout(250);

	const before = await p.evaluate(snapshot);
	const pt = await p.evaluate((t) => {
		const o = [...document.querySelectorAll(`.dg-language__option[hreflang="${t}"]`)].find((x) => x.getBoundingClientRect().width > 0);
		const r = o.getBoundingClientRect();
		return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
	}, tapLang);
	if (dev) await p.touchscreen.tap(pt.x, pt.y);
	else await p.mouse.click(pt.x, pt.y);
	await p.waitForTimeout(500);
	const after = await p.evaluate(snapshot);

	const f = (s) => s.opts.map((o) => `${o.lang}${o.cur === 'true' ? '*' : ''}:${o.checkDisplay}`).join('  ');
	console.log(` before: ${f(before)}`);
	console.log(` after : ${f(after)}   ← tapped ${tapLang}`);
	await p.context().close();
	return { before, after };
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	console.log('########## DESKTOP ##########');
	await run(b, 'en', 'de', null);
	await run(b, 'de', 'en', null);
	console.log('\n########## MOBILE ##########');
	await run(b, 'en', 'de', 'Pixel 5');
	await run(b, 'de', 'en', 'Pixel 5');
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

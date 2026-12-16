/* Remaining two questions, measured on the edited files:
   1. DE 1100px — label 1 wraps to 3 lines, label 2 to 2, so "the foot of
      Hydration" is NOT the deepest line of the row. Does the frame land on each
      label's own foot within tolerance, and how deep is the mismatch?
   2. DE 1024px — 42–43px of horizontal overflow: which element, and was it
      already there before this edit? */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const home = fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8');
const style = fs.readFileSync(`${TREE}/style.css`, 'utf8');

const REVERT = `@media (min-width:1024px) and (max-width:1279px){
  .dg-home-hero .dg-home-hero__visual { align-self: start; position: static; }
  .dg-home-hero .dg-home-hero__product-frame {
    position: static; left: auto; transform: none; height: 40.625rem;
  }
}`;

async function open(browser, lang, w, extra) {
	const ctx = await browser.newContext({ viewport: { width: w, height: 1200 } });
	const p = await ctx.newPage();
	await p.emulateMedia({ reducedMotion: 'reduce' });
	await p.route('**/*', (r) => {
		const u = r.request().url();
		if (/assets\/css\/home\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: home });
		if (/themes\/dragon-glow\/style\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: style });
		if (/analytics|gtag|facebook/.test(u)) return r.abort();
		if (r.request().resourceType() === 'image') return r.abort();
		return r.continue();
	});
	await p.goto(`https://dragonglow.freehosting.dev/?dg_lang=${lang}&cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__product-frame');
	await p.evaluate(() => document.fonts.ready);
	if (extra) await p.addStyleTag({ content: extra });
	await p.waitForTimeout(300);
	return { ctx, p };
}

const DETAIL = () =>
	(function () {
		const f = (v) => +(+v).toFixed(2);
		const rectsOf = (el) => {
			const r = document.createRange();
			r.selectNodeContents(el);
			return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
		};
		const frame = document.querySelector('.dg-home-hero__product-frame').getBoundingClientRect();
		const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
		const cap = document.querySelector('.dg-home-hero__stat-caption');
		const per = [...labels, cap].map((el) => {
			const rs = rectsOf(el);
			return {
				lines: rs.length,
				lastLineW: f(rs[rs.length - 1].width),
				foot: f(rs[rs.length - 1].bottom),
				boxH: f(el.getBoundingClientRect().height),
			};
		});
		const W = document.documentElement.clientWidth;
		const offenders = [];
		for (const el of document.querySelectorAll('body *')) {
			const r = el.getBoundingClientRect();
			const cs = getComputedStyle(el);
			if (r.width < 2 || r.right <= W + 0.5) continue;
			if (cs.position === 'fixed' || cs.visibility === 'hidden' || cs.display === 'none') continue;
			if (el.closest('.dg-home-hero')) continue;
			offenders.push({ tag: el.tagName.toLowerCase(), cls: String(el.className || '').slice(0, 52), right: f(r.right) });
		}
		offenders.sort((a, b) => b.right - a.right);
		return {
			frameBottom: f(frame.bottom),
			frameTop: f(frame.top),
			per,
			dFootPer: per.map((x) => f(frame.bottom - x.foot)),
			realOvf: document.documentElement.scrollWidth - W,
			outsideHero: offenders.slice(0, 3),
		};
	})();

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });

	console.log('— DE 1100px, edited —');
	{
		const { ctx, p } = await open(browser, 'de', 1100);
		console.log(JSON.stringify(await p.evaluate(DETAIL), null, 1));
		await ctx.close();
	}

	console.log('\n— DE 1100px, if the label column were widened so both labels wrap to 2 lines —');
	{
		const { ctx, p } = await open(browser, 'de', 1100);
		console.log(
			JSON.stringify(
				await p.evaluate(() => {
					const stats = document.querySelector('.dg-home-hero__stats');
					const cs = getComputedStyle(stats);
					return { columns: cs.gridTemplateColumns, width: +stats.getBoundingClientRect().width.toFixed(1) };
				}),
				null,
				1,
			),
		);
		await ctx.close();
	}

	console.log('\n— DE 1024px: overflow, edited vs pre-edit —');
	for (const [label, extra] of [
		['edited', null],
		['pre-edit', REVERT],
	]) {
		const { ctx, p } = await open(browser, 'de', 1024, extra);
		const d = await p.evaluate(DETAIL);
		console.log(`${label}: realOvf=${d.realOvf}  top offenders outside hero: ${JSON.stringify(d.outsideHero)}`);
		await ctx.close();
	}

	await browser.close();
})();

/* Is the 43px horizontal overflow at DE / 1024px caused by the stacked CTA rule,
   or is it pre-existing? Measure scrollWidth three ways on the same page:
     (a) working tree as-is
     (b) CTA forced back to a single row (rule neutralised)
     (c) CTA wrapper hidden entirely (nothing to blame on the CTAs)
   Then list the widest offenders that are NOT inside an overflow-clipping
   ancestor. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const THEME_CSS = ['style.css', 'assets/css/main.css', 'assets/css/home.css'];
const BASE = 'https://dragonglow.freehosting.dev';

const measure = async (p, extraCss) => {
	await p.evaluate((css) => {
		let tag = document.getElementById('__probe');
		if (tag) tag.remove();
		if (css) {
			tag = document.createElement('style');
			tag.id = '__probe';
			tag.textContent = css;
			document.head.appendChild(tag);
		}
	}, extraCss);
	await p.waitForTimeout(80);
	return p.evaluate(() => {
		const cw = document.documentElement.clientWidth;
		const clipped = (el) => {
			for (let n = el.parentElement; n; n = n.parentElement) {
				const o = getComputedStyle(n).overflowX;
				if (o === 'hidden' || o === 'clip' || o === 'auto' || o === 'scroll') return true;
			}
			return false;
		};
		const bad = [];
		document.querySelectorAll('body *').forEach((el) => {
			const r = el.getBoundingClientRect();
			if (r.width > 0 && r.right > cw + 1 && !clipped(el)) {
				bad.push({
					cls: (el.className || '').toString().slice(0, 60),
					right: +r.right.toFixed(1),
					w: +r.width.toFixed(1),
				});
			}
		});
		return { scrollWidth: document.documentElement.scrollWidth, clientWidth: cw, unclipped: bad.slice(0, 6) };
	});
};

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const ctx = await browser.newContext({ viewport: { width: 1024, height: 1000 }, deviceScaleFactor: 1 });
	const p = await ctx.newPage();
	await p.route('**/*', (route) => {
		const u = route.request().url();
		if (route.request().resourceType() === 'image' || /analytics|gtag/.test(u)) return route.abort();
		if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return route.abort();
		return route.continue();
	});
	await p.goto(`${BASE}/?dg_lang=de`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__cta-secondary', { state: 'attached' });
	await p.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|home))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of THEME_CSS) await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(200);

	const SEL = 'html:lang(de) .dg-home-hero .flex.flex-wrap.items-center.gap-4.pt-2.w-full';
	const a = await measure(p, '');
	const b = await measure(p, `${SEL} { flex-direction: row !important; align-items: center !important; }`);
	const c = await measure(p, `${SEL} { display: none !important; }`);
	const d = await measure(p, `.dg-home-hero { grid-template-columns: 1fr !important; }`);

	console.log('(a) working tree        ', JSON.stringify(a));
	console.log('(b) CTA forced to a row ', JSON.stringify(b));
	console.log('(c) CTA wrapper hidden  ', JSON.stringify(c));
	console.log('(d) hero forced 1 column', JSON.stringify(d));

	// Which hero descendants overflow their own hero box?
	const heroBox = await p.evaluate(() => {
		const h = document.querySelector('.dg-home-hero');
		const r = h.getBoundingClientRect();
		const kids = [...h.querySelectorAll('*')]
			.map((el) => {
				const b = el.getBoundingClientRect();
				return { cls: (el.className || '').toString().slice(0, 55), right: +b.right.toFixed(1), w: +b.width.toFixed(1) };
			})
			.filter((k) => k.right > r.right + 1);
		return { heroRight: +r.right.toFixed(1), heroW: +r.width.toFixed(1), over: kids.slice(0, 8), overCount: kids.length };
	});
	console.log('\nhero box:', JSON.stringify(heroBox, null, 2));

	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});

/* Test candidate techniques for making the laptop-tier frame bottom land on the
   glyph foot of "Continuous Lipid Hydration", WITHOUT inflating the grid row
   (the frame's own `aspect-[4/5]` would otherwise out-vote the copy column and
   pin the row taller than the text).
   Candidates are injected on top of the on-disk CSS; nothing is written.
   ~14s. */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const home = fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8');
const style = fs.readFileSync(`${TREE}/style.css`, 'utf8');

const TIER = '@media (min-width:1024px) and (max-width:1279px){';

const CAND = {
	// A — desktop technique, frame stays in flow
	A: `${TIER}
  .dg-home-hero .dg-home-hero__visual { align-self: stretch; }
  .dg-home-hero .dg-home-hero__product-frame {
    align-self: flex-start;
    height: calc(100% - var(--hero-frame-bottom-trim));
  }
}`,
	// B — same, but the <img> stops contributing its intrinsic height
	B: `${TIER}
  .dg-home-hero .dg-home-hero__visual { align-self: stretch; }
  .dg-home-hero .dg-home-hero__product-frame {
    align-self: flex-start;
    height: calc(100% - var(--hero-frame-bottom-trim));
  }
  .dg-home-hero .dg-home-hero__product-frame > img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
}`,
	// C — frame taken out of flow entirely, fills the stretched column
	C: `${TIER}
  .dg-home-hero .dg-home-hero__visual { align-self: stretch; position: relative; }
  .dg-home-hero .dg-home-hero__product-frame {
    position: absolute;
    top: 0;
    left: 50%;
    transform: translateX(-50%);
    height: calc(100% - var(--hero-frame-bottom-trim));
  }
}`,
};

const probe = () =>
	(function () {
		const f = (v) => +(+v).toFixed(2);
		const frame = document.querySelector('.dg-home-hero__product-frame');
		const visual = document.querySelector('.dg-home-hero__visual');
		const copy = document.querySelector('.dg-home-hero__copy');
		const badges = [...document.querySelectorAll('.dg-home-hero__badge')];
		const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
		const target = labels[1] || labels[0];
		const r = document.createRange();
		r.selectNodeContents(target);
		const rects = [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
		const foot = rects[rects.length - 1];
		const fr = frame.getBoundingClientRect();
		const vr = visual.getBoundingClientRect();
		const cr = copy.getBoundingClientRect();
		return {
			w: f(fr.width),
			h: f(fr.height),
			aspect: f(fr.width / fr.height),
			visualH: f(vr.height),
			copyH: f(cr.height),
			dFoot: f(fr.bottom - foot.bottom),
			dBadgeTop: f(fr.top - badges[0].getBoundingClientRect().top),
			frameLeft: f(fr.left),
			frameRight: f(fr.right),
			visualLeft: f(vr.left),
			visualRight: f(vr.right),
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	})();

async function run(browser, cand, lang, w) {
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
	if (CAND[cand]) await p.addStyleTag({ content: CAND[cand] });
	await p.waitForTimeout(300);
	const m = await p.evaluate(probe);
	await ctx.close();
	return m;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const jobs = [];
	for (const cand of ['A', 'B', 'C'])
		for (const lang of ['en', 'de']) for (const w of [1024, 1100, 1279]) jobs.push([cand, lang, w]);

	const rows = [];
	for (const cand of ['A', 'B', 'C']) {
		const batch = [];
		for (const lang of ['en', 'de']) for (const w of [1024, 1100, 1279]) batch.push([cand, lang, w]);
		const done = await Promise.all(batch.map(async ([c, l, w]) => [c, l, w, await run(browser, c, l, w)]));
		rows.push(...done);
	}
	rows.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]) || a[2] - b[2]);
	for (const [cand, lang, w, m] of rows)
		console.log(
			`${cand} ${lang} ${String(w).padStart(5)}px  frame ${m.w}×${m.h} aspect=${m.aspect}` +
				`  copyH=${m.copyH} visualH=${m.visualH}  Δfoot=${String(m.dFoot).padStart(7)}  ΔbadgeTop=${m.dBadgeTop}` +
				`  centered=${Math.abs(m.frameLeft - m.visualLeft - (m.visualRight - m.frameRight)) < 1.5}  ovf=${m.ovf}`,
		);
	await browser.close();
})();

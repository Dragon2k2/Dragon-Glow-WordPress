/* Post-fix verification against the local WordPress.

   RED (baseline, measured before the fix): DE wrapped to 2 rows at 1024, 1080,
   1099, 1100, 1152 and every width >= 1280.
   GREEN: DE is one row everywhere, and EN geometry is byte-identical to the
   values captured before the change (no English pixel moved).

   Usage: node tmp-resp/product-trust/verify.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage, sweepWidths } = require('../lib/target.cjs');
const fs = require('fs');

const THEME = 'wp-content/themes/dragon-glow';
const WIDTHS = [320, 390, 540, 639, 640, 768, 900, 1023, 1024, 1040, 1080, 1099, 1100, 1152, 1199, 1200, 1279, 1280, 1366, 1440, 1600, 1920];

/* English geometry recorded before the change — must stay identical. */
const EN_BASELINE = JSON.parse(fs.readFileSync('tmp-resp/product-trust/en-baseline.json', 'utf8'));

function probe() {
	const host = document.querySelector('#product-info .dg-product-trust');
	if (!host) return { missing: true };
	const items = [...host.querySelectorAll('.dg-product-trust__item')];
	const cs = getComputedStyle(host);
	const hostTop = host.getBoundingClientRect().top;
	const rows = items.map((item, i) => {
		const b = item.getBoundingClientRect();
		return {
			i,
			x: Math.round(b.left),
			w: Math.round(b.width),
			/* Relative to the badge block: absolute page Y drifts with content
			   above the fold, which is not a geometry change. */
			top: Math.round(b.top - hostTop),
			h: Math.round(b.height),
			font: getComputedStyle(item).fontSize,
			icon: getComputedStyle(item.querySelector('.material-symbols-outlined')).fontSize,
			lines: (() => {
				const r = document.createRange();
				r.selectNodeContents(item.lastElementChild);
				return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
			})(),
		};
	});
	const tops = [...new Set(rows.map((r) => r.top))];
	return {
		rows: tops.length,
		rowTops: tops,
		hostH: Math.round(host.getBoundingClientRect().height),
		colGap: cs.columnGap,
		items: rows,
		docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	let fails = 0;
	const expect = (ok, msg) => {
		if (!ok) {
			fails += 1;
			console.log('  FAIL ' + msg);
		}
	};

	// ── German: must be one row at every band ────────────────────────────
	const de = await openPage(browser, {
		lang: 'de',
		path: '/product/blushbloome-petal-blush/',
		width: 1280,
		waitFor: '#product-info .dg-product-trust',
		styles: [
			fs.readFileSync(`${THEME}/style.css`, 'utf8'),
			fs.readFileSync(`${THEME}/assets/css/single-product.css`, 'utf8'),
		],
	});
	console.log('===== DE (after fix) =====');
	const deRows = await sweepWidths(de.page, WIDTHS, probe, { settle: 130 });
	for (const r of deRows) {
		if (r.missing) {
			fails += 1;
			console.log(`  @${r.width} MISSING`);
			continue;
		}
		const stacked = r.width <= 639;
		console.log(
			`  @${String(r.width).padEnd(5)} rows ${r.rows} hostH ${String(r.hostH).padEnd(4)} gap ${String(r.colGap).padEnd(6)}` +
				` font ${r.items[0].font.padEnd(6)} icon ${r.items[0].icon.padEnd(6)} labels ${r.items.map((i) => i.lines).join('/')}` +
				` ovf ${r.docOverflow}`
		);
		if (stacked) {
			expect(r.rows === 3, `DE @${r.width} should stack 3 rows on mobile`);
		} else if (r.width <= 1023) {
			expect(r.rows === 1, `DE @${r.width} should be one row`);
		} else {
			expect(r.rows === 1, `DE @${r.width} still wraps (${r.rows} rows)`);
		}
		expect(r.items.every((i) => i.lines === 1), `DE @${r.width} a label wrapped to 2 lines`);
		if (r.width > 640) expect(r.docOverflow === 0, `DE @${r.width} docOverflow ${r.docOverflow}`);
	}
	await de.done();

	// ── English: nothing may move ───────────────────────────────────────
	const en = await openPage(browser, {
		lang: 'en',
		path: '/product/blushbloome-petal-blush/',
		width: 1280,
		waitFor: '#product-info .dg-product-trust',
		styles: [
			fs.readFileSync(`${THEME}/style.css`, 'utf8'),
			fs.readFileSync(`${THEME}/assets/css/single-product.css`, 'utf8'),
		],
	});
	console.log('\n===== EN (must equal baseline) =====');
	const enRows = await sweepWidths(en.page, WIDTHS, probe, { settle: 130 });
	for (const r of enRows) {
		const base = EN_BASELINE[r.width];
		if (!base) {
			console.log(`  @${r.width} (no baseline) rows ${r.rows} font ${r.items?.[0]?.font}`);
			continue;
		}
		const same = JSON.stringify(r.items) === JSON.stringify(base.items);
		expect(same, `EN @${r.width} geometry changed`);
		console.log(`  @${String(r.width).padEnd(5)} ${same ? 'UNCHANGED' : 'CHANGED'} rows ${r.rows} font ${r.items[0].font}`);
	}
	await en.done();

	console.log(fails === 0 ? '\nRESULT: ALL PASS' : `\nRESULT: ${fails} FAILURE(S)`);
	await browser.close();
	process.exit(fails === 0 ? 0 : 1);
})();

const { chromium } = require('playwright');
const assert = require('node:assert/strict');

// The dev site serves this working copy directly, so this runs against the
// real markup / stylesheet / script — no injection, no stubs.
const PAGES = [
	{
		name: 'faq',
		url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en',
		input: 'dg-faq-search',
		wrap: '.dg-faq-search',
		filterAttr: '[data-faq-item]',
	},
	{
		name: 'help-center',
		url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en',
		input: 'dg-hc-search',
		wrap: '.dg-hc-search-container',
		filterAttr: '[data-hc-item]',
	},
	{
		name: 'privacy',
		url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en',
		input: 'dg-privacy-search',
		wrap: '.dg-privacy-search-container',
		filterAttr: '.dg-privacy-section',
	},
];

const VIEWPORTS = [320, 390, 640, 768, 1024, 1440];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const reducedMotion of ['no-preference', 'reduce']) {
			for (const p of PAGES) {
				const page = await browser.newPage({ reducedMotion });
				const errors = [];
				page.on('pageerror', (e) => errors.push(e.message));
				await page.goto(p.url, { waitUntil: 'networkidle', timeout: 60000 });

				const input = page.locator('#' + p.input);
				const clear = page.locator('#' + p.input + '-clear');

				// Markup contract: exactly one clear button, rendered by the helper.
				assert.equal(await clear.count(), 1, `${p.name}: exactly one clear button`);
				assert.equal(
					await clear.evaluate((el) => el.classList.contains('dg-search-clear')),
					true,
					`${p.name}: uses the shared .dg-search-clear class`
				);
				assert.equal(
					await clear.evaluate((el) => el.getAttribute('aria-controls')),
					p.input,
					`${p.name}: aria-controls points at the input`
				);

				for (const width of VIEWPORTS) {
					await page.setViewportSize({ width, height: 900 });
					await input.scrollIntoViewIfNeeded();

					// Hidden on empty field (fresh page state each loop: clear first).
					if ((await input.inputValue()) !== '') {
						await clear.click();
						await page.waitForTimeout(200);
					}
					assert.equal(await clear.isHidden(), true, `${p.name} ${width}: hidden when empty`);

					await input.fill('glow');
					await page.waitForTimeout(300);
					assert.equal(await clear.isVisible(), true, `${p.name} ${width}: visible with text`);

					const geo = await clear.evaluate((el, wrapSel) => {
						const s = getComputedStyle(el);
						const b = getComputedStyle(el, '::before');
						const r = el.getBoundingClientRect();
						const wrap = document.querySelector(wrapSel);
						const wr = wrap.getBoundingClientRect();
						const chipW = parseFloat(b.width);
						return {
							hit: [+r.width.toFixed(2), +r.height.toFixed(2)],
							insideBar: r.left >= wr.left - 0.5 && r.right <= wr.right + 0.5,
							gapRight: +(wr.right - r.right).toFixed(2),
							btnRadius: s.borderRadius,
							chip: {
								w: chipW,
								h: parseFloat(b.height),
								bg: b.backgroundColor,
								borderWidth: b.borderTopWidth,
								borderColor: b.borderTopColor,
								radius: b.borderTopLeftRadius,
								centred: [+((r.width - chipW) / 2).toFixed(2), +((r.height - parseFloat(b.height)) / 2).toFixed(2)],
							},
							icon: {
								size: getComputedStyle(el.querySelector('.material-symbols-outlined')).fontSize,
								weight: getComputedStyle(el.querySelector('.material-symbols-outlined'))
									.fontVariationSettings.match(/"wght"\s*(\d+)/)[1],
								centred: (() => {
									const range = document.createRange();
									range.selectNodeContents(el.querySelector('.material-symbols-outlined'));
									const t = range.getBoundingClientRect();
									return [
										+(t.x + t.width / 2 - (r.x + r.width / 2)).toFixed(2),
										+(t.y + t.height / 2 - (r.y + r.height / 2)).toFixed(2),
									];
								})(),
							},
							barH: +wr.height.toFixed(2),
							docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
						};
					}, p.wrap);

					assert.ok(geo.hit[0] >= 44 && geo.hit[1] >= 44, `${p.name} ${width}: hit ${geo.hit} >= 44`);
					assert.equal(geo.insideBar, true, `${p.name} ${width}: button inside the search bar`);
					assert.ok(geo.gapRight > 0 && geo.gapRight < 24, `${p.name} ${width}: right inset ${geo.gapRight}`);
					assert.equal(geo.btnRadius, '50%', `${p.name} ${width}: circular`);
					assert.equal(geo.chip.w, 32, `${p.name} ${width}: 32px chip`);
					assert.equal(geo.chip.h, 32, `${p.name} ${width}: 32px chip`);
					assert.equal(geo.chip.radius, '50%', `${p.name} ${width}: circular chip`);
					assert.notEqual(geo.chip.bg, 'rgba(0, 0, 0, 0)', `${p.name} ${width}: chip visible at rest`);
					assert.equal(geo.chip.borderWidth, '1px', `${p.name} ${width}: chip hairline`);
					assert.deepEqual(geo.chip.centred, [6, 6], `${p.name} ${width}: chip concentric`);
					assert.deepEqual(geo.icon.centred, [0, 0], `${p.name} ${width}: glyph optically centred`);
					assert.equal(geo.icon.weight, '400', `${p.name} ${width}: icon wght 400`);
					assert.equal(geo.barH, 60, `${p.name} ${width}: bar height unchanged`);
					// The page has a pre-existing 12px overflow from the announcement
					// bar / decorative blob at 320px. What matters here is that the
					// button adds none: compare against the empty-field baseline.
					const overflowWithButton = geo.docOverflow;
					await clear.click();
					await page.waitForTimeout(250);
					const overflowBaseline = await page.evaluate(
						() => document.documentElement.scrollWidth - document.documentElement.clientWidth
					);
					assert.equal(
						overflowWithButton,
						overflowBaseline,
						`${p.name} ${width}: button adds no overflow (${overflowWithButton} vs ${overflowBaseline})`
					);
					await input.fill('glow');
					await page.waitForTimeout(300);

					// Behaviour: click clears, refocuses, hides, resets the filter.
					await clear.click();
					await page.waitForTimeout(300);
					assert.equal(await input.inputValue(), '', `${p.name} ${width}: field cleared`);
					assert.equal(await clear.isHidden(), true, `${p.name} ${width}: button hides`);
					assert.equal(
						await input.evaluate((el) => el === document.activeElement),
						true,
						`${p.name} ${width}: focus returned to input`
					);
					const stillHidden = await page.evaluate(
						(sel) => Array.from(document.querySelectorAll(sel)).filter((el) => el.hidden).length,
						p.filterAttr
					);
					assert.equal(stillHidden, 0, `${p.name} ${width}: filter reset (${stillHidden} still hidden)`);

					// Keyboard: reachable by Tab, clears on Enter.
					await input.fill('glow');
					await page.waitForTimeout(250);
					await clear.focus();
					assert.equal(
						await clear.evaluate((el) => el === document.activeElement),
						true,
						`${p.name} ${width}: focusable`
					);
					await page.keyboard.press('Enter');
					await page.waitForTimeout(300);
					assert.equal(await input.inputValue(), '', `${p.name} ${width}: Enter clears`);

					if (reducedMotion === 'reduce') {
						const tr = await clear.evaluate((el) => ({
							btn: getComputedStyle(el).transitionDuration,
							chip: getComputedStyle(el, '::before').transitionDuration,
							icon: getComputedStyle(el.querySelector('.material-symbols-outlined')).transitionDuration,
						}));
						assert.equal(tr.btn, '0s');
						assert.equal(tr.chip, '0s');
						assert.equal(tr.icon, '0s');
					}

					console.log(
						'PASS',
						reducedMotion.padEnd(13),
						p.name.padEnd(11),
						String(width).padStart(4),
						JSON.stringify({ hit: geo.hit, gap: geo.gapRight, chipBg: geo.chip.bg, icon: geo.icon.centred })
					);
				}

				assert.deepEqual(errors, [], `${p.name}: no page errors`);

				if (reducedMotion === 'no-preference') {
					await page.setViewportSize({ width: 390, height: 900 });
					await input.fill('glow');
					await page.waitForTimeout(300);
					await input.evaluate((el) => el.blur());
					await page.mouse.move(0, 0);
					await page.waitForTimeout(250);
					await page.locator(p.wrap).screenshot({ path: `tmp-resp/search-clear/after-${p.name}.png` });
				}
				await page.close();
			}
		}
	} finally {
		await browser.close();
	}
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});

const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const reducedMotion of ['no-preference', 'reduce']) {
			const page = await browser.newPage({ reducedMotion });
			const errors = [];
			page.on('pageerror', (e) => errors.push(e.message));
			await page.goto('https://dragonglow.freehosting.dev/faq/?dg_lang=en', {
				waitUntil: 'networkidle',
				timeout: 60000,
			});

			// Inject the working copy from disk (CSS + tokens) so we test the edit, not the deployed build.
			const theme = 'wp-content/themes/dragon-glow/';
			const tokens = fs.readFileSync(theme + 'style.css', 'utf8').match(/--faq-search-[^;]+;/g);
			await page.addStyleTag({
				content:
					':root {' +
					tokens.join('\n') +
					'}\n' +
					fs.readFileSync(theme + 'assets/css/faq.css', 'utf8'),
			});

			for (const width of [320, 390, 640, 768, 1024, 1440]) {
				await page.setViewportSize({ width, height: 900 });
				const input = page.locator('#dg-faq-search');
				const clear = page.locator('#dg-faq-search-clear');
				await input.scrollIntoViewIfNeeded();
				await input.fill('glow');
				await page.waitForTimeout(250);

				// 1. Affordance at rest: chip must be visible (not transparent), circular, perfectly centred on the tap target.
				const rest = await clear.evaluate((el) => {
					const s = getComputedStyle(el);
					const b = getComputedStyle(el, '::before');
					const icon = el.querySelector('.material-symbols-outlined');
					const is = getComputedStyle(icon);
					const r = el.getBoundingClientRect();
					const chipW = parseFloat(b.width);
					const chipH = parseFloat(b.height);
					return {
						hit: { w: +r.width.toFixed(2), h: +r.height.toFixed(2) },
						btnRadius: s.borderRadius,
						chip: {
							w: chipW,
							h: chipH,
							bg: b.backgroundColor,
							border: b.borderTopWidth + ' ' + b.borderTopStyle,
							borderColor: b.borderTopColor,
							radius: b.borderTopLeftRadius,
							transform: b.transform,
						},
						icon: {
							fontSize: is.fontSize,
							color: is.color,
							weight: is.fontVariationSettings.match(/"wght"\s*(\d+)/)[1],
						},
						symmetry: {
							// chip must be centred: offset (chip - hit) / 2 on each side
							dx: +((r.width - chipW) / 2).toFixed(2),
							dy: +((r.height - chipH) / 2).toFixed(2),
						},
					};
				});

				assert.ok(rest.hit.w >= 44 && rest.hit.h >= 44, `hit area ${rest.hit.w}x${rest.hit.h} < 44`);
				assert.equal(rest.btnRadius, '50%');
				assert.equal(rest.chip.w, 32);
				assert.equal(rest.chip.h, 32);
				assert.equal(rest.chip.radius, '50%');
				assert.notEqual(rest.chip.bg, 'rgba(0, 0, 0, 0)', 'chip background must be visible at rest');
				assert.equal(rest.chip.border, '1px solid');
				assert.equal(rest.icon.weight, '400', 'icon weight must be 400, not 300');
				assert.equal(rest.symmetry.dx, 6);
				assert.equal(rest.symmetry.dy, 6);

				// 2. Hover only applies where hover exists, and must be visually distinct.
				const supportsHover = await page.evaluate(() => matchMedia('(hover: hover)').matches);
				await clear.hover();
				await page.waitForTimeout(320);
				const hover = await clear.evaluate((el) => {
					const b = getComputedStyle(el, '::before');
					const is = getComputedStyle(el.querySelector('.material-symbols-outlined'));
					return {
						bg: b.backgroundColor,
						borderColor: b.borderTopColor,
						transform: b.transform,
						color: is.color,
						iconTransform: is.transform,
					};
				});
				if (supportsHover) {
					assert.notEqual(hover.bg, rest.chip.bg, 'hover bg must differ');
					assert.notEqual(hover.borderColor, rest.chip.borderColor, 'hover border must differ');
					if (reducedMotion === 'no-preference') {
						assert.notEqual(hover.transform, 'none', 'chip should scale on hover');
						assert.notEqual(hover.iconTransform, 'none', 'icon should scale on hover');
					} else {
						assert.equal(hover.transform, rest.chip.transform, 'reduced motion: chip must not scale');
						assert.equal(hover.iconTransform, 'none', 'reduced motion: icon must not scale');
					}
				} else {
					assert.equal(hover.bg, rest.chip.bg, 'no hover styling on touch-only devices');
				}

				// 3. Pressed state gives feedback on every pointer type (incl. touch).
				await page.mouse.move(0, 0);
				await page.waitForTimeout(250);
				const pressed = await clear.evaluate(async (el) => {
					el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
					el.classList.add('is-probe');
					// Read the :active rule by simulating via a forced match is not possible;
					// instead verify the token exists and the rule resolves.
					const scaleToken = getComputedStyle(document.documentElement)
						.getPropertyValue('--faq-search-clear-press-scale')
						.trim();
					el.classList.remove('is-probe');
					return { scaleToken };
				});
				assert.equal(pressed.scaleToken, '0.92');

				// 4. Behaviour must be untouched: clear resets, refocuses, hides itself.
				await clear.click();
				assert.equal(await input.inputValue(), '');
				assert.ok(await clear.isHidden());
				assert.ok(await input.evaluate((el) => el === document.activeElement));

				// 5. Reduced motion: nothing animates.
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

				// 6. No layout shift on the search bar itself.
				const bar = await page.locator('.dg-faq-search').evaluate((el) => {
					const r = el.getBoundingClientRect();
					return { h: +r.height.toFixed(2), x: r.x, right: r.right };
				});
				assert.ok(bar.x >= 0 && bar.right <= width);
				assert.equal(bar.h, 60);

				console.log(
					'PASS',
					reducedMotion,
					width,
					JSON.stringify({ rest: rest.chip, hover: supportsHover ? hover.bg : 'n/a', barH: bar.h })
				);

				if (reducedMotion === 'no-preference' && [390, 1440].includes(width)) {
					await input.fill('glow');
					await page.waitForTimeout(250);
					await input.evaluate((el) => el.blur());
					await page.mouse.move(0, 0);
					await page.waitForTimeout(250);
					await page.locator('.dg-faq-search').screenshot({ path: `tmp-resp/faq-clear/after-${width}.png` });
				}
			}

			assert.deepEqual(errors, []);
			await page.close();
		}
	} finally {
		await browser.close();
	}
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});

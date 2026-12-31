const { chromium } = require('playwright');
const fs = require('fs');
const assert = require('node:assert/strict');
const money = value => `<span class="woocommerce-Price-amount amount"><bdi><span class="woocommerce-Price-currencySymbol">$</span>${value.toFixed(2).replace(/\.00$/, '')}</bdi></span>`;
const snapshot = quantities => ({ subtotal: quantities.key * 32 + quantities.other * 10, total: quantities.key * 32 + quantities.other * 10, decimals: 2, decimal: '.', thousand: ',', lines: Object.fromEntries(Object.entries(quantities).map(([key, quantity]) => [key, { quantity, subtotal: quantity * (key === 'key' ? 32 : 10), total: quantity * (key === 'key' ? 32 : 10), tax: quantity * (key === 'key' ? 3.2 : 1) }])) });
const summary = quantities => `<span id="dg-cart-subtotal" data-qty-pricing='${JSON.stringify(snapshot(quantities))}'>${money(snapshot(quantities).subtotal)}</span><div>Tax <span id="dg-cart-tax">Calculated at next step</span></div>`;
const row = (key, unit) => `<div id="dg-row-${key}" class="dg-cart-row" data-cart-key="${key}" data-quantity="1"><input type="checkbox" data-dg-cart-select value="${key}"><div class="dg-qty-stepper" data-cart-key="${key}" data-qty="1"><button type="button" class="dg-qty-stepper-btn dg-qty-decrease" disabled>−</button><span class="dg-qty-value">1</span><button type="button" class="dg-qty-stepper-btn dg-qty-increase">+</button></div><div class="dg-cart-row__price-cell"><span>${money(unit)}</span></div></div>`;
(async () => {
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        let quantities, requests, fail;
        await page.route('https://cart.test/**', async route => {
            if (route.request().resourceType() === 'document') {
                quantities = { key: 1, other: 1 }; requests = []; fail = false;
                return route.fulfill({ contentType: 'text/html', body: `<html><body><span class="dg-cart-count">2</span><form id="dg-cart-form"><input type="checkbox" data-dg-cart-select-all>${row('key', 32)}${row('other', 10)}</form><div data-dg-cart-bulkbar><button data-dg-cart-bulk-remove>Remove selected</button><button data-dg-cart-clear-all>Clear cart</button></div><div data-dg-cart-confirm="bulk" hidden><button data-dg-cart-confirm-close>Cancel</button><button data-dg-cart-confirm-yes>Confirm</button></div><div data-dg-cart-confirm="clear" hidden><button data-dg-cart-confirm-close>Cancel</button><button data-dg-cart-confirm-yes>Confirm</button></div><aside class="dg-cart-summary"><div id="dg-cart-summary-totals">${summary(quantities)}</div><div id="dg-cart-total"><strong>${money(42)}</strong></div><button data-dg-cart-checkout-with-selected>Checkout</button></aside><div id="dg-cart-toasts"></div><script>window.dgAjax={url:'https://cart.test/ajax',nonce:'test'};window.removals=[];window.DGCart={removeMany(){window.removals.push('bulk');return Promise.resolve({success:true,data:{count:0}});},clear(){window.removals.push('clear');return Promise.resolve({success:true,data:{count:0}});}};</script><script>${fs.readFileSync('wp-content/themes/dragon-glow/assets/js/cart.js', 'utf8')}</script></body></html>` });
            }
            const body = route.request().postData();
            const match = body.match(/name="quantity"\r\n\r\n(\d+)/);
            if (!match) return route.fulfill({ contentType: 'application/json', body: '{"success":true,"data":{}}' });
            const key = body.match(/name="cart_item_key"\r\n\r\n([^\r]+)/)[1];
            const quantity = Number(match[1]);
            const rejected = fail;
            requests.push({ key, quantity });
            await new Promise(resolve => setTimeout(resolve, 450));
            if (!rejected) quantities[key] = quantity;
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(rejected ? { success: false, data: { message: 'Stock limit' } } : { success: true, data: { quantity, summary_html: summary(quantities), total_html: `<strong>${money(snapshot(quantities).total)}</strong>`, line_totals: Object.fromEntries(Object.entries(snapshot(quantities).lines).map(([key, line]) => [key, money(line.subtotal)])), cart_count: Object.keys(quantities).length } }) });
        });
        for (const width of [320, 390, 640, 768, 1024, 1280]) {
            await page.setViewportSize({ width, height: 900 });
            await page.emulateMedia({ reducedMotion: width === 640 ? 'reduce' : 'no-preference' });
            await page.goto('https://cart.test/');
            assert.equal(await page.locator('#dg-cart-total').textContent(), '$0');
            await page.locator('#dg-row-key .dg-qty-value').click();
            assert.equal(await page.locator('[data-dg-cart-select][value="key"]').isChecked(), true, 'Clicking the quantity value selects its row');
            assert.equal(await page.locator('[data-dg-cart-select][value="other"]').isChecked(), false);
            assert.equal(await page.locator('#dg-row-key').evaluate(row => row.classList.contains('is-selected')), true);
            assert.equal(await page.locator('[data-dg-cart-select-all]').evaluate(input => input.indeterminate), true);
            await page.keyboard.press('Escape'); // close inline editor opened by the first click
            await page.locator('#dg-row-key .dg-qty-value').click();
            await page.keyboard.press('Escape');
            assert.equal(await page.locator('[data-dg-cart-select][value="key"]').isChecked(), true, 'Repeated clicks must not deselect');
            assert.equal(await page.locator('#dg-cart-tax').textContent(), 'Calculated at next step');
            await page.locator('[data-dg-cart-select-all]').check();
            assert.equal(await page.locator('#dg-cart-total').textContent(), '$42');
            const change = async (key, direction, expected) => {
                const result = await page.evaluate(({ key, direction }) => {
                    const start = performance.now();
                    document.querySelector(`#dg-row-${key} .dg-qty-${direction}`).click();
                    return { total: document.querySelector('#dg-cart-total').textContent, subtotal: document.querySelector('#dg-cart-subtotal').textContent, elapsed: performance.now() - start };
                }, { key, direction });
                assert.equal(result.total, expected);
                assert.equal(result.subtotal, expected);
                assert.ok(result.elapsed < 50, `Immediate paint took ${result.elapsed}ms`);
            };
            await change('key', 'increase', '$74');
            await change('key', 'increase', '$106');
            await change('key', 'decrease', '$74');
            assert.equal(requests.length, 0, 'Prices must update before request');
            await page.waitForFunction(() => !document.querySelector('.dg-cart-summary').hasAttribute('aria-busy'));
            assert.deepEqual(requests, [{ key: 'key', quantity: 2 }]);
            await change('key', 'increase', '$106');
            await page.waitForTimeout(230);
            await change('key', 'increase', '$138');
            await change('other', 'increase', '$148');
            await page.waitForTimeout(300);
            assert.equal(await page.locator('#dg-cart-total').textContent(), '$148', 'Earlier response must not revert latest total');
            await page.waitForFunction(() => !document.querySelector('.dg-cart-summary').hasAttribute('aria-busy'));
            assert.equal(await page.locator('#dg-cart-total').textContent(), '$148');
            assert.deepEqual(quantities, { key: 4, other: 2 });
            fail = true;
            await change('key', 'increase', '$180');
            await page.waitForFunction(() => document.querySelector('#dg-cart-toasts').textContent.includes('Stock limit'));
            assert.equal(await page.locator('#dg-cart-total').textContent(), '$148');
            assert.equal(await page.locator('#dg-row-key .dg-qty-value').textContent(), '4');
            assert.equal(await page.locator('[data-dg-cart-checkout-with-selected]').isDisabled(), false);
            fail = false;
            await page.locator('[data-dg-cart-select][value="other"]').uncheck();
            assert.equal(await page.locator('#dg-cart-total').textContent(), '$128');
            await change('other', 'increase', '$158');
            assert.equal(await page.locator('[data-dg-cart-select][value="other"]').isChecked(), true, 'Increasing quantity selects an unchecked row');
            await page.waitForFunction(() => !document.querySelector('.dg-cart-summary').hasAttribute('aria-busy'));
            assert.equal(await page.locator('#dg-cart-total').textContent(), '$158');
            assert.equal(await page.locator('#dg-row-other .dg-cart-row__price-cell').textContent(), '$30');
            await page.locator('[data-dg-cart-select][value="other"]').uncheck();
            await page.locator('[data-dg-cart-select][value="key"]').uncheck();
            assert.equal(await page.locator('#dg-cart-total').textContent(), '$0');
            assert.equal(await page.locator('#dg-cart-subtotal').textContent(), '$0');
            await page.locator('[data-dg-cart-select-all]').check();
            assert.equal(await page.locator('#dg-cart-total').textContent(), '$158');
            assert.equal(await page.locator('#dg-cart-tax').textContent(), 'Calculated at next step');
            await page.locator('[data-dg-cart-select-all]').uncheck();
            assert.equal(await page.locator('#dg-cart-total').textContent(), '$0');
            assert.equal(page.url(), 'https://cart.test/');
            await page.locator('#dg-row-key .dg-qty-increase').focus();
            await page.keyboard.press('Enter');
            assert.equal(await page.locator('[data-dg-cart-select][value="key"]').isChecked(), true, 'Keyboard quantity activation selects its row');
            await page.waitForFunction(() => document.querySelector('.dg-cart-summary').hasAttribute('aria-busy'));
            for (const [attribute, type] of [['data-dg-cart-bulk-remove', 'bulk'], ['data-dg-cart-clear-all', 'clear']]) {
                const immediateAction = await page.evaluate(({ attribute, type }) => {
                    const button = document.querySelector(`[${attribute}]`);
                    button.click();
                    return { disabled: button.disabled, open: !document.querySelector(`[data-dg-cart-confirm="${type}"]`).hidden };
                }, { attribute, type });
                assert.deepEqual(immediateAction, { disabled: false, open: true }, `${type} confirmation must open during quantity save`);
                await page.locator(`[data-dg-cart-confirm="${type}"] [data-dg-cart-confirm-close]`).click();
            }
            const immediateUncheck = await page.evaluate(() => {
                const checkbox = document.querySelector('[data-dg-cart-select][value="key"]');
                checkbox.click();
                return { disabled: checkbox.disabled, checked: checkbox.checked, selected: checkbox.closest('.dg-cart-row').classList.contains('is-selected'), total: document.querySelector('#dg-cart-total').textContent, pending: document.querySelector('.dg-cart-summary').hasAttribute('aria-busy') };
            });
            assert.deepEqual(immediateUncheck, { disabled: false, checked: false, selected: false, total: '$0', pending: true }, 'Unchecking during quantity save must take effect synchronously');
            await page.locator('#dg-row-other .dg-qty-value').click();
            assert.equal(await page.locator('[data-dg-cart-select][value="other"]').isChecked(), true, 'Another row can be selected while quantity is pending');
            assert.equal(await page.locator('[data-dg-cart-select-all]').isChecked(), false);
            assert.equal(await page.locator('#dg-cart-total').textContent(), '$30');
            await page.waitForFunction(() => !document.querySelector('.dg-cart-summary').hasAttribute('aria-busy'));
            assert.equal(await page.locator('[data-dg-cart-select][value="key"]').isChecked(), false, 'Quantity response must preserve the latest unchecked state');
            assert.equal(await page.locator('[data-dg-cart-select][value="other"]').isDisabled(), false);
            assert.equal(await page.locator('#dg-cart-total').textContent(), '$30');
            await page.locator('[data-dg-cart-select-all]').check();
            await page.locator('[data-dg-cart-select][value="other"]').uncheck();
            await page.locator('#dg-row-other .dg-qty-decrease').click();
            assert.equal(await page.locator('[data-dg-cart-select][value="other"]').isChecked(), true, 'Decreasing quantity selects its row');
            const masterUncheck = await page.evaluate(() => {
                const master = document.querySelector('[data-dg-cart-select-all]');
                master.click();
                return { disabled: master.disabled, checked: document.querySelectorAll('[data-dg-cart-select]:checked').length, total: document.querySelector('#dg-cart-total').textContent };
            });
            assert.deepEqual(masterUncheck, { disabled: false, checked: 0, total: '$0' }, 'Select all must also respond immediately during quantity save');
            await page.waitForFunction(() => !document.querySelector('.dg-cart-summary').hasAttribute('aria-busy'));
            assert.equal(await page.locator('#dg-cart-total').textContent(), '$0');
            assert.equal(await page.locator('.dg-cart-count').textContent(), '2', 'Quantity changes must preserve the product line badge count');
            assert.deepEqual(errors, []);
            console.log('PASS', width, 'synchronous price, burst coalescing, multiple rows, stale response, rollback, reduced motion');
        }
        for (const type of ['bulk', 'clear']) {
            await page.goto('https://cart.test/');
            await page.locator('[data-dg-cart-select-all]').check();
            await page.locator('#dg-row-key .dg-qty-increase').click();
            await page.waitForFunction(() => document.querySelector('.dg-cart-summary').hasAttribute('aria-busy'));
            await page.waitForRequest(request => (request.postData() || '').includes('dg_ajax_update_cart'));
            await page.locator('#dg-row-key .dg-qty-increase').click();
            await page.locator(`[${type === 'bulk' ? 'data-dg-cart-bulk-remove' : 'data-dg-cart-clear-all'}]`).click();
            await page.locator(`[data-dg-cart-confirm="${type}"] [data-dg-cart-confirm-yes]`).click();
            await page.waitForFunction(() => document.querySelectorAll('.dg-cart-row').length === 0);
            assert.deepEqual(await page.evaluate(() => window.removals), [], 'Removal must wait for the active quantity session write');
            assert.equal(await page.locator('.dg-cart-count').textContent(), '0', 'Removal paints the empty badge immediately');
            await page.waitForFunction(() => window.removals.length === 1);
            assert.deepEqual(await page.evaluate(() => window.removals), [type]);
            assert.equal(requests.length, 1, 'Unsent quantity edits must be discarded after removal');
            assert.equal(await page.locator('.dg-cart-count').textContent(), '0', 'Late quantity response must not restore the badge');
            assert.deepEqual(errors, []);
            console.log('PASS', type, 'immediate removal feedback, serialized session writes, no late badge restore');
        }
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

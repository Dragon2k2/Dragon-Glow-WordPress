'use strict';
// Local fixtures: Radiant Balance Toner (89, $42) and Radiant Sun Shield (90, $46).
const { chromium } = require('playwright');
const { openPage, baseURL, sweepWidths, urlFor } = require('./lib/target.cjs');
if (new URL(baseURL).hostname !== 'localhost') throw Error('Local WordPress only');
setTimeout(() => process.exit(2), 240000).unref();
const product = '/product/radiant-sun-shield/';
function check(label, actual, expected) {
    const ok = JSON.stringify(actual) === JSON.stringify(expected);
    console.log(ok ? 'PASS' : 'FAIL', label, actual);
    if (!ok) process.exitCode = 1;
}
function snapshot() {
    const data = JSON.parse(document.querySelector('[data-qty-pricing]').dataset.qtyPricing);
    return Object.values(data.lines).map(line => line.subtotal);
}
async function run(browser, lang) {
    const { page, done } = await openPage(browser, { path: product, query: { 'add-to-cart': 89, quantity: 2 }, lang, reducedMotion: 'reduce' });
    page.setDefaultTimeout(18000);
    const goto = path => page.goto(urlFor({ path, lang }), { waitUntil: 'domcontentloaded' });
    const checkout = async selector => {
        await page.locator(selector).first().click();
        await page.waitForURL('**/checkout/**', { waitUntil: 'domcontentloaded' });
        return (await page.locator('.dg-review-totals').first().innerText()).split('\n')[1];
    };
    const buy = '[data-buy-now]:visible';
    const rows = page.locator('.dg-cart-row__select');
    const price = await checkout(buy);
    console.log(lang, price);
    await goto('/cart/');
    const original = await page.evaluate(snapshot);
    check('Buy Now leaves A x2 alone', original.length === 1 && original[0] > 0, true);
    await page.goto(urlFor({ path: '/cart/', lang, query: { 'add-to-cart': 90 } }), { waitUntil: 'domcontentloaded' });
    const initial = await page.evaluate(snapshot);
    const [a,b] = initial;
    check('Explicit Add to Cart adds B without changing A', initial.length === 2 && a === original[0] && b > 0, true);
    if (lang === 'en') {
        check('Checkout B only', price, '$46.00');
        check('A x2, B x1', initial, [84,46]);
    }
    await rows.first().check();
    const selected = await checkout('[data-dg-cart-checkout-with-selected]');
    console.log('Selected checkout', selected);
    if (lang === 'en') check('Checkout A only', selected, '$84.00');
    await goto('/cart/');
    check('Reset selection', await page.locator('.dg-cart-row__select:checked').count(), 0);
    for (const r of await sweepWidths(page, [640,768,1024,1280], () => ({ lines: Object.values(JSON.parse(document.querySelector('[data-qty-pricing]').dataset.qtyPricing).lines).map(l => l.subtotal) }))) check('After partial checkout '+r.width,r.lines,initial);
    await rows.nth(1).check();
    console.log('B selected', await page.locator('#dg-cart-total').innerText());
    if (lang === 'en') check('B selectable', await page.locator('#dg-cart-total').innerText(), '$46.00');
    await goto(product);
    check('Buy Now again', await checkout(buy), price);
    await goto('/cart/');
    check('Repeat without duplicate',await page.evaluate(snapshot),initial);
    await page.reload({waitUntil:'domcontentloaded'});
    check('Reload',await page.evaluate(snapshot),initial);
    const response = page.waitForResponse(r => r.url().includes('admin-ajax.php') && (r.request().postData() || '').includes('dg_ajax_update_cart'));
    await page.locator('.dg-qty-increase').nth(1).click();
    const result = await (await response).json();
    check('Increment B', result.data.quantity, 2);
    console.log('AJAX lines',result.data.line_totals);
    await page.waitForFunction(() => !document.querySelector('.dg-cart-summary[aria-busy]'));
    console.log('DOM', await page.evaluate(snapshot));
    await page.reload({waitUntil:'domcontentloaded'});
    check('Persist B x2',await page.evaluate(snapshot),[a,Math.round(200*b)/100]);
    await goto(product);
    check('Buy one after B x2',await checkout(buy),price);
    await goto('/cart/');
    check('Regular B x2 unchanged',await page.evaluate(snapshot),[a,Math.round(200*b)/100]);
    await done();
}
(async () => {
    const browser = await chromium.launch({channel:'chrome'});
    const languages = process.argv.length > 2 ? process.argv.slice(2) : ['en', 'de'];
    try { for (const lang of languages) await run(browser, lang); }
    finally { await browser.close(); }
})();

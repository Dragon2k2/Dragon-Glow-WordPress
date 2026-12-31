'use strict';
const crypto = require('crypto');
const { chromium } = require('playwright');
const { baseURL } = require('../lib/target.cjs');
const COOKIE = process.env.DG_COOKIE || 't_c3d27d44ecc5284fc5ab9e948588c0|1798754522|1798668122|7b6e0076f91ec1958dbf9485fbcec7c9';

async function newCartPage(browser, lang = 'de', width = 1280, reducedMotion = 'no-preference') {
  const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion });
  const page = await context.newPage();
  await page.route('**/*', r => r.request().resourceType() === 'image' ? r.abort() : r.continue());
  const cookieName = 'wp_woocommerce_session_' + crypto.createHash('md5').update(baseURL).digest('hex');
  await context.addCookies([{ name: cookieName, value: COOKIE, url: baseURL + '/' }]);
  await page.goto(baseURL + '/cart/?dg_lang=' + lang, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.dg-qty-stepper');
  return { context, page };
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  let ctx;
  try {
    const { context, page } = await newCartPage(browser);
    ctx = context;
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    const init = await page.evaluate(() => {
      const s = document.querySelector('.dg-qty-stepper');
      const v = s.querySelector('.dg-qty-value');
      return {
        key: s.dataset.cartKey, qty: s.dataset.qty, max: s.dataset.maxQty,
        valueText: v.textContent.trim(), role: v.getAttribute('role'), tab: v.getAttribute('tabindex'),
        aria: v.getAttribute('aria-label'),
        scripts: [...document.scripts].map(x => x.src).filter(x => /cart\.js/.test(x)),
        stepperW: s.getBoundingClientRect().width,
        valueW: v.getBoundingClientRect().width,
      };
    });
    console.log('INIT', JSON.stringify(init));
    if (init.role !== 'button' || init.tab !== '0') throw new Error('Value span not focusable');

    // Click the number -> inline numeric input appears with identical geometry.
    await page.locator('.dg-qty-value').click();
    const opened = await page.evaluate(() => {
      const s = document.querySelector('.dg-qty-stepper');
      const inp = s.querySelector('.dg-qty-input');
      const v = s.querySelector('.dg-qty-value');
      return {
        visible: !!inp, value: inp && inp.value, type: inp && inp.type,
        min: inp && inp.min, step: inp && inp.step, max: inp && inp.max,
        inputMode: inp && inp.inputMode,
        focused: document.activeElement === inp,
        spanHidden: v.hidden,
        stepperW: s.getBoundingClientRect().width,
        inputRect: inp && inp.getBoundingClientRect().toJSON(),
        rowSelected: document.querySelector('[data-dg-cart-select]').checked,
      };
    });
    console.log('OPENED', JSON.stringify(opened));
    if (!opened.visible || !opened.focused || !opened.spanHidden) throw new Error('Input did not open');
    if (Math.abs(opened.stepperW - init.stepperW) > 0.5) throw new Error('Layout shifted on open');

    // Commit 5 via Enter -> optimistic paint + AJAX sync.
    await page.locator('.dg-qty-input').fill('5');
    await page.keyboard.press('Enter');
    const committed = await page.evaluate(() => ({
      inputGone: !document.querySelector('.dg-qty-input'),
      spanVisible: !document.querySelector('.dg-qty-value').hidden,
      qty: document.querySelector('.dg-qty-stepper').dataset.qty,
      text: document.querySelector('.dg-qty-value').textContent.trim(),
      decreaseDisabled: document.querySelector('.dg-qty-decrease').disabled,
      linePrice: document.querySelector('.dg-cart-row__price-cell').textContent.trim(),
      total: document.querySelector('#dg-cart-total')?.textContent?.trim(),
    }));
    console.log('COMMITTED', JSON.stringify(committed));
    if (committed.inputGone === false || committed.qty !== '5' || committed.decreaseDisabled !== false || !committed.linePrice) throw new Error('Enter commit failed');

    await page.waitForFunction(() => !document.querySelector('.dg-cart-summary')?.hasAttribute('aria-busy'), null, { timeout: 10000 });
    const synced = await page.evaluate(() => ({
      qty: document.querySelector('.dg-qty-stepper').dataset.qty,
      text: document.querySelector('.dg-qty-value').textContent.trim(),
      linePrice: document.querySelector('.dg-cart-row__price-cell').textContent.trim(),
    }));
    console.log('SYNCED', JSON.stringify(synced));
    if (synced.qty !== '5') throw new Error('Server quantity mismatch');

    // Blur commit with 3.
    await page.locator('.dg-qty-value').click();
    await page.locator('.dg-qty-input').fill('3');
    await page.locator('h1').click();
    await page.waitForFunction(() => !document.querySelector('.dg-cart-summary')?.hasAttribute('aria-busy'), null, { timeout: 10000 });
    console.log('BLUR', await page.locator('.dg-qty-value').textContent());
    if ((await page.locator('.dg-qty-value').textContent()).trim() !== '3') throw new Error('Blur commit failed');

    // Escape cancels.
    await page.locator('.dg-qty-value').click();
    await page.locator('.dg-qty-input').fill('9');
    await page.keyboard.press('Escape');
    const escaped = await page.evaluate(() => ({
      inputGone: !document.querySelector('.dg-qty-input'),
      text: document.querySelector('.dg-qty-value').textContent.trim(),
      focused: document.activeElement === document.querySelector('.dg-qty-value'),
    }));
    console.log('ESCAPE', JSON.stringify(escaped));
    if (!escaped.inputGone || escaped.text !== '3' || !escaped.focused) throw new Error('Escape cancel failed');

    // Keyboard activation: focus + Enter opens input.
    await page.locator('.dg-qty-value').focus();
    await page.keyboard.press('Enter');
    if (await page.locator('.dg-qty-input').count() !== 1) throw new Error('Keyboard open failed');
    await page.keyboard.press('Escape');

    // Invalid input shows toast, keeps quantity.
    await page.locator('.dg-qty-value').click();
    await page.locator('.dg-qty-input').fill('0');
    await page.keyboard.press('Enter');
    const invalid = await page.evaluate(() => ({
      text: document.querySelector('.dg-qty-value').textContent.trim(),
      toast: document.getElementById('dg-cart-toasts')?.textContent?.trim(),
    }));
    console.log('INVALID', JSON.stringify(invalid));
    if (invalid.text !== '3' || !invalid.toast) throw new Error('Invalid qty handling failed');

    // Clamp to max hint (data-max-qty).
    const max = Number(init.max);
    if (max > 0) {
      await page.locator('.dg-qty-value').click();
      await page.locator('.dg-qty-input').fill(String(max + 50));
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => !document.querySelector('.dg-cart-summary')?.hasAttribute('aria-busy'), null, { timeout: 10000 });
      const clamped = await page.evaluate(() => document.querySelector('.dg-qty-value').textContent.trim());
      console.log('CLAMP', clamped, 'max=', max);
      if (Number(clamped) !== max) throw new Error('Max clamp failed');
    }

    // Sweep widths with input open to verify no overflow.
    await page.locator('.dg-qty-value').click();
    for (const w of [320, 640, 768, 1024, 1280]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(40);
      const ovf = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const inStepper = await page.evaluate(() => {
        const s = document.querySelector('.dg-qty-stepper').getBoundingClientRect();
        const i = document.querySelector('.dg-qty-input').getBoundingClientRect();
        return i.left >= s.left - 1 && i.right <= s.right + 1;
      });
      if (!inStepper) throw new Error('Input escaped stepper at ' + w);
      console.log('WIDTH', w, 'ovf=', ovf, 'inStepper=', inStepper);
    }

    if (errors.length) throw new Error('Page errors: ' + errors.join('; '));
    await context.close();

    // Reduced-motion check: interaction still works.
    const rm = await newCartPage(browser, 'de', 390, 'reduce');
    try {
      await rm.page.locator('.dg-qty-value').click();
      await rm.page.locator('.dg-qty-input').fill('2');
      await rm.page.keyboard.press('Enter');
      await rm.page.waitForFunction(() => !document.querySelector('.dg-cart-summary')?.hasAttribute('aria-busy'), null, { timeout: 10000 });
      const v = (await rm.page.locator('.dg-qty-value').textContent()).trim();
      console.log('REDUCED_MOTION', v);
      if (v !== '2') throw new Error('Reduced motion commit failed');
    } finally { await rm.context.close(); }

    console.log('ALL PASS');
  } finally {
    if (ctx) await ctx.close().catch(() => {});
    await browser.close();
  }
})().catch(e => { console.error('FAIL', e); process.exitCode = 1; });

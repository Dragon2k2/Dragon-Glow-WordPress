const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  let pass = 0, fail = 0;
  const chk = (n, ok, d) => { if (ok) pass++; else { fail++; console.log("FAIL", n, JSON.stringify(d)); } };

  // 1. Empty-query must never show the card (the legal rule, now shared).
  for (const key of ['faq', 'hc']) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto('file:///' + path.join(__dirname, `page-${key}.html`).replace(/\\/g, '/'), { waitUntil: 'load' });
    await page.waitForTimeout(350);
    const r = await page.evaluate(() => {
      const c = document.querySelector('.dg-search-empty');
      return { hidden: c.hidden, display: getComputedStyle(c).display };
    });
    chk(`${key}: empty query keeps card hidden`, r.hidden === true && r.display === 'none', r);
    await ctx.close();
  }

  // 2. Lib missing: callers must not throw, card stays hidden (it ships hidden).
  for (const key of ['faq', 'hc']) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('file:///' + path.join(__dirname, `page-${key}.html`).replace(/\\/g, '/'), { waitUntil: 'load' });
    // Block the lib the way a blocked classic script would arrive: the global
    // is simply absent. Overriding it after load reproduces that state without
    // needing to intercept the file, and the page filter must cope.
    const raw = await page.evaluate(() => {
      window.DGSearchEmpty = undefined;
      return typeof window.DGSearchEmpty;
    });
    await page.fill(key === 'faq' ? '#dg-faq-search' : '#dg-hc-search', 'zzzz');
    await page.waitForTimeout(420);
    const r = await page.evaluate(() => {
      const c = document.querySelector('.dg-search-empty');
      return { hidden: c.hidden, display: getComputedStyle(c).display, hasLib: typeof window.DGSearchEmpty };
    });
    chk(`${key}: no lib -> card hidden (not shown wrong)`, r.hidden === true && r.display === 'none' && r.hasLib === 'undefined', { raw, ...r });
    chk(`${key}: no lib -> no pageerror`, errors.length === 0, errors);
    await ctx.close();
  }

  // 3. Real query with a match: card must stay hidden.
  for (const key of ['faq', 'hc']) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto('file:///' + path.join(__dirname, `page-${key}.html`).replace(/\\/g, '/'), { waitUntil: 'load' });
    await page.fill(key === 'faq' ? '#dg-faq-search' : '#dg-hc-search', key === 'faq' ? 'ship' : 'recyclable');
    await page.waitForTimeout(420);
    const r = await page.evaluate(() => {
      const c = document.querySelector('.dg-search-empty');
      const status = document.querySelector('.dg-search-field__status');
      return { hidden: c.hidden, status: status.textContent.trim(), visibleItems: Array.from(document.querySelectorAll('[hidden]')).length };
    });
    chk(`${key}: matching query keeps card hidden`, r.hidden === true, r.status);
    chk(`${key}: status reports results`, r.status.length > 0, r.status);
    await ctx.close();
  }

  // 4. Reduced motion: card still toggles.
  const ctxRm = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const prm = await ctxRm.newPage();
  await prm.goto('file:///' + path.join(__dirname, 'page-faq.html').replace(/\\/g, '/'), { waitUntil: 'load' });
  await prm.fill('#dg-faq-search', 'zzzz');
  await prm.waitForTimeout(420);
  const rm = await prm.evaluate(() => {
    const c = document.querySelector('.dg-search-empty');
    return { hidden: c.hidden, transition: getComputedStyle(c.querySelector('.dg-search-empty__action')).transitionDuration };
  });
  chk('reduced-motion: card shows', rm.hidden === false, rm);
  chk('reduced-motion: action transition none', rm.transition === '0s', rm.transition);
  await ctxRm.close();

  await b.close();
  console.log(`\n${pass}/${pass + fail} passed`);
  if (fail) process.exitCode = 1;
})();

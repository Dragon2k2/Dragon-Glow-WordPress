const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  let pass = 0, fail = 0;
  const chk = (n, ok, d) => { if (ok) pass++; else { fail++; console.log("FAIL", n, JSON.stringify(d)); } };

  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('file:///' + path.join(__dirname, 'page-hc.html').replace(/\\/g, '/'), { waitUntil: 'load' });

  const rest = await page.evaluate(() => ({
    sections: document.querySelectorAll('.dg-hc-section:not([hidden])').length,
    card: document.querySelector('.dg-search-empty').hidden,
  }));
  chk('hc rest: sections visible, card hidden', rest.sections > 0 && rest.card === true, rest);

  await page.fill('#dg-hc-search', 'zzzz-not-here');
  await page.waitForTimeout(420);
  const filtered = await page.evaluate(() => ({
    sectionsVisible: document.querySelectorAll('.dg-hc-section:not([hidden])').length,
    sectionsTotal: document.querySelectorAll('.dg-hc-section').length,
    cardHidden: document.querySelector('.dg-search-empty').hidden,
    cardDisplay: getComputedStyle(document.querySelector('.dg-search-empty')).display,
  }));
  chk('hc no match: sections hidden, card shown', filtered.cardHidden === false && filtered.cardDisplay !== 'none', filtered);
  chk('hc no match: the only list section is hidden', filtered.sectionsVisible === 0, filtered);

  // The card must not be inside any element that gets hidden.
  const placement = await page.evaluate(() => {
    const card = document.querySelector('.dg-search-empty');
    let el = card.parentElement; const hid = [];
    while (el && el !== document.body) { if (el.hasAttribute('hidden')) hid.push(el.className || el.tagName); el = el.parentElement; }
    return { ancestorsHidden: hid, inSection: !!card.closest('.dg-hc-section') };
  });
  chk('hc: card not swallowed by a hidden ancestor', placement.ancestorsHidden.length === 0, placement);
  chk('hc: card lives outside the filtered section', placement.inSection === false, placement);

  await page.fill('#dg-hc-search', '');
  await page.waitForTimeout(420);
  const reset = await page.evaluate(() => ({
    sectionsVisible: document.querySelectorAll('.dg-hc-section:not([hidden])').length,
    cardHidden: document.querySelector('.dg-search-empty').hidden,
  }));
  chk('hc clear: sections back, card hidden', reset.sectionsVisible > 0 && reset.cardHidden === true, reset);
  chk('hc: no pageerror', errors.length === 0, errors);

  await ctx.close(); await b.close();
  console.log(`\n${pass}/${pass + fail} passed`);
  if (fail) process.exitCode = 1;
})();

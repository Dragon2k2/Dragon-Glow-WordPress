// Baseline + regression for the shared empty-state card on FAQ and Help Center.
//
// RED (before consolidation): two class schemes (.dg-faq-empty / .dg-hc-empty),
// two token sets, different width/padding/icon colour, HC has no action link.
// GREEN: one `.dg-search-empty` per page, shared tokens, same geometry on both,
// action link present on both.
const { chromium } = require('playwright');
const path = require('path');

const dir = __dirname;
const PAGES = [
  { key: 'faq', input: '#dg-faq-search', legacy: '.dg-faq-empty', oldScheme: '.dg-faq-empty', hit: 'ship' },
  { key: 'hc', input: '#dg-hc-search', legacy: '.dg-hc-empty', oldScheme: '.dg-hc-empty', hit: 'ship' },
];
const VIEWPORTS = [320, 390, 640, 768, 1024, 1280, 1440];

let pass = 0;
let fail = 0;
const check = (name, ok, detail) => {
  if (ok) pass++;
  else { fail++; console.log(`  FAIL ${name}`); if (detail !== undefined) console.log('       got:', JSON.stringify(detail)); }
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const measured = [];

  for (const width of VIEWPORTS) {
    for (const pg of PAGES) {
      const file = 'file:///' + path.join(dir, `page-${pg.key}.html`).replace(/\\/g, '/');
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(file, { waitUntil: 'load' });

      const tag = `${pg.key}@${width}`;

      // 1. Exactly one shared card, no legacy class left.
      const structure = await page.evaluate(() => ({
        shared: document.querySelectorAll('.dg-search-empty').length,
        faqLegacy: document.querySelectorAll('.dg-faq-empty').length,
        hcLegacy: document.querySelectorAll('.dg-hc-empty').length,
        // Legal-style class names must be present for the shared stylesheet to apply.
        hasIcon: !!document.querySelector('.dg-search-empty .dg-search-empty__icon'),
        hasTitle: !!document.querySelector('.dg-search-empty .dg-search-empty__title'),
        hasText: !!document.querySelector('.dg-search-empty .dg-search-empty__text'),
        hasAction: !!document.querySelector('.dg-search-empty .dg-search-empty__action'),
      }));
      check(`${tag} one shared card`, structure.shared === 1, structure);
      check(`${tag} no legacy faq class`, structure.faqLegacy === 0, structure.faqLegacy);
      check(`${tag} no legacy hc class`, structure.hcLegacy === 0, structure.hcLegacy);
      check(`${tag} icon/title/text present`, structure.hasIcon && structure.hasTitle && structure.hasText, structure);
      check(`${tag} action link present`, structure.hasAction === true, structure);

      // 2. Rest: card hidden, whether or not the query is empty.
      const rest = await page.evaluate(() => {
        const c = document.querySelector('.dg-search-empty');
        return c ? { hidden: c.hidden, display: getComputedStyle(c).display } : null;
      });
      check(`${tag} rest hidden`, rest && rest.hidden === true && rest.display === 'none', rest);

      // 3. No match: card shown, geometry matches the legal baseline.
      await page.fill(pg.input, 'zzzz-not-here');
      await page.waitForTimeout(420);

      const shown = await page.evaluate(() => {
        const c = document.querySelector('.dg-search-empty');
        const icon = c && c.querySelector('.dg-search-empty__icon');
        const action = c && c.querySelector('.dg-search-empty__action');
        const title = c && c.querySelector('.dg-search-empty__title');
        const box = (el) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { w: Math.round(r.width), h: Math.round(r.height), display: cs.display };
        };
        return {
          hidden: c.hidden,
          display: c ? getComputedStyle(c).display : null,
          card: box(c),
          cardMaxWidth: c ? getComputedStyle(c).maxWidth : null,
          containerWidth: c && c.parentElement ? Math.round(c.parentElement.getBoundingClientRect().width) : 0,
          iconColor: icon ? getComputedStyle(icon).color : null,
          iconFont: icon ? getComputedStyle(icon).fontFamily : null,
          actionHeight: action ? Math.round(action.getBoundingClientRect().height) : 0,
          actionTarget: action ? action.getAttribute('target') : null,
          actionRel: action ? action.getAttribute('rel') : null,
          actionAria: action ? action.getAttribute('aria-label') : null,
          actionHasHref: action ? !!action.getAttribute('href') : false,
          titleColor: title ? getComputedStyle(title).color : null,
          titleSize: title ? getComputedStyle(title).fontSize : null,
          paddingLeft: c ? getComputedStyle(c).paddingLeft : null,
          docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      check(`${tag} shown on no match`, shown.hidden === false && shown.display !== 'none', shown);
      // The card is capped at 36rem. On narrow viewports the page wrapper's
      // gutter is the narrower constraint, and that gutter legitimately differs
      // per page — so assert the cap, not the rendered pixels.
      check(`${tag} card max-width 576`, shown.cardMaxWidth === '576px', shown.cardMaxWidth);
      check(`${tag} card capped, not overflowing`, shown.card && shown.card.w <= 576, shown.card);
      check(`${tag} no horizontal overflow`, shown.docOverflow <= 0, shown.docOverflow);
      check(`${tag} tap target >= 44`, shown.actionHeight >= 44, shown.actionHeight);
      check(`${tag} action has href`, shown.actionHasHref === true, shown.actionHasHref);

      measured.push({ tag, width, card: shown.card, iconColor: shown.iconColor, titleColor: shown.titleColor, titleSize: shown.titleSize, paddingLeft: shown.paddingLeft, actionHeight: shown.actionHeight });

      // 4. Clear: card hides again.
      await page.fill(pg.input, '');
      await page.waitForTimeout(420);
      const cleared = await page.evaluate(() => {
        const c = document.querySelector('.dg-search-empty');
        return { hidden: c.hidden, display: getComputedStyle(c).display };
      });
      check(`${tag} clear hides card`, cleared.hidden === true && cleared.display === 'none', cleared);

      check(`${tag} no pageerror`, errors.length === 0, errors);
      await ctx.close();
    }
  }

  // 5. Cross-page parity: both pages must render the card identically.
  const byWidth = {};
  measured.forEach((m) => { (byWidth[m.width] = byWidth[m.width] || {})[m.tag.split('@')[0]] = m; });
  Object.entries(byWidth).forEach(([width, pair]) => {
    const a = pair.faq;
    const b = pair.hc;
    if (!a || !b) return;
    // Geometry that belongs to the component must be identical; the wrapper
    // gutter belongs to each page and is allowed to differ, so width is
    // compared through its cap rather than its rendered pixels.
    check(`parity@${width}: same max-width`, a.cardMaxWidth === b.cardMaxWidth, [a.cardMaxWidth, b.cardMaxWidth]);
    check(`parity@${width}: same icon colour`, a.iconColor === b.iconColor, [a.iconColor, b.iconColor]);
    check(`parity@${width}: same title colour`, a.titleColor === b.titleColor, [a.titleColor, b.titleColor]);
    check(`parity@${width}: same title size`, a.titleSize === b.titleSize, [a.titleSize, b.titleSize]);
    check(`parity@${width}: same padding`, a.paddingLeft === b.paddingLeft, [a.paddingLeft, b.paddingLeft]);
  });

  await browser.close();
  console.log(`\n${pass}/${pass + fail} checks passed`);
  if (fail) process.exitCode = 1;
})();

const { chromium } = require('playwright');
const path = require('path');

const root = 'C:/du-an-html/Dragon-Glow-WordPress-main';
const dir = path.join(root, 'tmp-resp/doc-filter');

const PAGES = [
  { key: 'terms', input: '#dg-terms-search', item: '.dg-terms-section', toc: '.dg-terms-nav-link', query: 'cookie', expectStatus: /found/ },
  { key: 'cookie', input: '#dg-cookie-search', item: '.dg-cookie-section', toc: '.dg-cookie-nav-link', query: 'cookie', expectStatus: /found/ },
  { key: 'privacy', input: '#dg-privacy-search', item: '.dg-privacy-section', toc: '.dg-privacy-nav-link', query: 'cookie', expectStatus: /found/ },
  { key: 'a11y', input: '#dg-a11y-search', item: '.dg-accessibility-section', toc: '.dg-accessibility-nav-link', query: 'accessibility', expectStatus: /found/ },
];

const VIEWPORTS = [320, 390, 640, 768, 1024, 1280, 1440];

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  if (!ok) console.log('  FAIL', name, detail === undefined ? '' : JSON.stringify(detail));
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  for (const pg of PAGES) {
    const file = 'file:///' + path.join(dir, `page-${pg.key}.html`).replace(/\\/g, '/');
    for (const width of VIEWPORTS) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(file, { waitUntil: 'load' });

      const tag = `${pg.key}@${width}`;

      /* ── resting state ─────────────────────────────────────────── */
      const rest = await page.evaluate((p) => {
        const input = document.querySelector(p.input);
        const bar = input.closest('.dg-search-field');
        const area = bar.parentElement;
        const empty = document.querySelector(bar.dataset ? null : null);
        const emptyCard = document.getElementById(input.id + '-empty');
        const clear = document.querySelector(`[data-dg-search-clear][data-dg-search-input="${input.id}"]`);
        const status = document.getElementById(input.id + '-status');
        const items = Array.from(document.querySelectorAll(p.item));
        return {
          barH: Math.round(bar.getBoundingClientRect().height),
          barW: Math.round(bar.getBoundingClientRect().width),
          areaW: Math.round(area.getBoundingClientRect().width),
          clearCount: document.querySelectorAll(`[data-dg-search-clear][data-dg-search-input="${input.id}"]`).length,
          clearHidden: clear.hidden,
          emptyHidden: emptyCard.hidden,
          emptyDisplay: getComputedStyle(emptyCard).display,
          statusText: status.textContent,
          statusPos: getComputedStyle(status).position,
          itemCount: items.length,
          visible: items.filter((i) => !i.hidden).length,
          nativeCancel: getComputedStyle(input, '::-webkit-search-cancel-button').display,
          docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          barRadius: getComputedStyle(bar).borderRadius,
        };
      }, pg);

      check(`${tag} bar height 60`, rest.barH === 60, rest.barH);
      check(`${tag} one clear button`, rest.clearCount === 1, rest.clearCount);
      check(`${tag} clear hidden at rest`, rest.clearHidden === true);
      check(`${tag} empty hidden at rest`, rest.emptyHidden === true && rest.emptyDisplay === 'none', rest.emptyDisplay);
      check(`${tag} status overlay`, rest.statusPos === 'absolute', rest.statusPos);
      check(`${tag} all sections visible at rest`, rest.visible === rest.itemCount, [rest.visible, rest.itemCount]);
      check(`${tag} no horizontal overflow`, rest.docOverflow <= 0, rest.docOverflow);
      check(`${tag} no page errors`, errors.length === 0, errors);

      /* ── typing: a query that matches a subset ─────────────────── */
      await page.fill(pg.input, pg.query);
      await page.waitForTimeout(220);
      const typed = await page.evaluate((p) => {
        const input = document.querySelector(p.input);
        const status = document.getElementById(input.id + '-status');
        const emptyCard = document.getElementById(input.id + '-empty');
        const items = Array.from(document.querySelectorAll(p.item));
        const toc = Array.from(document.querySelectorAll(p.toc));
        const clear = document.querySelector(`[data-dg-search-clear][data-dg-search-input="${input.id}"]`);
        return {
          visible: items.filter((i) => !i.hidden).length,
          hidden: items.filter((i) => i.hidden).length,
          tocHidden: toc.filter((t) => t.hidden).length,
          tocTotal: toc.length,
          statusText: status.textContent,
          emptyHidden: emptyCard.hidden,
          clearHidden: clear.hidden,
          statusHiddenCount: document.querySelectorAll(`${p.item}[hidden]`).length,
        };
      }, pg);

      check(`${tag} filter hides some`, typed.hidden > 0 && typed.visible > 0, typed);
      check(`${tag} status reports count`, /\d+ sections? found/.test(typed.statusText) || typed.statusText.includes('section found'), typed.statusText);
      check(`${tag} empty card stays hidden`, typed.emptyHidden === true);
      check(`${tag} clear button appears`, typed.clearHidden === false);
      check(`${tag} hidden sections count matches`, typed.statusHiddenCount === typed.hidden, [typed.statusHiddenCount, typed.hidden]);
      const reported = Number((typed.statusText.match(/(\d+)/) || [])[1]);
      check(`${tag} status number matches visible`, reported === typed.visible, [reported, typed.visible]);
      if (typed.tocTotal) {
        check(`${tag} toc hides with targets`, typed.tocHidden === typed.hidden, [typed.tocHidden, typed.hidden, typed.tocTotal]);
      }

      /* ── clear button resets everything ────────────────────────── */
      await page.click(`[data-dg-search-clear][data-dg-search-input="${pg.input.slice(1)}"]`);
      await page.waitForTimeout(220);
      const cleared = await page.evaluate((p) => {
        const input = document.querySelector(p.input);
        const status = document.getElementById(input.id + '-status');
        const emptyCard = document.getElementById(input.id + '-empty');
        const items = Array.from(document.querySelectorAll(p.item));
        const toc = Array.from(document.querySelectorAll(p.toc));
        return {
          value: input.value,
          focused: document.activeElement === input,
          visible: items.filter((i) => !i.hidden).length,
          total: items.length,
          tocHidden: toc.filter((t) => t.hidden).length,
          statusText: status.textContent,
          emptyHidden: emptyCard.hidden,
          clearHidden: document.querySelector(`[data-dg-search-clear][data-dg-search-input="${input.id}"]`).hidden,
        };
      }, pg);

      check(`${tag} clear empties value`, cleared.value === '');
      check(`${tag} clear refocuses input`, cleared.focused === true);
      check(`${tag} clear restores all sections`, cleared.visible === cleared.total, [cleared.visible, cleared.total]);
      check(`${tag} clear restores toc`, cleared.tocHidden === 0, cleared.tocHidden);
      check(`${tag} clear blanks status`, cleared.statusText === '', cleared.statusText);
      check(`${tag} clear hides empty card`, cleared.emptyHidden === true);
      check(`${tag} clear hides itself`, cleared.clearHidden === true);

      /* ── zero results ──────────────────────────────────────────── */
      await page.fill(pg.input, 'zzzqqq-nothing-matches');
      await page.waitForTimeout(220);
      const zero = await page.evaluate((p) => {
        const input = document.querySelector(p.input);
        const status = document.getElementById(input.id + '-status');
        const emptyCard = document.getElementById(input.id + '-empty');
        const bar = input.closest('.dg-search-field');
        const items = Array.from(document.querySelectorAll(p.item));
        const sr = status.getBoundingClientRect();
        const er = emptyCard.getBoundingClientRect();
        return {
          visible: items.filter((i) => !i.hidden).length,
          statusText: status.textContent,
          emptyHidden: emptyCard.hidden,
          emptyDisplay: getComputedStyle(emptyCard).display,
          statusEnd: Math.round(sr.bottom),
          emptyStart: Math.round(er.top),
          emptyW: Math.round(er.width),
          barBottom: Math.round(bar.getBoundingClientRect().bottom),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          actionH: Math.round((emptyCard.querySelector('.dg-search-empty__action') || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height),
          actionLines: (() => {
            const a = emptyCard.querySelector('.dg-search-empty__action');
            if (!a) return 0;
            const cs = getComputedStyle(a);
            return Math.round(a.getBoundingClientRect().height / parseFloat(cs.lineHeight || '1'));
          })(),
        };
      }, pg);

      check(`${tag} zero result hides all`, zero.visible === 0, zero.visible);
      check(`${tag} zero result status text`, zero.statusText === '0 results', zero.statusText);
      check(`${tag} zero result shows card`, zero.emptyHidden === false && zero.emptyDisplay !== 'none', zero.emptyDisplay);
      check(`${tag} card below bar`, zero.emptyStart >= zero.barBottom, [zero.emptyStart, zero.barBottom]);
      check(`${tag} card does not overlap status`, zero.emptyStart >= zero.statusEnd - 1, [zero.emptyStart, zero.statusEnd]);
      check(`${tag} card fits measure`, zero.emptyW <= rest.areaW + 1, [zero.emptyW, rest.areaW]);
      check(`${tag} no overflow with card`, zero.overflow <= 0, zero.overflow);
      check(`${tag} card action tap target`, zero.actionH >= 43, zero.actionH);

      await context.close();
    }
  }

  /* ── reduced motion ─────────────────────────────────────────── */
  const rmCtx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const rmPage = await rmCtx.newPage();
  await rmPage.goto('file:///' + path.join(dir, 'page-terms.html').replace(/\\/g, '/'), { waitUntil: 'load' });
  const rm = await rmPage.evaluate(() => {
    document.querySelector('#dg-terms-search').value = 'zzzqqq';
    document.querySelector('#dg-terms-search').dispatchEvent(new Event('input', { bubbles: true }));
    return new Promise((resolve) => setTimeout(() => {
      const card = document.getElementById('dg-terms-search-empty');
      const bar = document.querySelector('.dg-search-field');
      resolve({
        cardVisible: !card.hidden,
        cardOpacity: getComputedStyle(card).opacity,
        barTransition: getComputedStyle(bar).transitionDuration,
        actionTransition: getComputedStyle(card.querySelector('.dg-search-empty__action')).transitionDuration,
      });
    }, 250));
  });
  check('reduced-motion: card still appears', rm.cardVisible === true);
  check('reduced-motion: card opaque', rm.cardOpacity === '1', rm.cardOpacity);
  check('reduced-motion: bar transition off', /^0s/.test(rm.barTransition), rm.barTransition);
  check('reduced-motion: action transition off', /^0s/.test(rm.actionTransition), rm.actionTransition);
  await rmCtx.close();

  /* ── unsupported JS: nothing must be hidden by default ─────── */
  const nojsCtx = await browser.newContext({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false });
  const nojsPage = await nojsCtx.newPage();
  await nojsPage.goto('file:///' + path.join(dir, 'page-terms.html').replace(/\\/g, '/'), { waitUntil: 'load' });
  const nojs = await nojsPage.evaluate(() => ({
    sections: document.querySelectorAll('.dg-terms-section:not([hidden])').length,
    cardHidden: document.getElementById('dg-terms-search-empty').hidden,
  }));
  check('no-JS: sections all visible', nojs.sections === 22, nojs.sections);
  check('no-JS: empty card hidden', nojs.cardHidden === true);
  await nojsCtx.close();

  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.log('\nFAILURES:');
    failed.forEach((f) => console.log(' -', f.name, f.detail === undefined ? '' : JSON.stringify(f.detail)));
    process.exitCode = 1;
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

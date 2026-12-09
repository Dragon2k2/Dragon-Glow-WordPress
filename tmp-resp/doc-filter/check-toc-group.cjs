// Regression: a filtered document must not leave a TOC frame behind.
//
// RED (before the fix): the filter hid each `[data-dg-filter-toc]` link but not
// its container, so with 0 matches the sidebar kept its heading + 1px right
// border (measured 350x16 at 390px) and the desktop grid kept its empty column.
//
// GREEN: container gone, mobile dropdown gone, content spans the freed column,
// and everything comes back when the query matches or is cleared.
const { chromium } = require('playwright');
const path = require('path');

const dir = __dirname;

const PAGES = [
  { key: 'terms', input: '#dg-terms-search', empty: 'dg-terms-search-empty', nav: '.dg-terms-nav', mobile: '.dg-terms-toc-mobile', sidebar: '.dg-terms-sidebar', layout: '.dg-terms-layout', content: '.dg-terms-content', hit: 'cookie' },
  { key: 'cookie', input: '#dg-cookie-search', empty: 'dg-cookie-search-empty', nav: '.dg-cookie-nav', mobile: '.dg-cookie-toc-mobile', sidebar: '.dg-cookie-sidebar', layout: '.dg-cookie-layout', content: '.dg-cookie-content', hit: 'cookie' },
  { key: 'privacy', input: '#dg-privacy-search', empty: 'dg-privacy-search-empty', nav: '.dg-privacy-nav', mobile: '.dg-privacy-toc-mobile', sidebar: '.dg-privacy-sidebar', layout: '.dg-privacy-layout', content: '.dg-privacy-content', hit: 'cookie' },
  { key: 'a11y', input: '#dg-a11y-search', empty: 'dg-a11y-search-empty', nav: '.dg-accessibility-nav', mobile: '.dg-accessibility-toc-mobile', sidebar: '.dg-accessibility-sidebar', layout: '.dg-accessibility-layout', content: '.dg-accessibility-content', hit: 'accessibility' },
];

const VIEWPORTS = [390, 768, 1280];
let pass = 0;
let fail = 0;

function check(name, ok, detail) {
  if (ok) pass++;
  else { fail++; console.log(`  FAIL ${name}`); if (detail !== undefined) console.log('       got:', JSON.stringify(detail)); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  for (const width of VIEWPORTS) {
    for (const pg of PAGES) {
      const file = 'file:///' + path.join(dir, `page-${pg.key}.html`).replace(/\\/g, '/');
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      await page.goto(file, { waitUntil: 'load' });

      const tag = `${pg.key}@${width}`;
      const measure = () => page.evaluate((sel) => {
        const el = (q) => document.querySelector(q);
        const painted = (node) => {
          if (!node) return null;
          const cs = getComputedStyle(node);
          const r = node.getBoundingClientRect();
          return { display: cs.display, h: Math.round(r.height), w: Math.round(r.width), borderRight: parseFloat(cs.borderRightWidth) || 0, visible: cs.display !== 'none' && cs.visibility !== 'hidden' };
        };
        const content = el(sel.content);
        const layout = el(sel.layout);
        const card = document.getElementById(sel.empty);
        return {
          cardShown: card ? !card.hidden : null,
          emptyFlag: el('[data-dg-doc-scope]').getAttribute('data-dg-filter-empty'),
          nav: painted(el(sel.nav)),
          mobile: painted(el(sel.mobile)),
          sidebar: painted(el(sel.sidebar)),
          navHiddenAttr: el(sel.nav) ? el(sel.nav).hidden : null,
          mobileHiddenAttr: el(sel.mobile) ? el(sel.mobile).hidden : null,
          contentLeft: Math.round(content.getBoundingClientRect().left),
          layoutLeft: Math.round(layout.getBoundingClientRect().left),
          layoutWidth: Math.round(layout.getBoundingClientRect().width),
          // Which grid track the content occupies; with the sidebar gone it must
          // start at the layout's own left edge.
          colGap: csNum(content, 'gridColumnStart'),
        };
        function csNum(node, prop) { return getComputedStyle(node)[prop]; }
      }, pg);

      // 1. Rest: everything visible, no empty flag.
      const rest = await measure();
      check(`${tag} rest: nav visible`, rest.nav && rest.nav.visible, rest.nav);
      check(`${tag} rest: no empty flag`, rest.emptyFlag === null || rest.emptyFlag === 'false', rest.emptyFlag);
      check(`${tag} rest: card hidden`, rest.cardShown === false, rest.cardShown);
      if (width >= 1024) {
        check(`${tag} rest: nav sits before content`, rest.nav.w > 0 && rest.contentLeft > rest.layoutLeft, [rest.nav.w, rest.contentLeft, rest.layoutLeft]);
      }

      // 2. No match: the whole TOC goes, on every breakpoint.
      await page.fill(pg.input, 'zzzz-not-here');
      await page.waitForTimeout(400);
      const none = await measure();
      check(`${tag} no-match: card shown`, none.cardShown === true, none.cardShown);
      check(`${tag} no-match: nav hidden`, none.nav === null || none.nav.visible === false, none.nav);
      // A `display: none` node still reports its declared border, so only the
      // box is meaningful here: zero width and height means nothing is painted.
      check(`${tag} no-match: nav draws nothing`, none.nav === null || (none.nav.w === 0 && none.nav.h === 0), none.nav);
      check(`${tag} no-match: mobile TOC hidden`, none.mobile === null || none.mobile.visible === false, none.mobile);
      check(`${tag} no-match: sidebar column gone`, none.sidebar === null || (none.sidebar.visible === false && none.sidebar.w === 0 && none.sidebar.h === 0), none.sidebar);
      check(`${tag} no-match: empty flag set`, none.emptyFlag === 'true', none.emptyFlag);
      if (width >= 1024) {
        check(`${tag} no-match: content spans freed column`, none.contentLeft === none.layoutLeft, [none.contentLeft, none.layoutLeft]);
      }

      // 3. Match: the TOC returns.
      await page.fill(pg.input, pg.hit);
      await page.waitForTimeout(400);
      const hit = await measure();
      check(`${tag} match: card hidden`, hit.cardShown === false, hit.cardShown);
      check(`${tag} match: nav back`, hit.nav && hit.nav.visible, hit.nav);
      check(`${tag} match: empty flag cleared`, hit.emptyFlag === 'false', hit.emptyFlag);

      // 4. Clear: back to the resting layout.
      await page.fill(pg.input, '');
      await page.waitForTimeout(400);
      const cleared = await measure();
      check(`${tag} clear: nav visible`, cleared.nav && cleared.nav.visible, cleared.nav);
      check(`${tag} clear: empty flag false`, cleared.emptyFlag === 'false', cleared.emptyFlag);
      check(`${tag} clear: mobile TOC visible`, width >= 1024 || cleared.mobile === null || cleared.mobile.visible, cleared.mobile);
      if (width >= 1024) {
        check(`${tag} clear: sidebar column restored`, cleared.contentLeft > cleared.layoutLeft, [cleared.contentLeft, cleared.layoutLeft]);
      }

      await context.close();
    }
  }

  await browser.close();
  console.log(`\n${pass}/${pass + fail} checks passed`);
  if (fail) process.exitCode = 1;
})();

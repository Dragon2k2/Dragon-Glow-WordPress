// Logged-out header, mobile only: measure the row on the live site with the
// CSS from disk injected, so no theme re-deploy is needed.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const THEME = 'C:/du-an-html/Dragon-Glow-WordPress-main/wp-content/themes/dragon-glow';
const css = fs.readFileSync(path.join(THEME, 'assets/css/header-nav.css'), 'utf8');

// The new rules read tokens that only exist in the local style.css (the live
// server still serves the previous version), so extract them and inject them
// into :root — otherwise every var() would be unresolved and the test would
// pass vacuously.
const styleCss = fs.readFileSync(path.join(THEME, 'style.css'), 'utf8');
const tokenNames = ['--nav-compact-column-gap', '--nav-compact-brand-name-size', '--nav-compact-brand-name-size-narrow', '--nav-compact-auth-gap', '--nav-compact-btn-padding', '--nav-compact-btn-size', '--nav-compact-language-width', '--nav-compact-language-gap', '--nav-compact-language-size', '--nav-compact-language-flag-width', '--nav-compact-language-flag-height', '--nav-compact-btn-padding-narrow', '--nav-compact-btn-size-narrow', '--nav-compact-language-width-narrow', '--nav-logo-brand-gap-narrow'];
const tokens = tokenNames.map((n) => {
  const m = styleCss.match(new RegExp(n + ':\\s*([^;]+);'));
  if (!m) throw new Error('token not found in style.css: ' + n);
  return `${n}: ${m[1].trim()};`;
}).join('\n');
const injected = `:root {\n${tokens}\n}\n` + css;

const VIEWPORTS = [
  { w: 320, h: 700 },
  { w: 360, h: 740 },
  { w: 375, h: 812 },
  { w: 390, h: 844 },
  { w: 414, h: 896 },
  { w: 639, h: 900 },
  // Tablet/desktop controls — must be untouched.
  { w: 640, h: 900, frozen: true },
  { w: 768, h: 1024, frozen: true },
  { w: 1024, h: 768, frozen: true },
  { w: 1280, h: 800, frozen: true },
];

const LANGS = ['en', 'de'];

async function measure(page, lang) {
  return page.evaluate(() => {
    const nav = document.querySelector('nav.header-nav');
    if (!nav) return { error: 'no nav' };
    const container = nav.querySelector('.dg-nav-container');
    const brand = nav.querySelector('.dg-nav-brand-group');
    const name = nav.querySelector('.dg-nav-brand-name');
    const auth = nav.querySelector('.dg-nav-auth-group');
    const langEl = auth && auth.querySelector('.dg-language-switch');
    const login = auth && auth.querySelector('.dg-nav-auth-btn--login');
    const signup = auth && auth.querySelector('.dg-nav-auth-btn--signup');
    const rect = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: b.x, right: b.right, w: b.width, h: b.height, y: b.y };
    };
    const cs = (el, prop) => (el ? getComputedStyle(el)[prop] : null);
    const gap = (a, b) => (a && b ? Math.round((b.getBoundingClientRect().x - a.getBoundingClientRect().right) * 10) / 10 : null);
    const nameEl = name;
    // Is the brand name visually clipped (ellipsis / overflow)?
    const clipped = nameEl ? nameEl.scrollWidth > nameEl.clientWidth + 1 : null;
    const lines = nameEl ? Array.from(nameEl.getClientRects()).length : null;

    return {
      vw: innerWidth,
      docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      navH: Math.round(nav.getBoundingClientRect().height),
      container: rect(container),
      brand: rect(brand),
      name: { rect: rect(nameEl), fs: cs(nameEl, 'fontSize'), clipped, lines, text: nameEl ? nameEl.textContent.trim() : null },
      auth: { rect: rect(auth), gap: cs(auth, 'gap'), wrap: cs(auth, 'flexWrap') },
      lang: { rect: rect(langEl), fs: cs(langEl, 'fontSize'), w: cs(langEl, 'width') },
      login: { rect: rect(login), fs: cs(login, 'fontSize'), pad: cs(login, 'padding') },
      signup: { rect: rect(signup), fs: cs(signup, 'fontSize'), pad: cs(signup, 'padding') },
      gaps: {
        brandToAuth: gap(brand, auth),
        langToLogin: gap(langEl, login),
        loginToSignup: gap(login, signup),
        signupToEdge: container ? Math.round((container.getBoundingClientRect().right - signup.getBoundingClientRect().right) * 10) / 10 : null,
        brandToEdge: null,
      },
    };
  });
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const out = [];
  let pass = 0, fail = 0;
  const records = [];
  const chk = (label, ok, detail) => { if (ok) pass++; else { fail++; console.log(`  FAIL ${label}`); if (detail !== undefined) console.log('       ', JSON.stringify(detail)); } };

  for (const vp of VIEWPORTS) {
    for (const lang of LANGS) {
      const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      await page.goto(`https://dragonglow.freehosting.dev/help-center/?dg_lang=${lang}&hdr=${lang}${vp.w}`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('nav.header-nav');
      // Baseline first (server CSS only), then the file from disk. For tablet
      // and desktop the two must be identical — that is how we prove the new
      // rules are scoped to mobile.
      const before = await measure(page, lang);
      await page.addStyleTag({ content: injected });
      const after = await measure(page, lang);
      records.push({ ...after, lang, width: vp.w, frozen: !!vp.frozen, before, after });
      await ctx.close();
    }
  }

  const fmt = (r) => `w=${r.width} ${r.lang} vw=${r.vw} brand→auth=${r.gaps.brandToAuth} lang→login=${r.gaps.langToLogin} login→signup=${r.gaps.loginToSignup} nameFS=${r.name.fs} clip=${r.name.clipped} overflow=${r.docOverflow}`;
  console.log('\nMeasured:');
  records.forEach((r) => console.log('  ' + fmt(r)));

  // 1. No horizontal overflow at any width.
  records.forEach((r) => chk(`${r.width}/${r.lang}: no horizontal overflow`, r.docOverflow === 0, r.docOverflow));

  // 2. Brand name never clipped (the "Dragon…" bug).
  records.forEach((r) => chk(`${r.width}/${r.lang}: brand name not clipped`, r.name.clipped === false, { text: r.name.text, clipped: r.name.clipped }));

  // 3. Every mobile width keeps real separation between the three groups.
  //    "Not glued together" means at least 4px of visual gutter everywhere.
  const mobile = records.filter((r) => !r.frozen);
  mobile.forEach((r) => {
    chk(`${r.width}/${r.lang}: brand↔auth gutter ≥ 4px`, r.gaps.brandToAuth >= 4, r.gaps.brandToAuth);
    chk(`${r.width}/${r.lang}: lang↔login gutter ≥ 4px`, r.gaps.langToLogin >= 4, r.gaps.langToLogin);
    chk(`${r.width}/${r.lang}: login↔signup gutter ≥ 4px`, r.gaps.loginToSignup >= 4, r.gaps.loginToSignup);
    chk(`${r.width}/${r.lang}: signup↔edge gutter ≥ 8px`, r.gaps.signupToEdge >= 8, r.gaps.signupToEdge);
  });

  // 4. Touch targets stay usable (WCAG 2.5.5 asks 44×44 for the primary
  //    controls; auth pills are secondary, but must not shrink below 36px so
  //    the tap is still comfortable). Keep ≥ 36px height.
  mobile.forEach((r) => {
    chk(`${r.width}/${r.lang}: login height ≥ 36px`, r.login.rect.h >= 36, r.login.rect.h);
    chk(`${r.width}/${r.lang}: signup height ≥ 36px`, r.signup.rect.h >= 36, r.signup.rect.h);
  });

  // 5. Tablet + desktop must be unchanged: compare the live baseline to the
  //    same page with the new file injected — the numbers must be identical.
  const frozenRecords = records.filter((r) => r.frozen);
  frozenRecords.forEach((r) => {
    const same = ['navH', 'docOverflow'].every((k) => r.before[k] === r.after[k])
      && r.before.login.fs === r.after.login.fs
      && r.before.name.fs === r.after.name.fs
      && r.before.auth.gap === r.after.auth.gap
      && Math.abs(r.before.brand.w - r.after.brand.w) < 0.5
      && Math.abs(r.before.signup.rect.x - r.after.signup.rect.x) < 0.5;
    chk(`${r.width}/${r.lang}: tablet/desktop unchanged by the new rules`, same, {
      before: { fs: r.before.login.fs, nameFs: r.before.name.fs, gap: r.before.auth.gap, signupX: r.before.signup.rect.x },
      after: { fs: r.after.login.fs, nameFs: r.after.name.fs, gap: r.after.auth.gap, signupX: r.after.signup.rect.x },
    });
    chk(`${r.width}/${r.lang}: tablet/desktop no overflow`, r.after.docOverflow === 0, r.after.docOverflow);
  });

  // 6. The two mobile steps must actually differ: the 320px step has to be
  //    strictly smaller than the 360px step (proves the narrow tier is live).
  const en320 = records.find((r) => r.width === 320 && r.lang === 'en');
  const en360 = records.find((r) => r.width === 360 && r.lang === 'en');
  chk('320px tier is smaller than 360px tier (btn font)', parseFloat(en320.login.fs) < parseFloat(en360.login.fs), { at320: en320.login.fs, at360: en360.login.fs });

  console.log(`\n${pass}/${pass + fail} passed`);
  await browser.close();
  if (fail) process.exitCode = 1;
})();

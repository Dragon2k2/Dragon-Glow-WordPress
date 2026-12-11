// Guard the other direction: the LOGGED-IN desktop action row pairs the
// language trigger with 44px icon buttons. The new tokens must not touch it.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const THEME = 'C:/du-an-html/Dragon-Glow-WordPress-main/wp-content/themes/dragon-glow';
const css = fs.readFileSync(path.join(THEME, 'assets/css/header-nav.css'), 'utf8');
const styleCss = fs.readFileSync(path.join(THEME, 'style.css'), 'utf8');

const TOKENS = ['--nav-auth-control-height', '--nav-action-size'];
const injected = `:root{${TOKENS.map((n) => {
  const m = styleCss.match(new RegExp(n + ':\\s*([^;]+);'));
  if (!m) throw new Error('missing ' + n);
  return `${n}:${m[1].trim()};`;
}).join('')}}` + css;

let pass = 0, fail = 0;
const chk = (label, ok, detail) => { if (ok) pass++; else { fail++; console.log(`  FAIL ${label}`, detail === undefined ? '' : JSON.stringify(detail)); } };

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  // ---- Logged-in header. The live site is logged out, so build the row from
  //      the real markup: clone the nav and flip the logged-in marker, which is
  //      exactly the class the template sets.
  for (const w of [1024, 1280, 1440]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`https://dragonglow.freehosting.dev/help-center/?dg_lang=en&li=${w}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('nav.header-nav');
    await page.addStyleTag({ content: injected });

    const r = await page.evaluate(() => {
      const nav = document.querySelector('nav.header-nav');
      nav.classList.add('header-nav--logged-in');
      // The logged-in row is .dg-nav-actions; it is absent while logged out,
      // so synthesise the same structure the template renders (see
      // header-nav.php logged-in branch): language details + icon links.
      const actions = document.createElement('div');
      actions.className = 'dg-nav-actions';
      actions.style.display = 'flex';
      actions.style.alignItems = 'center';
      // The logged-in row keeps the same language details, moved beside the
      // icon buttons — exactly what header-nav.php renders in that branch.
      const langDetails = document.querySelector('details.dg-language');
      if (langDetails) actions.appendChild(langDetails);
      const link = document.createElement('a');
      link.className = 'dg-nav-actions__link';
      const icon = document.createElement('span');
      icon.className = 'material-symbols-outlined';
      icon.textContent = 'shopping_bag';
      link.appendChild(icon);
      actions.appendChild(link);
      const authGroup = nav.querySelector('.dg-nav-auth-group');
      if (authGroup) authGroup.replaceWith(actions);
      const navContainer = nav.querySelector('.dg-nav-container');
      if (!navContainer.contains(actions)) navContainer.appendChild(actions);

      const lang = langDetails ? langDetails.querySelector('.dg-language-switch') : null;
      const h = (e) => (e ? Math.round(e.getBoundingClientRect().height * 10) / 10 : null);
      return {
        langH: h(lang),
        iconH: h(actions.querySelector('.dg-nav-actions__link')),
        actionsH: h(actions),
        live: !!actions.querySelector('.dg-nav-actions__link'),
      };
    });

    // In the logged-in row the trigger must keep the icon square (44px), not
    // the new 39px auth-row height. If this ever regressed, the trigger would
    // sit 5px short of the cart/wishlist buttons beside it.
    chk(`${w} logged-in: icon button stays ${44}px`, r.iconH === 44, r.iconH);
    chk(`${w} logged-in: language trigger keeps icon square height`, r.langH === r.iconH, { langH: r.langH, iconH: r.iconH });
    await ctx.close();
  }

  // ---- Logged-out row: all three controls level, at every breakpoint.
  for (const lang of ['en', 'de']) {
    for (const w of [320, 360, 375, 390, 414, 639, 640, 768, 1024, 1280, 1440]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
      const page = await ctx.newPage();
      page.setDefaultTimeout(60000);
      await page.goto(`https://dragonglow.freehosting.dev/help-center/?dg_lang=${lang}&u=${w}${lang}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForSelector('nav.header-nav');
      await page.addStyleTag({ content: injected });
      const r = await page.evaluate(() => {
        const nav = document.querySelector('nav.header-nav');
        const lang2 = nav.querySelector('.dg-language-switch');
        const login = nav.querySelector('.dg-nav-auth-btn--login');
        const signup = nav.querySelector('.dg-nav-auth-btn--signup');
        const hs = [lang2, login, signup].map((e) => Math.round(e.getBoundingClientRect().height * 10) / 10);
        const ys = [lang2, login, signup].map((e) => Math.round(e.getBoundingClientRect().y * 10) / 10);
        return {
          hs, ys,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          loginH: login.getBoundingClientRect().height,
        };
      });
      chk(`${w}/${lang}: three controls same height`, new Set(r.hs).size === 1, r.hs);
      chk(`${w}/${lang}: all three share a baseline`, new Set(r.ys).size === 1, r.ys);
      chk(`${w}/${lang}: no horizontal overflow`, r.overflow === 0, r.overflow);
      chk(`${w}/${lang}: tap target ≥ 39px`, r.loginH >= 39, r.loginH);
      void page;
      await ctx.close();
    }
  }

  console.log(`\n${pass}/${pass + fail} passed`);
  await browser.close();
  if (fail) process.exitCode = 1;
})();

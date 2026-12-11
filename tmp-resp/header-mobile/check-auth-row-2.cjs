// Single-page version: load the live page once, then resize + re-inject for
// each viewport. Avoids hammering the host with 22 navigations.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const THEME = 'C:/du-an-html/Dragon-Glow-WordPress-main/wp-content/themes/dragon-glow';
const css = fs.readFileSync(path.join(THEME, 'assets/css/header-nav.css'), 'utf8');
const styleCss = fs.readFileSync(path.join(THEME, 'style.css'), 'utf8');

const TOKENS = ['--nav-auth-control-height', '--nav-action-size'];
const tokens = TOKENS.map((n) => {
  const m = styleCss.match(new RegExp(n + ':\\s*([^;]+);'));
  if (!m) throw new Error('missing ' + n);
  return `${n}:${m[1].trim()};`;
}).join('');

let pass = 0, fail = 0;
const chk = (l, ok, d) => { if (ok) pass++; else { fail++; console.log(`  FAIL ${l}`, d === undefined ? '' : JSON.stringify(d)); } };

const measure = () => {
  const nav = document.querySelector('nav.header-nav');
  const lang2 = nav.querySelector('.dg-language-switch');
  const login = nav.querySelector('.dg-nav-auth-btn--login');
  const signup = nav.querySelector('.dg-nav-auth-btn--signup');
  const h = (e) => Math.round(e.getBoundingClientRect().height * 10) / 10;
  const y = (e) => Math.round(e.getBoundingClientRect().y * 10) / 10;
  return {
    hs: [lang2, login, signup].map(h),
    ys: [lang2, login, signup].map(y),
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    loginH: h(login),
    langW: Math.round(lang2.getBoundingClientRect().width * 10) / 10,
    font: getComputedStyle(login).fontSize,
  };
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  for (const lang of ['en', 'de']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(90000);
    await page.goto(`https://dragonglow.freehosting.dev/help-center/?dg_lang=${lang}`, { waitUntil: 'load', timeout: 90000 });
    await page.waitForSelector('nav.header-nav', { timeout: 60000 });
    await page.addStyleTag({ content: `:root{${tokens}}` + css });

    for (const w of [320, 360, 375, 390, 414, 639, 640, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width: w, height: 800 });
      await page.waitForTimeout(120);
      const r = await page.evaluate(measure);
      chk(`${w}/${lang}: three controls same height`, new Set(r.hs).size === 1, r.hs);
      chk(`${w}/${lang}: all three share a baseline`, new Set(r.ys).size === 1, r.ys);
      chk(`${w}/${lang}: no horizontal overflow`, r.overflow === 0, r.overflow);
      chk(`${w}/${lang}: tap target ≥ 39px`, r.loginH >= 39, r.loginH);
      if (w === 1280) console.log(`  info ${w}/${lang}: langW=${r.langW} btnFont=${r.font}`);
    }
    await ctx.close();
  }

  // ---- Logged-in desktop guard: same page, row rebuilt as the template does.
  for (const w of [1024, 1280, 1440]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(90000);
    await page.goto(`https://dragonglow.freehosting.dev/help-center/?dg_lang=en`, { waitUntil: 'load', timeout: 90000 });
    await page.waitForSelector('nav.header-nav', { timeout: 60000 });
    await page.addStyleTag({ content: `:root{${tokens}}` + css });
    await page.setViewportSize({ width: w, height: 900 });
    const r = await page.evaluate(() => {
      const nav = document.querySelector('nav.header-nav');
      nav.classList.add('header-nav--logged-in');
      const actions = document.createElement('div');
      actions.className = 'dg-nav-actions';
      const langDetails = nav.querySelector('details.dg-language');
      const link = document.createElement('a');
      link.className = 'dg-nav-actions__link';
      const icon = document.createElement('span');
      icon.className = 'material-symbols-outlined';
      icon.textContent = 'shopping_bag';
      link.appendChild(icon);
      const authGroup = nav.querySelector('.dg-nav-auth-group');
      if (langDetails && authGroup) {
        actions.appendChild(langDetails);
        actions.appendChild(link);
        authGroup.replaceWith(actions);
      }
      const h = (e) => (e ? Math.round(e.getBoundingClientRect().height * 10) / 10 : null);
      return {
        langH: h(actions.querySelector('.dg-language-switch')),
        iconH: h(actions.querySelector('.dg-nav-actions__link')),
      };
    });
    chk(`${w} logged-in: icon button is 44px`, r.iconH === 44, r.iconH);
    chk(`${w} logged-in: language trigger matches the icon square`, r.langH === r.iconH, r);
    await ctx.close();
  }

  console.log(`\n${pass}/${pass + fail} passed`);
  await browser.close();
  if (fail) process.exitCode = 1;
})();

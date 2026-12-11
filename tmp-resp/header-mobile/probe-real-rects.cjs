// Probe the real row: every child's actual box, plus what is clipping what.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const THEME = 'C:/du-an-html/Dragon-Glow-WordPress-main/wp-content/themes/dragon-glow';
const css = fs.readFileSync(path.join(THEME, 'assets/css/header-nav.css'), 'utf8');
const styleCss = fs.readFileSync(path.join(THEME, 'style.css'), 'utf8');
const TOKENS = ['--nav-compact-column-gap', '--nav-compact-brand-name-size', '--nav-compact-brand-name-size-narrow', '--nav-compact-auth-gap', '--nav-compact-btn-padding', '--nav-compact-btn-size', '--nav-compact-language-width', '--nav-compact-language-gap', '--nav-compact-language-size', '--nav-compact-language-flag-width', '--nav-compact-language-flag-height', '--nav-compact-btn-padding-narrow', '--nav-compact-btn-size-narrow', '--nav-compact-language-width-narrow', '--nav-logo-brand-gap-narrow'];
const tokens = TOKENS.map((n) => {
  const m = styleCss.match(new RegExp(n + ':\\s*([^;]+);'));
  return `${n}:${m[1].trim()};`;
}).join('');
const injected = `:root{${tokens}}` + css;

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  for (const lang of ['en', 'de']) {
    for (const w of [320, 360]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 720 } });
      const page = await ctx.newPage();
      await page.goto(`https://dragonglow.freehosting.dev/help-center/?dg_lang=${lang}&q=${w}${lang}`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('nav.header-nav');
      await page.addStyleTag({ content: injected });
      const r = await page.evaluate(() => {
        const nav = document.querySelector('nav.header-nav');
        const c = nav.querySelector('.dg-nav-container');
        const box = (sel) => {
          const el = nav.querySelector(sel);
          if (!el) return null;
          const b = el.getBoundingClientRect();
          return { x: Math.round(b.x * 10) / 10, w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10, fs: getComputedStyle(el).fontSize, pad: getComputedStyle(el).padding };
        };
        const name = nav.querySelector('.dg-nav-brand-name');
        const cb = c.getBoundingClientRect();
        const padL = parseFloat(getComputedStyle(c).paddingLeft);
        const padR = parseFloat(getComputedStyle(c).paddingRight);
        return {
          inner: Math.round((cb.width - padL - padR) * 10) / 10,
          logo: box('.dg-nav-brand__mark'),
          name: { ...box('.dg-nav-brand-name'), scroll: name.scrollWidth, client: name.clientWidth, text: name.textContent.trim() },
          auth: box('.dg-nav-auth-group'),
          lang: box('.dg-language-switch'),
          login: box('.dg-nav-auth-btn--login'),
          signup: box('.dg-nav-auth-btn--signup'),
          sum: null,
        };
      });
      const authKids = ['lang', 'login', 'signup'].map((k) => (r[k] ? r[k].w : 0)).reduce((a, b) => a + b, 0);
      console.log(`${lang} ${w} inner=${r.inner} | S | name x=${r.name.x} w=${r.name.w} (scroll ${r.name.scroll}/${r.name.client}) | auth x=${r.auth.x} w=${r.auth.w} | lang w=${r.lang.w} | login w=${r.login.w} h=${r.login.h} fs=${r.login.fs} | signup w=${r.signup.w} h=${r.signup.h} fs=${r.signup.fs} | kids=${Math.round(authKids)}`);
      await ctx.close();
    }
  }
  await browser.close();
})();

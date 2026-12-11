// Probe: how much space does each part of the logged-out header actually need
// at the narrowest widths, with and without the brand name competing for room?
// Measures intrinsic widths by cloning the nodes out of the flex row.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const THEME = 'C:/du-an-html/Dragon-Glow-WordPress-main/wp-content/themes/dragon-glow';
const css = fs.readFileSync(path.join(THEME, 'assets/css/header-nav.css'), 'utf8');
const styleCss = fs.readFileSync(path.join(THEME, 'style.css'), 'utf8');
const TOKENS = ['--nav-compact-column-gap', '--nav-compact-brand-name-size', '--nav-compact-brand-name-size-narrow', '--nav-compact-auth-gap', '--nav-compact-btn-padding', '--nav-compact-btn-size', '--nav-compact-language-width', '--nav-compact-language-gap', '--nav-compact-language-size', '--nav-compact-language-flag-width', '--nav-compact-language-flag-height', '--nav-compact-btn-padding-narrow', '--nav-compact-btn-size-narrow', '--nav-compact-language-width-narrow', '--nav-logo-brand-gap-narrow'];
const tokens = TOKENS.map((n) => {
  const m = styleCss.match(new RegExp(n + ':\\s*([^;]+);'));
  if (!m) throw new Error('missing ' + n);
  return `${n}:${m[1].trim()};`;
}).join('');
const injected = `:root{${tokens}}` + css;

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  for (const lang of ['en', 'de']) {
    for (const w of [320, 360]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 720 } });
      const page = await ctx.newPage();
      await page.goto(`https://dragonglow.freehosting.dev/help-center/?dg_lang=${lang}&p=${w}${lang}`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('nav.header-nav');
      await page.addStyleTag({ content: injected });
      const r = await page.evaluate(() => {
        const nav = document.querySelector('nav.header-nav');
        const c = nav.querySelector('.dg-nav-container');
        const name = nav.querySelector('.dg-nav-brand-name');
        const auth = nav.querySelector('.dg-nav-auth-group');
        const login = auth.querySelector('.dg-nav-auth-btn--login');
        const signup = auth.querySelector('.dg-nav-auth-btn--signup');
        const langEl = auth.querySelector('.dg-language-switch');
        // Intrinsic widths: max-content on a detached copy.
        const intrinsic = (el) => {
          if (!el) return null;
          const clone = el.cloneNode(true);
          clone.style.cssText = 'position:absolute;left:-9999px;top:0;width:max-content;white-space:nowrap;';
          document.body.appendChild(clone);
          const w2 = clone.getBoundingClientRect().width;
          clone.remove();
          return Math.round(w2 * 10) / 10;
        };
        const inner = c.clientWidth - parseFloat(getComputedStyle(c).paddingLeft) - parseFloat(getComputedStyle(c).paddingRight);
        return {
          inner: Math.round(inner * 10) / 10,
          nameNow: Math.round(name.getBoundingClientRect().width * 10) / 10,
          nameIntrinsic: intrinsic(name),
          authIntrinsic: intrinsic(auth),
          loginIntrinsic: intrinsic(login),
          signupIntrinsic: intrinsic(signup),
          langIntrinsic: intrinsic(langEl),
          loginText: login.textContent.trim(),
          signupText: signup.textContent.trim(),
          colGap: getComputedStyle(c).columnGap,
        };
      });
      console.log(lang, w, JSON.stringify(r));
      await ctx.close();
    }
  }
  await browser.close();
})();

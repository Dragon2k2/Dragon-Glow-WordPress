// Measure the logged-out header control heights at desktop, tablet and mobile
// with the local CSS injected, so before/after numbers come from the real page.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const THEME = 'C:/du-an-html/Dragon-Glow-WordPress-main/wp-content/themes/dragon-glow';
const css = fs.readFileSync(path.join(THEME, 'assets/css/header-nav.css'), 'utf8');
const styleCss = fs.readFileSync(path.join(THEME, 'style.css'), 'utf8');

const TOKENS = [
  '--nav-auth-control-height',
  '--nav-compact-column-gap', '--nav-compact-brand-name-size', '--nav-compact-brand-name-size-narrow',
  '--nav-compact-auth-gap', '--nav-compact-btn-padding', '--nav-compact-btn-size',
  '--nav-compact-language-width', '--nav-compact-language-gap', '--nav-compact-language-size',
  '--nav-compact-language-flag-width', '--nav-compact-language-flag-height',
  '--nav-compact-btn-padding-narrow', '--nav-compact-btn-size-narrow',
  '--nav-compact-language-width-narrow', '--nav-logo-brand-gap-narrow',
];
const pick = (names) => names.map((n) => {
  const m = styleCss.match(new RegExp(n + ':\\s*([^;]+);'));
  if (!m) throw new Error('missing token ' + n);
  return `${n}:${m[1].trim()};`;
}).join('');
const injected = `:root{${pick(TOKENS)}}` + css;

const VPS = [320, 360, 390, 640, 768, 1024, 1280, 1440];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  console.log('lang  w   | langH  loginH  signupH  match | langW  flexAlign');
  for (const lang of ['en', 'de']) {
    for (const w of VPS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
      const page = await ctx.newPage();
      await page.goto(`https://dragonglow.freehosting.dev/help-center/?dg_lang=${lang}&m=${w}${lang}`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('nav.header-nav');
      await page.addStyleTag({ content: injected });
      const r = await page.evaluate(() => {
        const nav = document.querySelector('nav.header-nav');
        const el = (s) => nav.querySelector(s);
        const langs = el('.dg-language-switch');
        const login = el('.dg-nav-auth-btn--login');
        const signup = el('.dg-nav-auth-btn--signup');
        if (!langs || !login) return { missing: true };
        const h = (e) => Math.round(e.getBoundingClientRect().height * 10) / 10;
        const y = (e) => Math.round(e.getBoundingClientRect().y * 10) / 10;
        return {
          langH: h(langs), langW: Math.round(langs.getBoundingClientRect().width * 10) / 10,
          loginH: h(login), signupH: h(signup),
          langY: y(langs), loginY: y(login), signupY: y(signup),
          align: getComputedStyle(el('.dg-nav-auth-group')).alignItems,
        };
      });
      if (r.missing) { console.log(lang, w, 'NO LOGGED-OUT AUTH GROUP'); await ctx.close(); continue; }
      const match = Math.abs(r.langH - r.loginH) < 0.5 ? 'OK' : 'DIFF';
      const yAlign = r.langY === r.loginY ? 'centered' : `offset ${r.langY - r.loginY}`;
      console.log(`${lang} ${String(w).padEnd(4)} | ${String(r.langH).padEnd(6)} ${String(r.loginH).padEnd(7)} ${String(r.signupH).padEnd(8)} ${match.padEnd(5)}| ${String(r.langW).padEnd(5)} ${r.align} ${yAlign}`);
      await ctx.close();
    }
  }
  await browser.close();
})();

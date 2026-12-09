// Build the FAQ + Help Center harness from the PHP-rendered markup and the
// theme's real stylesheets, so measurements reflect the theme.
const fs = require('fs');
const path = require('path');

const root = 'C:/du-an-html/Dragon-Glow-WordPress-main';
const theme = path.join(root, 'wp-content/themes/dragon-glow');
const dir = path.join(root, 'tmp-resp/search-empty');
const pages = JSON.parse(fs.readFileSync(path.join(dir, 'faq-hc-pages.json'), 'utf8').replace(/^\uFEFF/, ''));

const css = (f) => fs.readFileSync(path.join(theme, 'assets/css', f), 'utf8');

/* The page filters are ES modules that import Motion from a CDN. The harness
   runs the real module body with Motion stubbed, so the filter logic under test
   is the shipped code, not a reimplementation. `inView` runs its callback
   immediately (headless has no scroll) and `animate` is a no-op, which leaves
   the layout at its resting state. */
function moduleSource(rel) {
  const src = fs.readFileSync(path.join(theme, 'assets/js', rel), 'utf8');
  const body = src.replace(/^import\s*\{[^}]*\}\s*from\s*["'][^"']*["'];?\s*$/m, '');
  return `
const animate = () => ({ finished: Promise.resolve() });
const inView = (el, cb) => { try { cb(); } catch (e) { console.error(e); } return () => {}; };
const stagger = (n) => ({ each: n });
${body}`;
}

const shared = ['material-symbols.css', 'search-field.css', 'search-clear.css', 'search-empty.css', 'doc-filter.css'];

const perPage = { faq: 'faq.css', hc: 'help-center.css' };

const shell = (key, body, extraAttrs) => `<!DOCTYPE html>
<html lang="en" class="dg-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  :root{
    --gold-rgb: 201, 162, 75;
    --gold-dark: #8a6d2f;
    --gold-800: #7a5f24;
    --heritage-brown-500: #6b5b45;
    --color-on-surface: #1b1c1a;
    --color-on-surface-variant: #505050;
    --color-outline: #e5e2e1;
    --color-outline-variant: #efeceb;
    --color-primary: #6f5719;
    --neutral-warm-100: #faf9f6;
    --search-area-width: 40rem;
    --search-area-gutter: 1.25rem;
  }
  body{margin:0;background:var(--neutral-warm-100);font-family:system-ui,sans-serif;}
  .material-symbols-outlined{font-family:"Material Symbols Outlined",sans-serif;line-height:1;}
</style>
<style id="tokens">${fs.readFileSync(path.join(theme, 'style.css'), 'utf8')}</style>
${shared.map((f) => `<style data-file="${f}">${css(f)}</style>`).join('\n')}
<style data-file="${perPage[key]}">${css(perPage[key])}</style>
</head>
<body>
<main ${extraAttrs} id="main-content">
<div class="dg-${key === 'faq' ? 'faq' : 'hc'}-wrap">
${body}
</div>
</main>
<script>${fs.readFileSync(path.join(theme, 'assets/js/lib/search-clear.js'), 'utf8')}</script>
<script>${(() => {
  const lib = path.join(theme, 'assets/js/lib/search-empty.js');
  return fs.existsSync(lib) ? fs.readFileSync(lib, 'utf8') : '/* lib not present yet (baseline run) */';
})()}</script>
<script type="module">${moduleSource(key === 'faq' ? 'faq.js' : 'help-center.js')}</script>
</body>
</html>`;

// FAQ page needs the `.dg-faq` root the page module queries, plus a search bar
// so the card has something to react to.
const faqBody = `
<div class="dg-faq" data-page="faq">
  <section class="dg-faq-search dg-search-field-area" aria-label="Search">
    <div class="dg-search-field">
      <span class="material-symbols-outlined dg-search-field__icon" aria-hidden="true">search</span>
      <input type="search" id="dg-faq-search" class="dg-search-field__input" placeholder="Search" aria-label="Search" autocomplete="off" />
      <p id="dg-faq-search-status" class="dg-search-field__status" role="status" aria-live="polite"></p>
    </div>
  </section>
  ${pages.faq}
</div>`;

const hcBody = `
<div class="dg-hc" data-page="help-center">
  <section class="dg-hc-search dg-search-field-area" aria-label="Search">
    <div class="dg-search-field">
      <span class="material-symbols-outlined dg-search-field__icon" aria-hidden="true">search</span>
      <input type="search" id="dg-hc-search" class="dg-search-field__input" placeholder="Search" aria-label="Search" autocomplete="off" />
      <p id="dg-hc-search-status" class="dg-search-field__status" role="status" aria-live="polite"></p>
    </div>
  </section>
  ${pages.hc}
</div>`;

fs.writeFileSync(path.join(dir, 'page-faq.html'), shell('faq', faqBody, 'class="dg-faq-root"'));
fs.writeFileSync(path.join(dir, 'page-hc.html'), shell('hc', hcBody, 'class="dg-hc-root" data-page="help-center"'));
console.log('wrote page-faq.html and page-hc.html');

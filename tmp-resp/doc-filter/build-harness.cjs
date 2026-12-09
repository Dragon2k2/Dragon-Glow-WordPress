const fs = require('fs');
const path = require('path');

const root = 'C:/du-an-html/Dragon-Glow-WordPress-main';
const theme = path.join(root, 'wp-content/themes/dragon-glow');
const pages = JSON.parse(
  fs.readFileSync(path.join(root, 'tmp-resp/doc-filter/pages.json'), 'utf8').replace(/^\uFEFF/, '')
);

function css(file) {
  return fs.readFileSync(path.join(theme, 'assets/css', file), 'utf8');
}

const shared = [
  'material-symbols.css',
  'search-field.css',
  'search-clear.css',
  'search-empty.css',
  'doc-filter.css',
];

const perPage = {
  terms: 'terms-of-service.css',
  cookie: 'cookie-policy.css',
  privacy: 'privacy-policy.css',
  a11y: 'accessibility-statement.css',
};

const outDir = path.join(root, 'tmp-resp/doc-filter');
fs.mkdirSync(outDir, { recursive: true });

Object.entries(pages).forEach(([key, page]) => {
  const html = `<!DOCTYPE html>
<html lang="en" class="dg-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  /* Minimal stand-ins for the global layers the component inherits. */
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
    --neutral-warm-100-alpha-95: rgba(250,249,246,0.95);
    --neutral-550: #6e6a68;
    --neutral-400: #d4c2c2;
    --neutral-500: #b9a3a3;
    --a11y-line: #e5e2e1;
    --terms-content-width: 720px;
    --cookie-content-w: 720px;
    --priv-content-width: 720px;
    --a11y-content-w: 720px;
  }
  body{margin:0;background:var(--neutral-warm-100);font-family:system-ui,sans-serif;}
  .dg-search-field__icon,.dg-search-field__icon *{font-family:"Material Symbols Outlined",sans-serif;}
  .material-symbols-outlined{font-family:"Material Symbols Outlined",sans-serif;line-height:1;}
</style>
<style id="tokens">${fs.readFileSync(path.join(theme, 'style.css'), 'utf8')}</style>
${shared.map((f) => `<style data-file="${f}">${css(f)}</style>`).join('\n')}
<style data-file="${perPage[key]}">${css(perPage[key])}</style>
</head>
<body>
<main class="${page.main_class}" id="main-content" data-dg-doc-scope>
  <div class="${page.main_class}-wrap">
    ${page.hero}
    <div class="${page.main_class}-layout">
      ${page.toc}
      <div class="${page.main_class}-content">
        ${page.items}
      </div>
    </div>
  </div>
</main>
<script>${fs.readFileSync(path.join(theme, 'assets/js/lib/search-clear.js'), 'utf8')}</script>
<script>${fs.readFileSync(path.join(theme, 'assets/js/lib/doc-filter.js'), 'utf8')}</script>
</body>
</html>`;

  fs.writeFileSync(path.join(outDir, `page-${key}.html`), html);
  console.log('wrote', `page-${key}.html`, html.length, 'bytes,', page.count, 'sections');
});

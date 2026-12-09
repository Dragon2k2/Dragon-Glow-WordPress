// Verify the per-page empty-state copy rendered by the real templates.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, 'pages.new.json');
const pages = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));

const expected = {
  terms: { mail: 'concierge@dragonglows.page.gd', label: 'Email customer care', needle: 'right clause' },
  cookie: { mail: 'privacy@dragonglows.page.gd', label: 'Email our privacy team', needle: 'cookie question' },
  privacy: { mail: 'privacy@dragonglows.page.gd', label: 'Email our privacy team', needle: 'answer your question directly' },
  a11y: { mail: 'accessibility@dragonglows.page.gd', label: 'Email the accessibility team', needle: 'accessibility team' },
};

let failures = 0;
function check(name, ok, detail) {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail === undefined ? '' : '  →  ' + JSON.stringify(detail)}`);
}

for (const key of Object.keys(expected)) {
  const hero = pages[key].hero;
  const want = expected[key];
  const card = hero.match(/<div id="[^"]*-search-empty"[\s\S]*?<\/div>/);
  check(`${key}: card rendered`, Boolean(card), card ? 'ok' : 'missing');
  if (!card) continue;

  const html = card[0];
  const href = (html.match(/class="dg-search-empty__action" href="([^"]+)"/) || [])[1];
  const label = (html.match(/class="dg-search-empty__action"[^>]*>([^<]+)</) || [])[1];
  const text = (html.match(/class="dg-search-empty__text">([\s\S]*?)<\/p>/) || [])[1];

  // The CTA now opens Gmail compose (see check-gmail-cta.cjs for the full
  // contract); this suite only guards the copy + which inbox it reaches.
  const decodedHref = (href || '').replace(/&amp;/g, '&');
  check(`${key}: reaches its inbox`, decodedHref.includes(`to=${encodeURIComponent(want.mail)}`), href && href.slice(0, 70));
  check(`${key}: label`, label === want.label, label);
  check(`${key}: text names the team`, Boolean(text) && text.includes(want.needle), text && text.slice(0, 70));
  check(`${key}: no shared concierge copy`, !/contact our team/.test(text || ''), text && text.slice(0, 40));
  check(`${key}: card starts hidden (no-JS safety)`, / class="dg-search-empty" hidden/.test(html));
}

// All four texts must differ from one another: that was the whole point.
const texts = Object.keys(expected).map((k) => {
  const m = pages[k].hero.match(/class="dg-search-empty__text">([\s\S]*?)<\/p>/);
  return m ? m[1].trim() : '';
});
check('four distinct sentences', new Set(texts).size === 4, new Set(texts).size);

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);

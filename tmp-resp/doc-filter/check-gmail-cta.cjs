// Verify the empty-state CTA opens Gmail compose in a new tab, on all four
// legal pages, against markup rendered by the real theme templates.
const fs = require('fs');
const path = require('path');

const pages = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'pages.new.json'), 'utf8').replace(/^\uFEFF/, '')
);

const expected = {
  terms: { mail: 'concierge@dragonglows.page.gd', subject: 'Question about the Terms of Service', label: 'Email customer care' },
  cookie: { mail: 'privacy@dragonglows.page.gd', subject: 'Question about the Cookie Policy', label: 'Email our privacy team' },
  privacy: { mail: 'privacy@dragonglows.page.gd', subject: 'Question about the Privacy Policy', label: 'Email our privacy team' },
  a11y: { mail: 'accessibility@dragonglows.page.gd', subject: 'Accessibility feedback', label: 'Email the accessibility team' },
};

let failures = 0;
function check(name, ok, detail) {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail === undefined ? '' : '  →  ' + JSON.stringify(detail)}`);
}

for (const key of Object.keys(expected)) {
  const want = expected[key];
  const m = pages[key].hero.match(/<a class="dg-search-empty__action"[\s\S]*?<\/a>/);
  check(`${key}: action rendered`, Boolean(m));
  if (!m) continue;

  const tag = m[0];
  const attr = (name) => {
    const hit = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
    return hit ? hit[1] : null;
  };

  const href = attr('href') || '';
  // WordPress esc_url() emits `&#038;` for every `&`; some stubs emit `&amp;`.
  // Both decode to the same `&` in the browser — normalise before comparing.
  const decoded = href.replace(/&#0*38;|&amp;/g, '&');

  // 1. It is a Gmail compose URL, not a mailto: handler.
  check(`${key}: no mailto`, !/^mailto:/i.test(decoded), decoded.slice(0, 40));
  check(`${key}: mail.google.com compose`, decoded.startsWith('https://mail.google.com/mail/?view=cm&fs=1&'), decoded.slice(0, 60));

  // 2. Recipient + subject survive escaping and decode back to the exact values.
  let to = null;
  let su = null;
  try {
    const u = new URL(decoded);
    to = u.searchParams.get('to');
    su = u.searchParams.get('su');
  } catch (e) {
    check(`${key}: href parses`, false, String(e));
  }
  check(`${key}: to = ${want.mail}`, to === want.mail, to);
  check(`${key}: su = subject`, su === want.subject, su);

  // 3. Exactly one ampersand escape level: &amp; in the attribute, never double.
  check(`${key}: single escape level`, !/&(?:amp;)?amp;|&amp;?#0*38;/.test(href), (href.match(/&[a-z#0-9]*amp;?/g) || []).slice(0, 3));
  check(`${key}: query separators escaped for HTML`, /&#0*38;|&amp;/.test(href), href.slice(-60));

  // 8. No raw human-readable text leaks the address beside the link.
  check(`${key}: address not printed as text`, !/>[^<]*dragonglows\.page\.gd/.test(tag), 'link text stays the label');

  // 4. New tab with both rel tokens (noreferrer keeps the address out of Referer).
  check(`${key}: target _blank`, attr('target') === '_blank', attr('target'));
  check(`${key}: rel noopener noreferrer`, attr('rel') === 'noopener noreferrer', attr('rel'));

  // 5. Accessible name keeps the visible label as a substring (WCAG 2.5.3) and
  //    announces the new tab.
  const aria = attr('aria-label');
  check(`${key}: aria-label announces new tab`, aria === `${want.label}, opens in a new tab`, aria);
  check(`${key}: visible label still in aria-label`, Boolean(aria) && aria.startsWith(want.label), aria);

  // 6. Visible label unchanged.
  const visible = (tag.match(/aria-label="[^"]*"[^>]*>([^<]+)</) || [])[1];
  check(`${key}: visible label = ${want.label}`, visible === want.label, visible);

  // 7. Card still starts hidden (no-JS safety) and keeps its id.
  check(`${key}: card still hidden at rest`, / class="dg-search-empty" hidden/.test(pages[key].hero));
}

// The address must never appear as a bare mailto: anywhere in that card.
for (const key of Object.keys(expected)) {
  const card = pages[key].hero.match(/<div id="[^"]*-search-empty"[\s\S]*?<\/div>/)[0];
  check(`${key}: no bare email text in card`, !card.includes(expected[key].mail), 'address only inside the compose URL');
}

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);

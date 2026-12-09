// Copy parity across all six empty-state cards.
//
// The complaint this guards against: FAQ and Help Center rendered the same
// component with different copy from the four legal pages. Every card must now
// follow one shape — same headline, same "No answer matches those words. Try
// another search — or …" opening, same CTA shape (Email …, Gmail compose, new
// tab) — while the noun naming the team stays page-specific.
const fs = require('fs');
const path = require('path');

const data = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'all-cards.json'), 'utf8').replace(/^\uFEFF/, '')
);

const PAGES = ['terms', 'cookie', 'privacy', 'accessibility', 'faq', 'help-center'];
const LEGAL = ['terms', 'cookie', 'privacy', 'accessibility'];

let pass = 0;
let fail = 0;
const chk = (name, ok, detail) => {
  if (ok) pass++;
  else {
    fail++;
    console.log(`  FAIL ${name}`);
    if (detail !== undefined) console.log('       got:', JSON.stringify(detail));
  }
};

// 1. Every page rendered.
PAGES.forEach((p) => chk(`${p}: rendered`, !!data[p] && !data[p].error, data[p] && data[p].error));

// 2. One shared shape, verified structurally rather than by exact string.
//    The noun after "No … matches" is deliberately page-specific: the legal
//    documents filter sections, FAQ and Help Center filter answers. Everything
//    around the noun is shared.
const HEADLINE = 'Nothing here, yet';
const OPENING = /^No (section|answer) matches those words\. Try another search — or write to .+$/;
const CLOSING = /(and we will|with your) .*\.$/;
const TEAM_BY_PAGE = {
  terms: 'customer care',
  cookie: 'our privacy team',
  privacy: 'our privacy team',
  accessibility: 'our accessibility team',
  faq: 'the concierge',
  'help-center': 'customer care',
};
const CTA_BY_PAGE = {
  terms: 'Email customer care',
  cookie: 'Email our privacy team',
  privacy: 'Email our privacy team',
  accessibility: 'Email the accessibility team',
  faq: 'Email the concierge',
  'help-center': 'Email customer care',
};

PAGES.forEach((p) => {
  const c = data[p];
  if (!c || c.error) return;

  // Headline is the component default: the card markup carries no title arg,
  // dg_render_search_empty() emits its own.
  chk(`${p}: headline "${HEADLINE}"`, c.markup.includes(`>${HEADLINE}<`), c.markup.slice(0, 200));

  // Same opening shape on all six (noun differs by page, per the decision).
  chk(`${p}: shared opening shape`, OPENING.test(c.text), c.text.slice(0, 100));

  // Page-specific noun, so the sentence still names who answers.
  chk(`${p}: names "${TEAM_BY_PAGE[p]}"`, c.text.includes(TEAM_BY_PAGE[p]), c.text);

  // Sentence ends with a full stop, not a dangling fragment.
  chk(`${p}: ends with a period`, c.text.trim().endsWith('.'), c.text.slice(-40));

  // CTA shape: "Email …" and it goes to Gmail compose, in a new tab.
  chk(`${p}: CTA label "${CTA_BY_PAGE[p]}"`, c.action_label === CTA_BY_PAGE[p], c.action_label);
  chk(`${p}: CTA starts with "Email "`, c.action_label.startsWith('Email '), c.action_label);
  chk(`${p}: CTA is Gmail compose`, c.action_url.startsWith('https://mail.google.com/mail/?view=cm&fs=1&to='), c.action_url);
  chk(`${p}: CTA has subject`, /[?&]su=/.test(c.action_url), c.action_url);
  chk(`${p}: CTA opens in new tab`, c.markup.includes('target="_blank"'), c.markup.match(/target="[^"]*"/));
  chk(`${p}: CTA rel is noopener noreferrer`, c.markup.includes('rel="noopener noreferrer"'), c.markup.match(/rel="[^"]*"/));
  chk(`${p}: CTA has new-tab hint in aria-label`, /aria-label="[^"]*, opens in a new tab"/.test(c.markup), c.markup.match(/aria-label="[^"]*"/));

  // Single-level escaping: no &amp;amp; anywhere in the href.
  chk(`${p}: href escaped once`, !c.markup.includes('&amp;amp;'), c.markup.match(/href="[^"]{0,80}/));

  // Card ships hidden (no-JS never shows a fake "0 results").
  chk(`${p}: ships hidden`, /class="dg-search-empty"[^>]*hidden|hidden[^>]*class="dg-search-empty"/.test(c.markup), c.markup.slice(0, 120));
});

// 3. The invariant part must be byte-identical across all six: the sentence
//    skeleton every reader sees, independent of which noun their page uses.
const segmentOf = (t) => {
  const m = t.match(/^No (?:section|answer) matches those words\. (.*)$/);
  return m ? m[1].replace(/^(Try another search — or write to ).*$/, '$1') : null;
};
const segments = PAGES.map((p) => segmentOf((data[p] && data[p].text) || ''));
chk('sentence skeleton identical on all six', new Set(segments).size === 1 && segments[0] !== null, [...new Set(segments)]);

// 3b. The noun must be the right one for the page kind: legal filters
//     sections, FAQ and Help Center filter answers.
const NOUN_EXPECT = { terms: 'section', cookie: 'section', privacy: 'section', accessibility: 'section', faq: 'answer', 'help-center': 'answer' };
PAGES.forEach((p) => {
  const c = data[p];
  if (!c || c.error) return;
  chk(`${p}: filters "${NOUN_EXPECT[p]}s"`, c.text.startsWith(`No ${NOUN_EXPECT[p]} matches those words.`), c.text.slice(0, 40));
});

// 4. Legal pages must be untouched by this change (they were the baseline).
//    Cookie words its closing differently on purpose ("with your cookie
//    question"), so assert the shared skeleton rather than one literal phrase.
LEGAL.forEach((p) => {
  const c = data[p];
  if (!c || c.error) return;
  chk(`${p}: legal card keeps its own closing clause`, CLOSING.test(c.text), c.text);
});

// 5. Cards must not collapse into one identical string — each still names its
//    own team, otherwise the per-page data would be pointless.
const texts = PAGES.map((p) => (data[p] && data[p].text) || '');
chk('FAQ copy differs from Help Center', data.faq.text !== data['help-center'].text, [data.faq.text, data['help-center'].text]);
chk('FAQ copy differs from legal', !LEGAL.some((p) => data[p].text === data.faq.text), data.faq.text);

console.log(`\n${pass}/${pass + fail} passed`);
if (fail) process.exitCode = 1;

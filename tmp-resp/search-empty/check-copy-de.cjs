// German locale: the FAQ and Help Center empty-state copy must be translated,
// not fall back to English — the four legal pages already were.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const dir = __dirname;
const run = (lang) => {
  const out = execFileSync('php', ['render-all-cards.php'], {
    cwd: dir,
    env: { ...process.env, DG_LANG: lang },
    encoding: 'utf8',
  });
  return JSON.parse(out.replace(/^\uFEFF/, ''));
};

const en = run('en');
const de = run('de');

let pass = 0;
let fail = 0;
const chk = (n, ok, d) => {
  if (ok) pass++;
  else { fail++; console.log(`  FAIL ${n}`); if (d !== undefined) console.log('       got:', JSON.stringify(d)); }
};

const PAGES = ['terms', 'cookie', 'privacy', 'accessibility', 'faq', 'help-center'];

PAGES.forEach((p) => {
  chk(`${p}: text translated`, de[p].text !== en[p].text, { en: en[p].text, de: de[p].text });
  chk(`${p}: CTA translated`, de[p].action_label !== en[p].action_label, { en: en[p].action_label, de: de[p].action_label });
  chk(`${p}: subject translated`, de[p].subject !== en[p].subject, { en: en[p].subject, de: de[p].subject });
  // No English left over in the German strings.
  chk(`${p}: no English bleed in text`, !/matches those words|another search|we will/i.test(de[p].text), de[p].text);
  chk(`${p}: no English bleed in CTA`, !/^Email /.test(de[p].action_label), de[p].action_label);
});

console.log(`\n${pass}/${pass + fail} passed`);
if (fail) process.exitCode = 1;

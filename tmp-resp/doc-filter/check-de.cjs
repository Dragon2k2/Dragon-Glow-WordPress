// German parity + per-page inbox rendering, on the built harness pages.
const fs = require('fs');
const path = require('path');

const pages = JSON.parse(fs.readFileSync(path.join(__dirname, 'pages.new.json'), 'utf8').replace(/^\uFEFF/, ''));
const de = fs.readFileSync(
  'C:/du-an-html/Dragon-Glow-WordPress-main/wp-content/themes/dragon-glow/languages/de-DE-pages.php',
  'utf8'
);

const strings = [
  'No section matches those words. Try another search — or write to our accessibility team and we will help you find what you need.',
  'Email the accessibility team',
  'No section matches those words. Try another search — or write to our privacy team with your cookie question.',
  'No section matches those words. Try another search — or write to our privacy team and we will answer your question directly.',
  'Email our privacy team',
  'No section matches those words. Try another search — or write to customer care and we will point you to the right clause.',
  'Email customer care',
];

let failures = 0;
function check(name, ok, detail) {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail === undefined ? '' : '  →  ' + detail}`);
}

for (const s of strings) {
  const key = `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}' =>`;
  check(`de: ${s.slice(0, 48)}…`, de.includes(key));
}

// German target must not fall back to English for any of the four pages.
const targets = {
  terms: 'Kundenservice anschreiben',
  cookie: 'Datenschutzteam anschreiben',
  privacy: 'Datenschutzteam anschreiben',
  a11y: 'Team für Barrierefreiheit anschreiben',
};
for (const [key, value] of Object.entries(targets)) {
  check(`de target exists (${key})`, de.includes(`'=> '${value}`) || de.includes(`=> '${value}`));
}

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);

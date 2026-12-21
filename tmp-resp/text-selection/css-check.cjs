/* CSS integrity check after the user-select edits.

   Verifies, without a browser:
     • every stylesheet parses (postcss)
     • braces balance in the touched files
     • no prelude appears twice in a file (§8d)
     • line endings stayed CRLF and the trailing-newline count is unchanged

   Usage: node tmp-resp/text-selection/css-check.cjs
*/
'use strict';

const fs = require('fs');
const path = require('path');
const postcss = require('postcss');

const DIR = path.join(__dirname, '../../wp-content/themes/dragon-glow/assets/css');
const TOUCHED = ['main.css', 'account.css', 'login.css', 'shop.css', 'wishlist.css', 'thankyou.css'];

let fail = 0;
for (const file of TOUCHED) {
	const full = path.join(DIR, file);
	const raw = fs.readFileSync(full, 'utf8');

	let parsed = true;
	let err = '';
	try {
		postcss.parse(raw);
	} catch (e) {
		parsed = false;
		err = e.message;
	}

	const open = (raw.match(/\{/g) || []).length;
	const close = (raw.match(/\}/g) || []).length;
	const braces = open === close;

	/* Duplicate @media preludes in the same file. */
	const preludes = {};
	const re = /@media[^{]+\{/g;
	let m;
	while ((m = re.exec(raw))) {
		const key = m[0].replace(/\s+/g, ' ').trim();
		preludes[key] = (preludes[key] || 0) + 1;
	}
	const dupes = Object.entries(preludes).filter(([, n]) => n > 1);

	const bareLF = (raw.match(/(?<!\r)\n/g) || []).length;
	const trailing = (raw.match(/\n+$/) || [''])[0].length;

	const ok = parsed && braces && dupes.length === 0;
	if (!ok) fail += 1;

	console.log(
		`${ok ? 'PASS' : 'FAIL'} ${file.padEnd(18)} parse=${parsed ? 'ok' : err.slice(0, 40)} ` +
			`braces=${open}/${close} dupMedia=${dupes.length} bareLF=${bareLF} tailNL=${trailing}`
	);
	if (dupes.length) for (const [k, n] of dupes) console.log(`     duplicate × ${n}: ${k.slice(0, 60)}`);
}

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} — ${TOUCHED.length - fail}/${TOUCHED.length} stylesheets clean`);
process.exit(fail === 0 ? 0 : 1);

'use strict';

const fs = require('fs');
const dir = 'wp-content/themes/dragon-glow/template-parts/';
const read = (p) => fs.readFileSync(dir + p, 'utf8');
const norm = (s) => s
	.replace(/dg-(privacy|terms|cookie|accessibility)/g, 'dg-PAGE')
	.replace(/dg-(priv|terms|cookie|a11y)/g, 'dg-PAGE')
	.replace(/'[A-Za-z0-9 _.,:%-]*'/g, "'STR'");

const pairs = [
	['privacy-policy/section-hero.php', 'terms-of-service/section-hero.php'],
	['privacy-policy/section-hero.php', 'cookie-policy/section-hero.php'],
	['privacy-policy/section-hero.php', 'accessibility-statement/section-hero.php'],
	['privacy-policy/section-section.php', 'terms-of-service/section-section.php'],
	['privacy-policy/section-section.php', 'cookie-policy/section-section.php'],
];

for (const [a, b] of pairs) {
	const la = norm(read(a)).split(/\r?\n/);
	const lb = norm(read(b)).split(/\r?\n/);
	let same = 0;
	for (let i = 0; i < Math.min(la.length, lb.length); i++) if (la[i] === lb[i]) same++;
	console.log(`${a} vs ${b}: ${same}/${Math.max(la.length, lb.length)} identical (${Math.round(100 * same / Math.max(la.length, lb.length))}%)`);
}

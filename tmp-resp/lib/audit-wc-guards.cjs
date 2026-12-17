/* Audit: which WooCommerce function calls in the theme are UNGUARDED?

   A call is "guarded" when the enclosing function (or an earlier statement in
   it) checks function_exists('is_*') / class_exists('WooCommerce') /
   dg_is_woocommerce_active() before touching a WC function. Unguarded calls
   are the ones that fatal when WooCommerce is deactivated — CLAUDE.md §F
   requires the theme to survive both states.

   Read-only. Run: node tmp-resp/lib/audit-wc-guards.cjs */
'use strict';

const fs = require('fs');
const path = require('path');

const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');

/* WC functions that do not exist when WooCommerce is inactive. Deliberately
   excludes wc_* helpers that ship in WP core, and get_* that are WP-native. */
const WC_FN =
	/\b(is_shop|is_product|is_cart|is_checkout|is_account_page|is_wc_endpoint_url|is_product_category|is_product_tag|is_wc_endpoint_url|WC\(\)|wc_get_|wc_|WC_Product|WC_Order|WC_Cart|WC_Customer|WC_Query)\b/;

/* WP-native functions that merely start with is_ — never a WC dependency. */
const WP_NATIVE = /^(is_page|is_single|is_archive|is_home|is_front_page|is_admin|is_user_logged_in|is_search|is_404|is_category|is_tag|is_tax)\b/;

function walk(dir, acc = []) {
	for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, e.name);
		if (e.isDirectory()) walk(p, acc);
		else if (p.endsWith('.php')) acc.push(p);
	}
	return acc;
}

/* Very small PHP function scanner: records each `function name(...) { ... }`
   block by brace matching. Good enough — this theme has no nested functions. */
function functionsIn(src) {
	const out = [];
	const re = /^function\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/gm;
	let m;
	while ((m = re.exec(src))) {
		const name = m[1];
		const start = m.index;
		const brace = src.indexOf('{', start);
		if (brace < 0) continue;
		let depth = 0;
		let end = brace;
		for (let i = brace; i < src.length; i++) {
			if (src[i] === '{') depth++;
			else if (src[i] === '}') {
				depth--;
				if (depth === 0) {
					end = i;
					break;
				}
			}
		}
		out.push({ name, body: src.slice(start, end + 1), line: src.slice(0, start).split('\n').length });
	}
	return out;
}

const files = walk(THEME);
const findings = [];

for (const file of files) {
	const src = fs.readFileSync(file, 'utf8');
	const rel = path.relative(THEME, file).replace(/\\/g, '/');

	for (const fn of functionsIn(src)) {
		// Collect the WC calls in this function body.
		const calls = [];
		for (const line of fn.body.split('\n')) {
			const trimmed = line.trim();
			if (trimmed.startsWith('*') || trimmed.startsWith('//') || trimmed.startsWith('/*')) continue;
			const hit = trimmed.match(WC_FN);
			if (hit && !WP_NATIVE.test(hit[1])) {
				calls.push({ fn: hit[1], text: trimmed.slice(0, 100) });
			}
		}
		if (!calls.length) continue;

		const guarded =
			/function_exists\s*\(\s*'is_/.test(fn.body) ||
			/function_exists\s*\(\s*"is_/.test(fn.body) ||
			/class_exists\s*\(\s*'WooCommerce'/.test(fn.body) ||
			/dg_is_woocommerce_active\s*\(\s*\)/.test(fn.body) ||
			/function_exists\s*\(\s*'wc_/.test(fn.body);

		if (!guarded) {
			findings.push({ rel, fn: fn.name, line: fn.line, calls: [...new Set(calls.map((c) => c.fn))] });
		}
	}
}

console.log(`Unguarded functions touching WooCommerce: ${findings.length}\n`);
const byFile = new Map();
for (const f of findings) {
	if (!byFile.has(f.rel)) byFile.set(f.rel, []);
	byFile.get(f.rel).push(f);
}
for (const [rel, items] of [...byFile].sort((a, b) => b[1].length - a[1].length)) {
	console.log(`${rel}  (${items.length})`);
	for (const i of items) console.log(`    :${String(i.line).padStart(4)}  ${i.fn}()  ->  ${i.calls.join(', ')}`);
}

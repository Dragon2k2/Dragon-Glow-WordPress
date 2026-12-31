'use strict';
const fs = require('fs');
const p = 'wp-content/themes/dragon-glow/assets/js/cart.js';
const s = fs.readFileSync(p, 'utf8');
const old = [
"            var btn = e.target.closest('.dg-qty-stepper-btn');",
"            if (!btn || btn.disabled) return;",
"",
"            var cartKey = stepper.dataset.cartKey;",
"            var current = parseInt(stepper.dataset.qty, 10) || 1;",
"            var newQty  = btn.classList.contains('dg-qty-decrease') ? current - 1 : current + 1;",
"",
"            if (newQty < 1) { return; }  // Decrement to 0 disabled \u2014 manage removal server-side.",
"",
"            updateQty(stepper, cartKey, newQty);",
"        });",
"    }",
].join('\r\n');
const nw = [
"            var btn = e.target.closest('.dg-qty-stepper-btn');",
"            if (btn && btn.disabled) return;",
"",
"            if (btn) {",
"                var cartKey = stepper.dataset.cartKey;",
"                var current = parseInt(stepper.dataset.qty, 10) || 1;",
"                var newQty  = btn.classList.contains('dg-qty-decrease') ? current - 1 : current + 1;",
"",
"                if (newQty < 1) { return; }  // Decrement to 0 disabled - manage removal server-side.",
"",
"                updateQty(stepper, cartKey, newQty);",
"            } else if (e.target.closest('.dg-qty-value')) {",
"                openQtyInput(stepper);",
"            }",
"        });",
"        document.addEventListener('keydown', function (e) {",
"            if (e.key !== 'Enter' && e.key !== ' ') return;",
'            var value = e.target.closest(\'.dg-qty-value[role="button"]\');',
"            if (!value) return;",
"            var stepper = value.closest('.dg-qty-stepper');",
"            if (!stepper || value.getAttribute('aria-disabled') === 'true') return;",
"            e.preventDefault();",
"            openQtyInput(stepper);",
"        });",
"    }",
].join('\r\n');
if (!s.includes(old)) throw new Error('OLD NOT FOUND');
fs.writeFileSync(p, s.replace(old, nw));
console.log('OK');

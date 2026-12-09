const fs = require('fs');
const vm = require('vm');
const assert = require('node:assert/strict');
const src = fs.readFileSync('wp-content/themes/dragon-glow/assets/js/cart.js', 'utf8');
const start = src.indexOf('    function paintQtyPricing() {');
const end = src.indexOf('    function paintQty(state', start);
for (const including of [false, true]) {
 for (const selected of [[], ['a']]) {
  const values = {};
  const ctx = {
   qtyPricing: { lines: { a: { quantity: 1, subtotal: including ? 110 : 100, total: 110, tax: 10 } }, shipping: 5, shipping_tax: 0.5, including_tax: including },
   getSelectedKeys: () => selected, qtyStates: new Map(),
   document: { getElementById: id => ({ id, querySelector: () => null }) },
   paintMoney: (el, value) => { if (el) values[el.id] = value; }
  };
  vm.createContext(ctx);
  vm.runInContext(src.slice(start, end) + 'paintQtyPricing();', ctx);
  assert.equal(values['dg-cart-shipping'], undefined);
  assert.equal(values['dg-cart-tax'], selected.length ? 10 : 0);
  assert.equal(values['dg-cart-total'], selected.length ? 110 : 0);
 }
}
console.log('PASS: cart shipping placeholder untouched, shipping and its tax excluded, inclusive/exclusive prices, empty selection zero.');

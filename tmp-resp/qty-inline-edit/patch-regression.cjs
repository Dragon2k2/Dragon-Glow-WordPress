'use strict';
const fs = require('fs');
const p = 'tmp-resp/verify-cart-quantity.cjs';
let s = fs.readFileSync(p, 'utf8');
const before = s.split('\n')[40];
s = s.replace(before, "            await page.locator('#dg-row-key .dg-qty-value').click();\n            await page.keyboard.press('Escape'); // close the inline editor, keep selection\n            assert.equal(await page.locator('#dg-row-key .dg-qty-input').count(), 0);");
fs.writeFileSync(p, s);
console.log('BEFORE:', before);

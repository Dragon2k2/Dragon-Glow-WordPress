'use strict';
const fs = require('fs');
const p = 'tmp-resp/qty-inline-edit/verify.cjs';
let s = fs.readFileSync(p, 'utf8');
const before = s.split('\n')[75];
s = s.replace(before, "    if (committed.inputGone === false || committed.qty !== '5' || committed.decreaseDisabled !== false || !committed.linePrice) throw new Error('Enter commit failed');");
fs.writeFileSync(p, s);
console.log('BEFORE:', before);

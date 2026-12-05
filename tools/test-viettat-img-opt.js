#!/usr/bin/env node
// Test: anh viet tat giu duoc truong o (thuoc Noi dung thu may) khi doc/luu o GAS.
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
function grab(n) { const i = src.indexOf('function ' + n + '('); const j = src.indexOf('\n}', i); return src.slice(i, j + 2); }
const ctx = { VIETTAT_MAX_IMAGES: 50, VIETTAT_MAX_AUDIOS: 10 }; vm.createContext(ctx);
vm.runInContext(grab('_vtWithOpt_') + grab('_vtImgsFromCell_'), ctx);
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const id = (c) => c.repeat(20);
const r = ctx._vtImgsFromCell_(JSON.stringify([{ id: id('a'), name: 'a' }, { id: id('b'), name: 'b', o: 1 }, { id: id('c'), o: 99 }, { id: id('d'), o: 'x' }]));
ok(!('o' in r[0]), 'anh cu khong co o');
ok(r[1].o === 1, 'giu o = 1');
ok(!('o' in r[2]) && !('o' in r[3]), 'o sai bi bo');
ok((src.match(/_vtWithOpt_\(/g) || []).length >= 5, 'luu cung di qua _vtWithOpt_');
process.exit(bad ? 1 : 0);

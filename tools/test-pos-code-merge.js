#!/usr/bin/env node
// Test: cung SP nhung ma lech dau cach ("LMVM -10K" vs "LMVM-10K") phai GOP, giu don MOI NHAT (5.550k), khong hien gia cu 5.950k. Chay: node tools/test-pos-code-merge.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, RegExp,
  Logger: { log() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, putAll() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) }, Utilities: { getUuid: () => 'x' } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
const V = 'TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10';
const row = (d, code, gia) => { const r = new Array(20).fill(''); r[1] = d; r[8] = V; r[9] = code; r[10] = '1'; r[14] = 'Đã nhận'; r[18] = gia; return r; };
let res = ctx._posLastPricesFromRows_([row('01/12/2026', 'LMVM-10K', '5950000'), row('09/12/2026', 'LMVM -10K', '5550000 ')], {});
ok(res.length === 1 && res[0].p === 5550000, 'ma lech dau cach phai gop va lay gia don moi nhat 5.550k (' + JSON.stringify(res) + ')');
res = ctx._posLastPricesFromRows_([row('09/12/2026', 'LMVM -10K', '5550000'), row('01/12/2026', 'LMVM-10K', '5950000')], {});
ok(res.length === 1 && res[0].p === 5550000, 'don cu nam sau trong sheet van khong de len don moi');
res = ctx._posLastPricesFromRows_([row('09/12/2026', 'LMVM-10K', '5550000'), row('09/12/2026', 'LMVM-12K', '5950000')], {});
ok(res.length === 2, 'ma khac that su (10K/12K) van la 2 dong');
console.log('POS CODE MERGE TESTS PASSED');

#!/usr/bin/env node
// Test: don "Bao hanh" (cot H) khong duoc lam gia SP. Du lieu that 10/12/2026: LMVM -10K 5.950k nguon Bao hanh de len don ban 5.550k. Chay: node tools/test-pos-warranty-skip.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, RegExp,
  Logger: { log() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, putAll() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) }, Utilities: { getUuid: () => 'x' } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
const V = 'TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10';
const row = (d, nguon, gia) => { const r = new Array(20).fill(''); r[1] = d; r[7] = nguon; r[8] = V; r[9] = 'LMVM -10K'; r[10] = '1'; r[11] = gia; r[14] = 'Đã nhận'; r[18] = gia; return r; };
let res = ctx._posLastPricesFromRows_([row('09/12/2026', 'Quầy Hào Nam', '5550000'), row('10/12/2026', 'Bảo hành', '5950000')], {});
ok(res.length === 1 && res[0].p === 5550000, 'don Bao hanh 10/12 (5.950k) khong de len don ban 5.550k: ' + JSON.stringify(res));
res = ctx._posLastPricesFromRows_([row('10/12/2026', 'Bảo hành', '5950000')], {});
ok(res.length === 0, 'chi co don bao hanh -> khong co gia');
ok(ctx._posIsWarrantySource_('Bảo hành') && ctx._posIsWarrantySource_('BAO HANH') && !ctx._posIsWarrantySource_('Page HT3') && !ctx._posIsWarrantySource_(''), 'nhan dien nguon bao hanh');
console.log('POS WARRANTY SKIP TESTS PASSED');

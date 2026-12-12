#!/usr/bin/env node
// Test: SL bi Sheets doi thanh NGAY (2001-01-01 = "1 ,1 ,1") van doc duoc don gia cot S. Du lieu that Duyen gui 12/12/2026. Chay: node tools/test-pos-qty-date.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, RegExp,
  Logger: { log() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, putAll() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) }, Utilities: { getUuid: () => 'x' } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
const row = (d, names, codes, qty, gia) => { const r = new Array(20).fill(''); r[1] = d; r[8] = names; r[9] = codes; r[10] = qty; r[14] = 'Đã nhận'; r[18] = gia; return r; };
const V = 'TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10';
let res = ctx._posLastPricesFromRows_([row('09/12/2026', V + ' ,COMBO TAM LỘC ,HƯƠNG TRẦM', 'LMVM -10K ;CB-TL ;HUONG-TRAM', new Date('2001-01-01T00:00:00.000Z'), '5550000 ;0 ;0')], {});
ok(res.length === 1 && res[0].p === 5550000, 'SL dang ngay 2001-01-01 van ra 5.550k: ' + JSON.stringify(res));
res = ctx._posLastPricesFromRows_([row('26/11/2026', 'TRANG SỨC NHẪN VÔ CỰC MẪU SỐ 10 ,COMBO TAM LỘC ,' + V, 'NNYN-10K ;CB-TL ;LMVM -10K', new Date('2001-02-01T00:00:00.000Z'), '5350000 ;0 ;5550000')], {});
ok(res.filter(e => /VIÊN MÃN/.test(e.n))[0].p === 5550000, 'SL ngay 2001-02-01 (3 SP) van doc duoc');
ok(ctx._posQtyText_('1 ,1') === '1 ,1' && ctx._posQtyText_(2) === 2, 'SL thuong khong doi');
console.log('POS QTY DATE TESTS PASSED');

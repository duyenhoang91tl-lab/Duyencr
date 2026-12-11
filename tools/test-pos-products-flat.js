#!/usr/bin/env node
// Test GAS action posProductsFlat: danh sach SP + gia don POS gan nhat (SP nguon) cho o chon san pham cua Tao don.
// Chay: node tools/test-pos-products-flat.js -> "ALL POS-PRODUCTS-FLAT TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent,
  Logger: { log() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, putAll() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
  Utilities: { getUuid: () => 'x' } };
vm.createContext(ctx);
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
const row = (o) => { const r = new Array(20).fill(''); r[1] = o.d; r[8] = o.names; r[9] = o.codes || ''; r[10] = o.qty; r[14] = o.st || ''; r[19] = o.gia; return r; };
let vals = [
  row({ d: '05/12/2026', names: 'TRANG SỨC NHẪN 4 LÁ MẪU SỐ 10', codes: 'N4L10', qty: '1', gia: '5.550.000' }),
  row({ d: '10/12/2026', names: 'TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10', codes: 'LMVM10', qty: '1', gia: '5.550.000' }),
  row({ d: '11/12/2026', names: 'TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10', codes: 'LMVM10', qty: '1', gia: '5.600.000' }),
  row({ d: '12/12/2026', names: 'SP HUY', codes: 'H', qty: '1', st: 'Hủy đơn', gia: '1.000.000' }),
];
ctx.getDTSS_ = () => ({ getSheetByName: n => (n === 'dữ liệu đơn' ? { getLastRow: () => vals.length + 1, getMaxColumns: () => 30, getRange: (rr, c, nr, nc) => ({ getValues: () => vals.slice(rr - 2, rr - 2 + nr).map(x => x.slice(0, nc)) }) } : null) });
let r = ctx.posProductsFlat_();
ok(r.ok && r.total === 2 && r.items.length === 2, 'gom 2 SP (don huy bo, trung ten+ma gop 1)');
ok(r.items[0].n === 'TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10' && r.items[0].p === 5600000 && r.items[0].c === 'LMVM10' && r.items[0].d === '2026-12-11', 'gia = don MOI NHAT (5.600.000), moi nhat dung dau danh sach');
ok(r.items[1].n.indexOf('NHẪN 4 LÁ') > 0 && r.items[1].p === 5550000, 'nhan 4 la 5.550.000');
ok(/action === 'posProductsFlat'\) return jsonOut_\(posProductsFlat_\(\)\)/.test(src), 'doGet co action posProductsFlat');
vals = []; r = ctx.posProductsFlat_(); ok(r.ok && r.items.length === 0, 'sheet rong -> danh sach rong');
ctx.getDTSS_ = () => { throw new Error('boom'); };
r = ctx.posProductsFlat_(); ok(r.ok === false && /boom/.test(r.error), 'loi doc -> ok:false co ly do');
console.log('ALL POS-PRODUCTS-FLAT TESTS PASSED');

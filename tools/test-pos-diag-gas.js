#!/usr/bin/env node
// Test GAS action posDiag: bao ly do tung dong chua tu khoa bi bo/giu. Chay: node tools/test-pos-diag-gas.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent,
  Logger: { log() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, putAll() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) }, Utilities: { getUuid: () => 'x' } };
vm.createContext(ctx);
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
const row = o => { const r = new Array(20).fill(''); r[1] = o.d; r[8] = o.names; r[9] = o.codes || ''; r[10] = o.qty; r[14] = o.st || ''; r[18] = o.gia; return r; };
const vals = [
  row({ d: '10/12/2026', names: 'TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10', qty: '1', gia: '5.550.000' }),
  row({ d: '10/12/2026', names: 'LẮC VIÊN MÃN', qty: '1', gia: '5.550k' }),
  row({ d: '10/12/2026', names: 'LẮC VIÊN MÃN', qty: '1', st: 'Hủy đơn', gia: '5.550.000' }),
  row({ d: '10/12/2026', names: 'LẮC VIÊN MÃN, NHẪN 4 LÁ', qty: '1,1', gia: '5.550.000' }),
  row({ d: '10/12/2026', names: 'NHẪN KHÁC', qty: '1', gia: '1.000.000' }),
];
ctx.getDTSS_ = () => ({ getSheetByName: n => (n === 'dữ liệu đơn' ? { getLastRow: () => vals.length + 1, getMaxColumns: () => 30, getRange: (rr, c, nr) => ({ getValues: () => vals.slice(rr - 2, rr - 2 + nr) }) } : null) });
let r = ctx.posDiag_('viên mãn');
r.matches.reverse();   // posDiag nay xep MOI NHAT truoc (cung ngay: hang duoi truoc) -> dao lai de doi chieu theo thu tu hang
ok(r.ok && r.matchCount === 4 && r.matches.length === 4, '4 dong chua tu khoa (dong NHAN KHAC khong)');
ok(/^OK/.test(r.matches[0].result), 'dong dung dinh dang -> OK');
ok(/don gia cot S/.test(r.matches[1].result), 'don gia "5.550k" -> bao khong doc duoc cot T');
ok(/trang thai/.test(r.matches[2].result), 'don huy -> bao trang thai bi loai');
ok(/so gia/.test(r.matches[3].result) || /don gia cot S/.test(r.matches[3].result), 'lech so SP/so gia -> bao ly do');
ok(ctx.posDiag_('').ok === false, 'thieu q -> loi');
ok(/action === 'posDiag'\) return jsonOut_\(posDiag_\(/.test(src), 'doGet co action posDiag');
console.log('ALL POS-DIAG-GAS TESTS PASSED');

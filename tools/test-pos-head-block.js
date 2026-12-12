#!/usr/bin/env node
// Test: khoi don o DAU sheet (hang 2..) cung duoc quet, khong chi 8000 dong cuoi. Chay: node tools/test-pos-head-block.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, RegExp,
  Logger: { log() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, putAll() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) }, Utilities: { getUuid: () => 'x' } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
const V = 'TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10', N = 20000;
const blank = () => new Array(20).fill('');
const vals = []; for (let i = 0; i < N; i++) vals.push(blank());
vals[0] = Object.assign(blank(), { 1: '09/12/2026', 8: V, 9: 'LMVM -10K', 10: '1', 14: 'Đã nhận', 18: '5550000' });          // hang 2 (khoi dau)
vals[N - 1] = Object.assign(blank(), { 1: '01/12/2026', 8: V, 9: 'LMVM -10K', 10: '1', 14: 'Đã nhận', 18: '5950000' });     // cuoi sheet, don CU hon
vals[5000] = Object.assign(blank(), { 1: '15/06/2026', 8: 'NHẪN TỲ HƯU AQUA SIZE 2', 9: 'AQ2', 10: '1', 14: 'Đã nhận', 18: '8950000' });   // khoi GIUA sheet
ctx.getDTSS_ = () => ({ getSheetByName: n => (n === 'dữ liệu đơn' ? { getLastRow: () => N + 1, getMaxColumns: () => 30, getRange: (rr, c, nr) => ({ getValues: () => vals.slice(rr - 2, rr - 2 + nr) }) } : null) });
const list = ctx.readPosLastPrices_(false);
ok(list.some(x => x.c === 'AQ2' && x.p === 8950000), 'mau o GIUA sheet cung phai co');
ok(list.length === 2 && list.find(x => x.c !== 'AQ2').p === 5550000, 'khoi dau (09/12, 5.550k) phai thang don cu o cuoi (5.950k): ' + JSON.stringify(list));
const dg = ctx.posDiag_('vien man');
ok(dg.matches[0].date === '2026-12-09', 'posDiag liet ke dong moi nhat truoc');
// dong o KHOI GIUA sheet (truoc day ngoai ca 3000 dong dau lan 8000 dong cuoi) cung phai ra
vals[5000] = Object.assign(blank(), { 1: '05/10/2026', 8: 'TRANG SỨC NHẪN HỒ LY BABY SAPHIA SIZE 1', 9: 'HL-SA-1', 10: '1', 14: 'Đã nhận', 18: '7750000' });
ok(ctx.readPosLastPrices_(false).some(e => e.c === 'HL-SA-1' && e.p === 7750000), 'dong o khoi giua sheet phai duoc quet');
console.log('POS HEAD BLOCK TESTS PASSED');

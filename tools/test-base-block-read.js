#!/usr/bin/env node
// Test: _readBaseRowsByCounterCodes_ doc Base bang 1 KHOI cot (1 lan getRange) thay vi 7-8 lan getRange tung cot — KET QUA GIONG HET cach cu, it lan goi Sheets hon.
// NGUYEN NHAN GOC viec toi uu: xemThoiGianBaoCaoB 30/11: doc Base de ghep = 7,3 s / 19 s (moi cot 1 lan goi Sheets).
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
function load(src) {
  const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), Logger: { log() {} }, console };
  vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'gas_v13.js' }); return ctx;
}
const NEW = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
// ban cu = thay phan doc khoi bang col_ cu (de so sanh khong phu thuoc git)
const OLDFN = NEW.replace(/var needCols_ = [\s\S]*?\n  function col_\(ci\) \{[\s\S]*?\n  \}   \/\/ KPI Sale[^\n]*\n/, "function col_(ci) { return _rptMemo_('dtcol:' + ci + ':' + n, function () { return sh.getRange(2, ci + 1, n, 1).getValues(); }); }\n");
ok(OLDFN !== NEW, 'dung duoc ban doc tung cot de so sanh');
const W = 21, N = 40;
function makeData(ctx) {
  const codes = vm.runInContext("_extractCounterCodes_('17T11/2026 va 18T11/2026')", ctx);
  const rows = [];
  for (let i = 0; i < N; i++) { const r = new Array(W).fill(''); r[0] = '2026-11-' + String(1 + (i % 28)).padStart(2, '0'); r[1] = 'Nguoi' + (i % 3); r[7] = i % 5 ? 'Thanh cong' : 'Huy'; r[12] = 'Kenh' + (i % 4); r[13] = 'Sale' + (i % 6); r[14] = 'SP' + i; r[17] = 1000 * (i + 1); r[20 - 0] = (i % 4 === 0) ? (i % 8 === 0 ? '17T11/2026' : '18T11/2026') : ''; rows.push(r); }
  return { rows, codes };
}
function run(src, mode) {
  const ctx = load(src); const { rows, codes } = makeData(ctx); let calls = 0;
  const sh = { getLastRow: () => N + 1, getLastColumn: () => W, getMaxColumns: () => W,
    getRange: (r, c, nr, nc) => ({ getValues: () => { calls++; if (mode === 'blockFails' && nc > 1) throw new Error('boom'); return rows.slice(r - 2, r - 2 + nr).map(x => x.slice(c - 1, c - 1 + nc)); } }) };
  vm.runInContext('var __sh;', ctx); ctx.__sh = sh;
  vm.runInContext("getDTSS_ = function() { return { getSheetByName: function() { return __sh; } }; }; _detectBaseCounterCol_ = function() { return 20; };", ctx);
  const wanted = {}; codes.forEach(c => { wanted[vm.runInContext('_normCounterCode_', ctx)(c)] = true; });
  vm.runInContext('_RPT_MEMO_ = ' + (mode === 'memo' ? 'Object.create(null)' : 'null') + ';', ctx);
  ctx.__w = wanted;
  const res = JSON.parse(vm.runInContext('JSON.stringify(_readBaseRowsByCounterCodes_(__w, true))', ctx));
  return { res, calls };
}
const o = run(OLDFN, 'plain'), nw = run(NEW, 'plain');
ok(Object.keys(o.res.exact).length > 0, 'du lieu test co don khop (de so sanh co nghia)');
ok(JSON.stringify(o.res) === JSON.stringify(nw.res), 'ket qua doc khoi GIONG HET doc tung cot');
ok(o.calls >= 6 && nw.calls === 1, 'so lan goi Sheets: cu ' + o.calls + ' -> moi ' + nw.calls);
const nm = run(NEW, 'memo'); ok(JSON.stringify(nm.res) === JSON.stringify(o.res) && nm.calls === 1, 'chay voi memo van dung');
const nf = run(NEW, 'blockFails'); ok(JSON.stringify(nf.res) === JSON.stringify(o.res), 'khoi loi -> roi ve doc tung cot, van dung ket qua');
// runner do thoi gian: khong loi khi khong co phong kinh doanh
console.log('ALL BASE-BLOCK-READ TESTS PASSED (goi Sheets ' + o.calls + ' -> ' + nw.calls + ')');

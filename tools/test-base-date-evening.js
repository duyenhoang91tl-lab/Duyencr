#!/usr/bin/env node
// Test: ngay tao don Base doc theo MA bo dem phai la ngay tuong (VN), khong bi day sang ngay hom sau voi don tao 17:00-24:00.
// NGUYEN NHAN GOC (Duyen 2026-12-02, don 1179T11 Base 30/11 23:21 hien 01/12 06:21): o Date DT TONG mang gio tuong o cac thanh phan UTC;
// _readBaseRowsByCounterCodes_ tra Date tho -> parseVNDate_/_vnYmd_ cong them +7h.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } else console.log('ok   ' + m); };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const SRC = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
function run(src, cells) {
  const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), Logger: { log() {} }, console };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  const W = 21, rows = cells.map(c => { const r = new Array(W).fill(''); r[vm.runInContext('DT_COL_NGAYTAO', ctx)] = c; r[vm.runInContext('DT_COL_TRANGTHAI', ctx)] = 'Đang xử lý'; r[vm.runInContext('DT_COL_SALEBAN', ctx)] = 'anhtrinh1995'; r[vm.runInContext('DT_COL_GIATRIDON', ctx)] = 2250000; r[20] = '1179T11/2026'; return r; });
  const sh = { getLastRow: () => rows.length + 1, getLastColumn: () => W, getMaxColumns: () => W, getRange: (r, c, nr, nc) => ({ getValues: () => rows.slice(r - 2, r - 2 + nr).map(x => x.slice(c - 1, c - 1 + nc)) }) };
  ctx.__sh = sh;
  vm.runInContext("getDTSS_ = function() { return { getSheetByName: function() { return __sh; } }; }; _detectBaseCounterCol_ = function() { return 20; }; _RPT_MEMO_ = null;", ctx);
  ctx.__w = {}; ctx.__w[vm.runInContext("_normCounterCode_('1179T11/2026')", ctx)] = true;
  const res = vm.runInContext('_readBaseRowsByCounterCodes_(__w, false)', ctx);
  const row = Object.values(res.exact)[0][0];
  const ymd = vm.runInContext('(function(v){ var d = parseVNDate_(v); return d ? _vnYmd_(d) : ""; })', ctx)(row.ngayTao);
  return { ngayTao: row.ngayTao, ymd };
}
const cell = (y, mo, d, h, mi) => new Date(Date.UTC(y, mo - 1, d, h, mi));   // gio tuong nam o thanh phan UTC (nhu Sheet DT TONG)
let r = run(SRC, [cell(2026, 11, 30, 23, 21)]);
ok(r.ngayTao === '30/11/2026 23:21', 'Base 30/11 23:21 hien dung 30/11/2026 23:21 (khong phai 01/12 06:21): ' + r.ngayTao);
ok(r.ymd === '2026-11-30', 'ngay Base de tinh doanh thu ngay = 2026-11-30: ' + r.ymd);
r = run(SRC, [cell(2026, 11, 30, 9, 5)]); ok(r.ymd === '2026-11-30', 'don sang 09:05 van dung ngay');
r = run(SRC, [cell(2026, 12, 31, 17, 0)]); ok(r.ymd === '2026-12-31', 'moc 17:00 (truoc day bi day sang hom sau) dung ngay, ke ca cuoi nam');
r = run(SRC, ['30/11/2026 23:21']); ok(r.ymd === '2026-11-30', 'o la chuoi dd/MM/yyyy HH:mm van dung');
// mutation: tra Date tho nhu cu -> test PHAI do
const MUT = SRC.replace('ngayTao: _dtCellToVnStr_(cNgay[i][0]),', 'ngayTao: cNgay[i][0],');
ok(MUT !== SRC, 'dung duoc ban mutation');
const m = run(MUT, [cell(2026, 11, 30, 23, 21)]);
ok(m.ymd === '2026-12-01', 'MUTATION (Date tho) tai hien dung loi cu 01/12 => test bat duoc');
console.log('\nALL PASS');

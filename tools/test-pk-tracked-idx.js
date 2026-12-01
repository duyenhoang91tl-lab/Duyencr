#!/usr/bin/env node
// Test: _pkTrackedDatesByPageAndSale_ dung danh sach rut gon khi _identityMemoOn_ (Thuong doi) cho KET QUA + THU TU KHOA y het cach quet cu; mac dinh (tat) van quet cu.
// NGUYEN NHAN GOC: xemThoiGianTyLeChot 1/12: pkTracked 1,1-1,7 s MOI ky (quet lai het dong PancakeStats), Thuong doi tinh 6 ky.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), Logger: { log() {} }, console };
vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
// du lieu gia: 6000 dong, nhieu trung, nhieu page/nhan vien, 1 nhan vien khong co trong map, ten khac hoa thuong
const rows = []; let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
const staff = ['Anna FB', 'binh fb', 'Cuong FB', 'Khong Map', 'Dung FB'];
for (let i = 0; i < 6000; i++) rows.push(['2026-11-' + String(1 + rnd(30)).padStart(2, '0'), 'P' + rnd(5), 0, staff[rnd(staff.length)]]);
ctx.__rows = rows;
vm.runInContext(`
  var __cnt = 0;
  _pkStatsRowsMemo_ = function() { return __rows; };
  readPancakeMapCI_ = function() { return { map: { 'Anna FB': 'Anna|Anna2', 'Cuong FB': 'Cuong' }, mapCI: { 'binh fb': 'Binh', 'dung fb': ' Dung | ' } }; };
  normOrderDate_ = function(x) { __cnt++; return String(x); };
`, ctx);
const call = (f, t) => JSON.stringify(vm.runInContext("_pkTrackedDatesByPageAndSale_(" + JSON.stringify(f) + ", " + JSON.stringify(t) + ")", ctx));
const ranges = [['2026-11-01', '2026-11-30'], ['2026-11-01', '2026-11-07'], ['2026-11-08', '2026-11-14'], ['2026-11-25', '2026-11-30'], ['', ''], ['2026-11-15', ''], ['', '2026-11-10'], ['2026-12-01', '2026-12-31']];
vm.runInContext('_identityMemoOn_ = false; _pkTrIdx_ = null;', ctx);
const oldRes = ranges.map(r => call(r[0], r[1]));
vm.runInContext('__cnt = 0;', ctx); call('2026-11-01', '2026-11-07');
ok(vm.runInContext('__cnt', ctx) === 6000, 'mac dinh TAT: quet cu (moi dong 1 lan normOrderDate_)');
vm.runInContext('_identityMemoOn_ = true; _pkTrIdx_ = null; __cnt = 0;', ctx);
const newRes = ranges.map(r => call(r[0], r[1]));
ok(JSON.stringify(newRes) === JSON.stringify(oldRes), 'KET QUA + THU TU KHOA y het cach cu o ' + ranges.length + ' khoang ngay');
ok(vm.runInContext('__cnt', ctx) === 6000, 'bat: chi chuan hoa ngay 1 LAN cho ca ' + ranges.length + ' ky (thuc te ' + vm.runInContext('__cnt', ctx) + ')');
ok(JSON.parse(newRes[0]).datesBySale['Khong Map'] && JSON.parse(newRes[0]).datesBySale['Anna2'] && JSON.parse(newRes[0]).datesBySale['Binh'] && JSON.parse(newRes[0]).datesBySale['Dung'], 'ten chua khop map giu ten Pancake; tach nhieu sale; tra map khong phan biet hoa thuong; cat khoang trang');
ok(/function _aliasSrcMemoClear_\(\) \{ _aliasSrcMemo_ = null; _identityMemo_ = null; _pkTrIdx_ = null; \}/.test(src) && /finally \{ _identityMemoOn_ = false; _identityMemo_ = null; _pkTrIdx_ = null; \}/.test(src), 'xoa danh sach rut gon cung luc xoa nho danh tinh / sau Thuong doi');
// doi du lieu (mang khac) -> dung lai danh sach
ctx.__rows = rows.slice(0, 100); vm.runInContext("_pkStatsRowsMemo_ = function() { return __rows; };", ctx);
const small = call('2026-11-01', '2026-11-30');
vm.runInContext('_identityMemoOn_ = false;', ctx); ok(small === call('2026-11-01', '2026-11-30'), 'doi mang du lieu -> danh sach rut gon dung lai, ket qua y het cach cu');
console.log('ALL PK-TRACKED-IDX TESTS PASSED');

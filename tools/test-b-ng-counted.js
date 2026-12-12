#!/usr/bin/env node
// Duyen 2026-12-10: Bao cao B PHAI tinh doanh thu don KENH NGUON (ma bo dem/ghi chu bat dau "NG", nguon don "Nguon") — ke ca khi ma NG CHUA co tren Base.
// (Base "don cac kenh" khong chua ma NG nen Bao cao A khong co don NG; B doc Pos nen CO.) Test khoa hanh vi: chay buildSalesReportB_ THAT voi du lieu gia.
// Chay: node tools/test-b-ng-counted.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const J = x => JSON.parse(JSON.stringify(x));
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), DocumentApp: svc(), ContentService: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console };
vm.createContext(ctx); vm.runInContext(R('gas_v13.js'), ctx, { filename: 'gas_v13.js' });
vm.runInContext(`
  var __rows = [], __don = [];
  readDTTong_ = function() { return __rows; }; readDonChiTiet_ = function() { return __don; }; _mergeTachDon_ = function(r) { return r; };
  getSetting_ = function() { return null; };
  readPancakePageMap_ = function() { return {}; }; readPancakePageMapByName_ = function() { return {}; }; readPancakeMap_ = function() { return {}; };
  _pkStatsRowsMemo_ = function() { return []; }; _pkTrackedDatesByPageAndSale_ = function() { return { datesByPage: {}, datesBySale: {} }; };
  buildPancakeReport_ = function() { return { byCS: [], byPage: [] }; }; _pancakeKnownSaleNameSet_ = function() { return {}; };
  _expandSaleFilterWithPancakeAliases_ = function(a) { return a; };
  readTeams_ = function() { return []; }; readMktTeams_ = function() { return []; }; readUsers_ = function() { return []; };
  _mktKenhWeights_ = function() { return {}; }; readKPITargets_ = function() { return {}; }; readSaleDirectory_ = function() { return { list: [] }; };
  _loadAcctSplit_ = function() { return { rows: [], byCode: {}, byCodeNoYear: {}, err: '' }; };
`, ctx);
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('OK   ' + m); };
const don = (ghi, sale, val, nguon, phone, st) => ({ ngayTaoDon: '02/10/2026', trangThai: st || 'Hoàn thành', theSale: sale, soDienThoai: phone, nguonDon: nguon, giaTri: val, giaTriSauGiam: val, sanPham: 'Nhẫn', maSanPham: 'N1', soLuong: '1', khachHang: 'K', cod: 0, marketer: '', ghiChu: ghi, tienTraTruoc: 0 });
const run = (don_, rows) => { ctx.__don = don_; ctx.__rows = rows || []; return J(vm.runInContext('buildSalesReportB_({ dateFrom: "2026-10-01", dateTo: "2026-10-31" })', ctx)); };
const g = (B, n) => Math.round((B.bySale.find(r => r.name === n) || {}).giaTri || 0);
const nguon = (B, n) => (B.byNguon.find(r => r.name === n) || {});

// 1) don NG-only chua co tren Base + don thuong: tinh DU vao tong, theo Sale, theo Nguon don
let B = run([don('NG139T10/2026', 'saleA', 5000000, 'Nguồn', '0900000011'), don('NG2T10/2026', 'saleA', 2000000, 'Nguồn', '0900000013'), don('', 'saleB', 3000000, 'Facebook', '0900000012')]);
ok(B.totalGiaTri === 10000000 && B.totalOrders === 3, 'tong doanh thu B GOM don NG (5tr + 2tr) + don thuong 3tr = 10tr, 3 don: ' + B.totalGiaTri + '/' + B.totalOrders);
ok(g(B, 'saleA') === 7000000 && g(B, 'saleB') === 3000000, 'doanh thu theo Sale: saleA (2 don NG) = 7tr, saleB = 3tr');
ok(nguon(B, 'Nguồn').giaTri === 7000000 && nguon(B, 'Nguồn').orders === 2, 'theo Nguon don: "Nguon" = 7tr / 2 don');
ok(B.ghep.ngChuaCapNhatCount === 2 && B.ghep.khongKhopCount === 0, 'don NG chua co Base chi dem "ngChuaCapNhat", KHONG bao loi khongKhop');

// 2) don NG da huy/hoan van bi loai nhu moi don khac (khong tinh doanh thu)
B = run([don('NG5T10/2026', 'saleA', 4000000, 'Nguồn', '0900000021', 'Đã hoàn'), don('NG6T10/2026', 'saleA', 1000000, 'Nguồn', '0900000022')]);
ok(B.totalGiaTri === 1000000 && B.totalOrders === 1, 'don NG "Da hoan" bi loai nhu don khac, don NG con lai van tinh: ' + B.totalGiaTri);

// 3) don ghep thuong + NG (NG chua co Base) van tinh theo gia Pos (khong mat 1 phan)
B = run([don('1326T10/2026 + NG139T10/2026', 'saleA', 11300000, 'Nguồn', '0900000031')]);
ok(B.totalGiaTri === 11300000 && B.totalOrders === 1, 'don ghep thuong + NG van tinh du gia Pos 11,3tr (khong mat phan NG): ' + B.totalGiaTri);

console.log(fails ? '\nFAILED ' + fails : '\nALL B-NG-COUNTED TESTS PASSED'); process.exit(fails ? 1 : 0);

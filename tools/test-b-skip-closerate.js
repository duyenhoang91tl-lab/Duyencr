#!/usr/bin/env node
// Test nhanh skipCloseRate cua Bao cao B: that su KHONG doc Pancake (truoc day van goi _srCloseRateSections_([],..) => van doc ~4,2 s, do 01/12).
// Chay: node tools/test-b-skip-closerate.js -> "ALL B-SKIP-CLOSERATE TESTS PASSED". Khong dung mang/sheet that.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), DocumentApp: svc(), ContentService: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console };
vm.createContext(ctx);
vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
// 1) Ban rong CUNG HINH voi ket qua that cua _srCloseRateSections_([]) khi chua co du lieu Pancake (nen caller doc truong nao cung khong vo)
vm.runInContext(`_pkTrackedDatesByPageAndSale_ = function() { return { datesByPage: {}, datesBySale: {} }; }; readPancakePageMap_ = function() { return {}; };`, ctx);
const real = JSON.parse(vm.runInContext("JSON.stringify(_srCloseRateSections_([], { dateFrom: '2026-11-01', dateTo: '2026-11-30' }))", ctx));
const empty = JSON.parse(vm.runInContext('JSON.stringify(_srCloseRateSectionsEmpty_())', ctx));
ok(JSON.stringify(real) === JSON.stringify(empty), 'ban rong dung hinh: ' + JSON.stringify(empty) + ' vs that ' + JSON.stringify(real));
// 2) _srFilterCloseBySale_ voi ban rong + loc sale khong vo
const filtered = vm.runInContext("_srFilterCloseBySale_(_srCloseRateSectionsEmpty_(), ['A'])", ctx);
ok(filtered && filtered.saleCloseRate.length === 0 && filtered.saleCloseByPage.rows.length === 0, 'loc sale tren ban rong an toan');
// 3) Nhanh skipCloseRate cua B KHONG con goi _srCloseRateSections_ (doc Pancake) — kiem tra dong noi day dung ham rong
const line = src.split('\n').filter(l => l.indexOf('var closeSectionsB_ =') >= 0);
ok(line.length === 1, 'tim dung 1 dong closeSectionsB_');
ok(line[0].indexOf('filters.skipCloseRate ? _srCloseRateSectionsEmpty_()') >= 0, 'skipCloseRate -> _srCloseRateSectionsEmpty_() (khong doc Pancake): ' + line[0].slice(0, 160));
ok(line[0].indexOf('_srCloseRateSections_([]') < 0, 'khong con goi _srCloseRateSections_([] ...) o nhanh skip');
// 4) Nhanh KHONG skip van dung ham cu (so ty le chot khong doi)
ok(line[0].indexOf(': _srCloseRateSectionsFromBase_(filters)') >= 0, 'nhanh khong skip van dung _srCloseRateSectionsFromBase_');
// 5) Cac ham NOI BO chi dung doanh thu/don cua B (khong dung ty le chot) phai goi B voi skipCloseRate:true — khong doc Pancake ~4 s/lan
vm.runInContext(`
  var __bf = [];
  buildSalesReportB_ = function(f) { __bf.push(f); return { bySale: [{ name: 'A', giaTri: 10, orders: 1 }], totalGiaTri: 10, orders: [], baseFailed: [] }; };
  _posBaseFailedSummary_ = function() { return { soDon: 0, tongGiaTri: 0, list: [] }; };
  _readPosSnapshots_ = function() { return {}; };
  _donDailyRows_ = function() { return []; };
`, ctx);
const r1 = vm.runInContext("_posRevenueBySale_('2026-11')", ctx);
ok(r1.bySale.A === 10 && r1.total === 10, '_posRevenueBySale_ van tra dung doanh thu');
vm.runInContext("posBaseFailed_('2026-11')", ctx);
vm.runInContext('buildDonDaily_(30)', ctx);
const bf = vm.runInContext('__bf', ctx);
ok(bf.length === 3, 'ca 3 ham goi B: ' + bf.length);
bf.forEach((f, i) => ok(f.skipCloseRate === true, 'ham #' + (i + 1) + ' goi B voi skipCloseRate:true: ' + JSON.stringify(f)));
ok(bf[0].collectBaseFailed === true && bf[1].collectBaseFailed === true, 'collectBaseFailed van giu nguyen cho _posRevenueBySale_/posBaseFailed_');
console.log('ALL B-SKIP-CLOSERATE TESTS PASSED');

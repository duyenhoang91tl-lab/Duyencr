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
console.log('ALL B-SKIP-CLOSERATE TESTS PASSED');

#!/usr/bin/env node
// Test: "TB don" theo Page / MKT (Bao cao KPI Pancake) CHI chia cho don CO doanh thu — don BH khong doanh thu (bhZero, 0d) khong keo TB xuong
// (Duyen chon phuong an A 14/12/2026) + ty le chot / pheu L5 khong tinh don BH 0d. So don (donHang) van gom ca don BH 0d; ty le chot khong doi. Chay: node tools/test-kpi-page-avg.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } else console.log('OK   ' + m); };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent,
  Logger: { log() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, putAll() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) }, Utilities: { getUuid: () => 'x' } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
const run = c => vm.runInContext(c, ctx);
run(`
  var __o = function(rev, bh) { return { orderDate: '05/10/2026', cs: 'Anh', source: 'Page 1', status: 'Hoàn thành', revenue: rev, giaTriDon: rev, bhZero: !!bh }; };
  readAllOrders_ = function() { return [__o(4000000), __o(6000000), __o(0, true), __o(0, true)]; };
  readPancakePageMap_ = function() { return { P1: 'Page 1' }; };
  readMktTeams_ = function() { return [{ id: 'm1', name: 'MKT 1', color: '' }]; };
  _mktPageWeights_ = function() { return { P1: [{ id: 'm1', name: 'MKT 1', w: 1 }] }; };
  _pkSheetDateSpan_ = function() { return { rows: 1, rowsInRange: 1, minDate: '2026-10-01', maxDate: '2026-10-12' }; };
  _pkTrackedDatesByPageAndSale_ = function() { return { datesByPage: { P1: { '2026-10-05': true } }, datesBySale: {}, datesByKenh: {} }; };
  buildPancakeReport_ = function() { return { byPage: [{ pageId: 'P1', pageName: 'Page 1', tongTT: 100, tongDH: 0 }], byCS: [] }; };
  buildPancakeSdtReport_ = function() { return { byPage: [], byCS: [] }; };
  buildPancakeTagReport_ = function() { return { totals: {}, byPage: {} }; };
  _dtApplyBoDem_ = function(x) { return x; };
  readSaleDirectory_ = function() { return { list: [], byName: {} }; };
  readMktConfigAll_ = function() { return {}; };
`);
const rep = JSON.parse(JSON.stringify(run('buildKpiReport_("2026-10-01", "2026-10-12", [])')));
const p = rep.byPage.find(x => x.pageName === 'Page 1');
ok(p && p.donHang === 4 && p.doanhThu === 10000000, 'donHang van gom ca don BH 0d (4), doanh thu 10.000.000 — ' + JSON.stringify(p && { donHang: p.donHang, doanhThu: p.doanhThu }));
ok(p.donTinhTb === 2 && p.trungBinhDon === 5000000, 'TB don Page = 10.000.000 / 2 don CO doanh thu = 5.000.000 (khong phai 2.500.000) — ' + p.trungBinhDon);
const m = (rep.byMkt || []).find(x => x.name === 'MKT 1');
ok(m && m.trungBinhDon === 5000000, 'TB don MKT cung mau so: 5.000.000 — ' + JSON.stringify(m && m.trungBinhDon));
ok(p.tyLeChot === 2, 'ty le chot KHONG doi (2 don co doanh thu / 100 tuong tac = 2%) — ' + p.tyLeChot);
// Pheu tag L5 ("chot" = so don that / tuong tac) CUNG khong dem don BH 0d: 2 don co doanh thu / 100 tuong tac = 2% (truoc: 4 don = 4%)
ok(p.tag.counts.L5 === 2 && p.tag.rates.L5 === 2, 'pheu Page: L5 = 2 don (2%), khong tinh don BH 0d — ' + JSON.stringify(p.tag.counts.L5) + '/' + p.tag.rates.L5);
ok(rep.tagFunnelTotal.counts.L5 === 2 && rep.tagFunnelTotal.rates.L5 === 2, 'pheu TONG: L5 = 2 don (2%) — ' + rep.tagFunnelTotal.counts.L5 + '/' + rep.tagFunnelTotal.rates.L5);
ok(rep.totalDonHang === 4 && rep.tyLeChotChung === 2, 'tong don van 4 (gom BH 0d), ty le chot chung 2%');
console.log('ALL KPI-PAGE-AVG TESTS PASSED');

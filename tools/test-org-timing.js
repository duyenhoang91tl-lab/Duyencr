#!/usr/bin/env node
// Test `timing` cua orgOverview_ (do ms tung buoc de tim nguyen nhan 524: Cloudflare chi cho Apps Script 100 s).
// Chay: node tools/test-org-timing.js -> "ALL ORG-TIMING TESTS PASSED". Khong goi mang/sheet that: thay cac ham DOC nang bang ham gia.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const logs = [];
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(),
  DocumentApp: svc(), ContentService: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log: m => logs.push(String(m)) }, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
vm.runInContext(`
  var __calls = []; var __realPos = posMetrics_;
  jsonOut_ = function(o) { return { getContent: function() { return JSON.stringify(o); } }; };
  _cacheGetBig_ = function() { return null; }; _cachePutBig_ = function(k, v) { __calls.push('cachePut'); };
  _vnYmd_ = function() { return '2026-11-29'; };
  _salePersonKeyFn_ = function() { return function(n) { return String(n || '').trim().toLowerCase(); }; };
  getCrmSS_ = function() { return { getSheetByName: function() { return null; } }; };
  readTeams_ = function() { return []; }; readDeptList_ = function() { return []; }; readSaleDepts_ = function() { return { raw: {} }; };
  _orgApplyDepts_ = function() {}; _orgAgg_ = function() { return { revenue: 0 }; };
  scoreTeam_ = function(l) { return { people: l.slice() }; };
  posMetrics_ = function() { __calls.push('pos'); return { ok: true, total: { failedOrders: 1 }, bySale: [], bySaleDay: {}, warnings: [] }; };
  buildSaleKpiReport_ = function() { __calls.push('kpiSale'); return { rows: [{ name: 'A', revenue: 100, orders: 2 }], perf: { baoCaoB: 7 } }; };
  buildKpiReport_ = function() { __calls.push('kpiPk'); return { bySale: [], perf: { bcTag: 5 } }; };
  buildFailedOrderReport_ = function() { __calls.push('failed'); return { bySale: [] }; };
  buildCareLeadReport_ = function() { __calls.push('care'); return { byCS: [] }; };
  Utilities = { formatDate: function() { return '29/11/2026 10:00'; } };
`, ctx);
const r = JSON.parse(vm.runInContext("orgOverview_({ from: '2026-11-01', to: '2026-11-29' }).getContent()", ctx));
ok(r.ok === true, 'orgOverview_ van ok: ' + JSON.stringify(r).slice(0, 200));
ok(r.timing && typeof r.timing === 'object', 'co truong timing');
['posMetrics', 'kpiSale', 'kpiPancake', 'failedOrders', 'careLeads', 'total'].forEach(k => ok(typeof r.timing[k] === 'number' && r.timing[k] >= 0, 'timing.' + k + ' la so ms >= 0: ' + JSON.stringify(r.timing)));
ok(r.timing.total >= r.timing.posMetrics, 'total >= posMetrics');
ok(logs.some(l => l.indexOf('orgOverview 2026-11-01..2026-11-29 ms:') === 0), 'ghi Logger de gui lai khi chay tay');
ok(r.people.length === 1 && r.people[0].revenue === 100, 'ket qua cu khong doi (nguoi A doanh thu 100)');
// buildTeamMetrics_ goi KIEU CU (3 tham so, vd teamAnalysis) van chay, khong can timing
const m = vm.runInContext("buildTeamMetrics_('2026-11-01', '2026-11-29', null)", ctx);
ok(m.list.length === 1 && m.list[0].revenue === 100, 'buildTeamMetrics_ 3 tham so (cach goi cu) khong doi ket qua');
// xemThoiGianOrgOverview chay tay (bo qua cache)
const t = vm.runInContext('xemThoiGianOrgOverview()', ctx);
ok(t && typeof t.total === 'number', 'xemThoiGianOrgOverview tra timing');
// Thang truoc: 2026-12-01 -> 2026-11-01..2026-11-30 (thang 30 ngay); dau nam 2027-01-15 -> 2026-12-01..2026-12-31
const seen = [];
vm.runInContext("orgOverview_ = (function(orig) { return function(p) { __calls.push('ORG ' + p.from + '..' + p.to); return orig(p); }; })(orgOverview_);", ctx);
vm.runInContext("_vnYmd_ = function() { return '2026-12-01'; };", ctx);
vm.runInContext('xemThoiGianOrgOverviewThangTruoc()', ctx);
ok(vm.runInContext('__calls', ctx).indexOf('ORG 2026-11-01..2026-11-30') >= 0, 'thang truoc cua 12/2026 = 01..30/11/2026: ' + JSON.stringify(vm.runInContext('__calls', ctx)));
vm.runInContext("_vnYmd_ = function() { return '2027-01-15'; };", ctx);
vm.runInContext('xemThoiGianOrgOverviewThangTruoc()', ctx);
ok(vm.runInContext('__calls', ctx).indexOf('ORG 2026-12-01..2026-12-31') >= 0, 'thang truoc cua 01/2027 = 01..31/12/2026');
// Chi tiet them: KPI Sale/Pancake perf di theo timing; posMetrics_ that do rieng B va G khi co opts.timing
ok(r.timing.kpiPancakePerf && r.timing.kpiPancakePerf.bcTag === 5, 'timing.kpiPancakePerf mang perf tung doan cua KPI Pancake: ' + JSON.stringify(r.timing));
ok(r.timing.kpiSalePerf && r.timing.kpiSalePerf.baoCaoB === 7, 'timing.kpiSalePerf mang perf cua KPI Sale');
vm.runInContext(`
  buildSalesReportB_ = function() { return { bySale: [{ name: 'A', orders: 1, giaTri: 50 }], orders: [], totalGiaTri: 50, totalOrders: 1, perf: { docGopDon: 9 } }; };
  buildFailedOrderReport_ = function() { return { bySale: [], orders: [], totalGiaTri: 0, totalOrders: 0 }; };
`, ctx);
const tm = {};
ctx.__tm = tm;
const pm = vm.runInContext("__realPos({ from: '2026-11-01', to: '2026-11-30', parts: ['revenue', 'failed'], timing: __tm })", ctx);
ok(pm.ok && pm.total.revenue === 50, 'posMetrics_ van tinh dung doanh thu 50');
ok(typeof tm.posB === 'number' && typeof tm.posG === 'number', 'timing co posB va posG (ms): ' + JSON.stringify(tm));
ok(tm.posBPerf && tm.posBPerf.docGopDon === 9, 'timing.posBPerf mang perf cua Bao cao B');
const pm2 = vm.runInContext("__realPos({ from: '2026-11-01', to: '2026-11-30', parts: ['revenue', 'failed'] })", ctx);   // cach goi cu (khong timing)
ok(pm2.ok && pm2.total.revenue === 50, 'posMetrics_ khong truyen timing van chay nhu cu');
console.log('ALL ORG-TIMING TESTS PASSED');

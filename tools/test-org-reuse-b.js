#!/usr/bin/env node
// Test: orgOverview_ KHONG tinh Bao cao B 2 lan. NGUYEN NHAN GOC cham: posMetrics_ goi buildSalesReportB_ roi buildSaleKpiReport_ lai goi
// buildSalesReportB_ voi CUNG ky/bo loc (moi lan doc + parse ~10k don) -> dung chung ket qua B (opts.keepRawB -> pos._rawB -> preB).
// Chay: node tools/test-org-reuse-b.js -> "ALL ORG-REUSE-B TESTS PASSED". Khong goi mang/sheet that.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(),
  DocumentApp: svc(), ContentService: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });

// ── Phan 1: buildSaleKpiReport_ that — co preB thi KHONG goi lai buildSalesReportB_ va ra cung ket qua ──
vm.runInContext(`
  var __bCalls = 0, __B = { bySale: [{ name: 'A', giaTri: 1000, orders: 3 }, { name: 'B', giaTri: 500, orders: 1 }], totalGiaTri: 1500, totalOrders: 4 };
  buildSalesReportB_ = function() { __bCalls++; return JSON.parse(JSON.stringify(__B)); };
  readSaleKpiConfig_ = function() { return { trackingStartMonth: '2026-11', startTier: {}, overrides: {}, tierTargets: {}, startMonth: {}, commit: {}, targets: {} }; };
  _computeSaleMonthlyRevenue_ = function() { return {}; };
  _todayYm_ = function() { return '2026-11'; }; _kpiCommitCfg_ = function() { return {}; }; _kpiCommitReadAll_ = function() { return []; }; _kpiCommitCfgNormalize_ = function() { return {}; };
  getSetting_ = function() { return ''; }; readSaleGroups_ = function() { return []; };
`, ctx);
const F = "{ dateFrom: '2026-11-01', dateTo: '2026-11-29', dateField: 'ngayTao', sale: [], kenh: [], sanPham: '', byCreator: false }";
let r1, r2, err = null;
try {
  r1 = vm.runInContext('buildSaleKpiReport_(' + F + ')', ctx);
  const calls1 = vm.runInContext('__bCalls', ctx);
  ok(calls1 === 1, 'khong truyen preB: van tu tinh B (cach cu), goi ' + calls1);
  vm.runInContext('__bCalls = 0', ctx);
  r2 = vm.runInContext('buildSaleKpiReport_(' + F + ', JSON.parse(JSON.stringify(__B)))', ctx);
  ok(vm.runInContext('__bCalls', ctx) === 0, 'co preB: KHONG goi lai buildSalesReportB_');
  ok(JSON.stringify(r1.rows) === JSON.stringify(r2.rows), 'co/khong preB cho CUNG ket qua rows');
} catch (e) { err = e; }
if (err) { console.error('FAIL phan 1 (buildSaleKpiReport_ that): ' + err.stack.split('\n').slice(0, 4).join(' | ')); process.exit(1); }

// ── Phan 2: orgOverview_ / buildTeamMetrics_ truyen dung B ──
vm.runInContext(`
  var __kpiArgs = [], __posOpts = [];
  jsonOut_ = function(o) { return { getContent: function() { return JSON.stringify(o); } }; };
  _cacheGetBig_ = function() { return null; }; _cachePutBig_ = function() {};
  _vnYmd_ = function() { return '2026-11-29'; };
  _salePersonKeyFn_ = function() { return function(n) { return String(n || '').trim().toLowerCase(); }; };
  getCrmSS_ = function() { return { getSheetByName: function() { return null; } }; };
  readTeams_ = function() { return []; }; readDeptList_ = function() { return []; }; readSaleDepts_ = function() { return { raw: {} }; };
  _orgApplyDepts_ = function() {}; _orgAgg_ = function() { return { revenue: 0 }; };
  scoreTeam_ = function(l) { return { people: l.slice() }; };
  posMetrics_ = function(o) { __posOpts.push(o); var out = { ok: true, total: { failedOrders: 1 }, bySale: [], bySaleDay: {}, warnings: [] }; if (o.keepRawB && o.parts.indexOf('revenue') !== -1) out._rawB = { MARK: 'B-cua-pos' }; return out; };
  buildSaleKpiReport_ = function(f, preB) { __kpiArgs.push(preB || null); return { rows: [{ name: 'A', revenue: 100, orders: 2 }] }; };
  buildKpiReport_ = function() { return { bySale: [] }; };
  buildFailedOrderReport_ = function() { return { bySale: [] }; };
  buildCareLeadReport_ = function() { return { byCS: [] }; };
  Utilities = { formatDate: function() { return 'x'; } };
`, ctx);
const r = JSON.parse(vm.runInContext("orgOverview_({ from: '2026-11-01', to: '2026-11-29' }).getContent()", ctx));
ok(r.ok === true && r.people[0].revenue === 100, 'orgOverview_ ket qua khong doi');
ok(vm.runInContext('__posOpts[0].keepRawB === true', ctx), 'orgOverview_ xin posMetrics_ giu B (keepRawB)');
ok(vm.runInContext("__kpiArgs[0] && __kpiArgs[0].MARK === 'B-cua-pos'", ctx), 'KPI Sale nhan dung B cua posMetrics_ (khong tinh lai)');
ok(JSON.stringify(r).indexOf('_rawB') === -1 && JSON.stringify(r).indexOf('B-cua-pos') === -1, 'B tho KHONG lot ra JSON tra client');
// ky > 93 ngay: posMetrics_ chi lam phan failed -> khong co B de dung lai -> KPI tu tinh (preB null)
vm.runInContext('__kpiArgs = [];', ctx);
JSON.parse(vm.runInContext("orgOverview_({ from: '2026-01-01', to: '2026-11-29', refresh: '1' }).getContent()", ctx));
ok(vm.runInContext('__kpiArgs[0] === null', ctx), 'ky dai (dailySkipped) khong co B san -> KPI tu tinh nhu cu');
// teamAnalysis (pos = null) giu cach goi cu
vm.runInContext('__kpiArgs = [];', ctx);
vm.runInContext("buildTeamMetrics_('2026-11-01', '2026-11-29')", ctx);
ok(vm.runInContext('__kpiArgs[0] === null', ctx), 'buildTeamMetrics_ khong co pos: preB null (cach cu)');
console.log('ALL ORG-REUSE-B TESTS PASSED');

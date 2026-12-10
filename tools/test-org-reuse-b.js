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
vm.runInContext('var __origCMR = _computeSaleMonthlyRevenue_; var __origPM = posMetrics_; var __origKPI = buildSaleKpiReport_;', ctx);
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

// ── Phan 3: _computeSaleMonthlyRevenue_ — cache tung thang + dung lai B da co (kpiSale 94 s = 3 thang x ~30 s) ──
vm.runInContext(`
  _computeSaleMonthlyRevenue_ = __origCMR;
  var __store = {}, __ttl = {}, __bm = [];
  _cacheGetBig_ = function(k) { return __store[k] || null; };
  _cachePutBig_ = function(k, v, t) { __store[k] = v; __ttl[k] = t; };
  _todayYm_ = function() { return '2026-11'; };
  buildSalesReportB_ = function(f) { __bm.push(f.dateFrom.substring(0, 7)); return { bySale: [{ name: 'A', giaTri: f.dateFrom.substring(5, 7) * 100, orders: 1 }] }; };
`, ctx);
const months = ['2026-09', '2026-10', '2026-11'];
const cold = JSON.parse(JSON.stringify(vm.runInContext("_computeSaleMonthlyRevenue_(['2026-09','2026-10','2026-11'])", ctx)));
ok(JSON.stringify(cold) === JSON.stringify({ A: { '2026-09': 900, '2026-10': 1000, '2026-11': 1100 } }), 'ket qua thang giong cach cu: ' + JSON.stringify(cold));
ok(vm.runInContext('__bm.length', ctx) === 3, 'lan dau (nguoi) tinh 3 thang');
ok(vm.runInContext("__ttl['saleMonthlyRevMo_v1_2026-09'] === 1800 && __ttl['saleMonthlyRevMo_v1_2026-11'] === 300", ctx), 'thang da qua cache 30 phut, thang hien tai 5 phut');
// het cache tong (5 phut) nhung cache tung thang con: chi thang hien tai bi tinh lai? -> thang hien tai cache 300 s cung con => 0 lan
vm.runInContext("delete __store['saleMonthlyRev_v2_2026-09_2026-11']; delete __store['saleMonthlyRevMo_v1_2026-11']; __bm = [];", ctx);
const warm = JSON.parse(JSON.stringify(vm.runInContext("_computeSaleMonthlyRevenue_(['2026-09','2026-10','2026-11'])", ctx)));
ok(JSON.stringify(warm) === JSON.stringify(cold), 'ket qua khong doi khi dung cache thang');
ok(vm.runInContext('__bm.join()', ctx) === '2026-11', 'chi thang hien tai bi tinh lai, thang da qua lay tu cache: ' + vm.runInContext('__bm.join()', ctx));
// known: thang hien tai da co B -> KHONG tinh lai
vm.runInContext("__store = {}; __bm = [];", ctx);
const kn = JSON.parse(JSON.stringify(vm.runInContext("_computeSaleMonthlyRevenue_(['2026-09','2026-10','2026-11'], { '2026-11': [{ name: 'A', giaTri: 1100 }] })", ctx)));
ok(JSON.stringify(kn) === JSON.stringify(cold) && vm.runInContext('__bm.join()', ctx) === '2026-09,2026-10', 'known: bo qua tinh lai thang hien tai, ket qua y het');
// _monthKnownFromB_: chi nhan khi ky = ca thang tinh den hom nay
const mk = (f, t) => JSON.stringify(vm.runInContext(`_monthKnownFromB_('${f}', '${t}', { bySale: [{ name: 'A', giaTri: 5, orders: 1 }] })`, ctx));
vm.runInContext("_vnYmd_ = function() { return '2026-11-29'; };", ctx);
ok(mk('2026-11-01', '2026-11-29') === '{"2026-11":[{"name":"A","giaTri":5}]}', 'ky 1->hom nay: dung');
ok(mk('2026-11-01', '2026-11-15') === 'null', 'ky ngan hon thang va khong toi hom nay: khong dung');
ok(mk('2026-11-05', '2026-11-29') === 'null', 'ky khong bat dau ngay 1: khong dung');
ok(mk('2026-10-01', '2026-11-29') === 'null', 'ky vat qua 2 thang: khong dung');
console.log('ALL ORG-REUSE-B PART3 PASSED');

// ── Phan 4: skipCloseRate — caller chi can doanh thu/so don khong phai doc lai Pancake+Base (Ty le chot) moi lan goi B ──
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
ok(/filters\.skipCloseRate \? _srCloseRateSectionsEmpty_\(\) : _srCloseRateSectionsFromBase_\(filters\)/.test(src), 'B bo qua Ty le chot khi co skipCloseRate (ban rong, KHONG doc Pancake — xem test-b-skip-closerate.js) va giu nguyen khi khong co');
vm.runInContext(`
  var __bf = [];
  buildSalesReportB_ = function(f) { __bf.push(f); return { bySale: [{ name: 'A', giaTri: 1, orders: 1 }], totalGiaTri: 1, totalOrders: 1, orders: [] }; };
  _cacheGetBig_ = function() { return null; }; _cachePutBig_ = function() {};
  readSaleKpiConfig_ = function() { return { trackingStartMonth: '2026-11', startTier: {}, overrides: {}, tierTargets: {}, startMonth: {}, commit: {}, targets: {} }; };
  _computeSaleMonthlyRevenue_ = __origCMR; buildSaleKpiReport_ = __origKPI; _todayYm_ = function() { return '2026-11'; };
  getSetting_ = function() { return ''; }; readSaleGroups_ = function() { return []; }; _kpiCommitCfg_ = function() { return {}; }; _kpiCommitReadAll_ = function() { return []; }; _kpiCommitCfgNormalize_ = function() { return {}; };
`, ctx);
vm.runInContext('_computeSaleMonthlyRevenue_(["2026-10"])', ctx);
ok(vm.runInContext('__bf[0].skipCloseRate === true', ctx), 'doanh thu theo thang goi B voi skipCloseRate');
vm.runInContext('__bf = []; buildSaleKpiReport_({ dateFrom: "2026-11-01", dateTo: "2026-11-29", sale: [], kenh: [], sanPham: "" });', ctx);
ok(vm.runInContext('__bf.length >= 1 && __bf[0].skipCloseRate === true && __bf[0].dateFrom === "2026-11-01"', ctx), 'KPI Sale goi B voi skipCloseRate va giu nguyen bo loc cu');
ok(vm.runInContext('(function(){ var f = { dateFrom: "x" }; buildSaleKpiReport_(f); return f.skipCloseRate === undefined; })()', ctx), 'KPI Sale KHONG sua doi object filters cua caller');
vm.runInContext('__bf = []; posMetrics_ = __origPM; posMetrics_({ from: "2026-11-01", to: "2026-11-29", parts: ["revenue"] });', ctx);
ok(vm.runInContext('__bf[0].skipCloseRate === true', ctx), 'posMetrics_ goi B voi skipCloseRate');
console.log('ALL ORG-REUSE-B PART4 PASSED');

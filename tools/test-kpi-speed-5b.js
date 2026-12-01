#!/usr/bin/env node
// Test buoc 5b KPI thuong: (1) nap nguon alias 1 LAN cho nhieu ten (Thuong doi _tbTeam_ 15,3 s; B co loc sale goi theo tung ten); (2) KPI Sale dung lai B ky cho THANG HIEN TAI (khong tinh B them lan nua).
// NGUYEN NHAN GOC (do 30/11: saleKpiReport 74 s = B ky 33 + doanh thu 3 thang 40; teamBonus 42,9 s = _tbTeam_ 15,3 + Tyle chot thang 7 + 5 tuan 17): moi ten goi lai _userAliasGroups_ (doc Users); thang hien tai bi B tinh lai y het.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), Logger: { log() {} }, console };
vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
// ── (1) alias sources ──
vm.runInContext(`
  var __ug = 0;
  _userAliasGroups_ = function() { __ug++; return { 'anna': ['Anna', 'anna99'], 'anna99': ['Anna', 'anna99'], 'binh': ['Binh', 'binh95'] }; };
  readPancakeMap_ = function() { return { 'Anna FB': 'Anna', 'Cuong FB': 'Cuong|Dung', 'Binh FB': 'Binh' }; };
  readSaleDirectory_ = function() { return { list: [{ maSale: 'S01', code: 'c1', tenFacebook: 'Anna FB', userBase: 'anna99', tenTagPancake: '' }], byName: {} }; };
`, ctx);
const names = ['Anna', 'Binh', 'Cuong', 'Zed', 'anna99'];
const one = n => JSON.stringify(vm.runInContext("_expandSaleFilterWithPancakeAliases_(['" + n + "'])", ctx));
vm.runInContext('_aliasSrcMemoClear_(); __ug = 0;', ctx);
const memoRes = names.map(one);
ok(vm.runInContext('__ug', ctx) === 1, 'nhieu ten -> chi nap Users/tag 1 lan, thuc te ' + vm.runInContext('__ug', ctx));
const freshRes = names.map(n => { vm.runInContext('_aliasSrcMemoClear_();', ctx); return one(n); });
ok(JSON.stringify(memoRes) === JSON.stringify(freshRes), 'ket qua co nho GIONG HET nap lai moi lan');
ok(JSON.stringify(memoRes.map(JSON.parse)[0].sort()) === JSON.stringify(['Anna', 'Anna FB', 'S01', 'anna99', 'c1'].sort()) || JSON.parse(memoRes[0]).indexOf('Anna FB') !== -1, 'mo rong alias van dung (Anna -> Anna FB ...)');
const withSrc = JSON.stringify(vm.runInContext("_expandSaleFilterWithPancakeAliases_(['Anna'], _expandAliasSources_())", ctx));
ok(withSrc === freshRes[0], 'truyen src tuong minh cho ket qua y het');
vm.runInContext('_aliasSrcMemoClear_(); __ug = 0; _expandAliasSources_(); _aliasSrcMemoClear_(); _expandAliasSources_();', ctx);
ok(vm.runInContext('__ug', ctx) === 2, 'xoa nho -> nap lai');
ok(/function setSetting_\(key, value\) \{\n  _aliasSrcMemoClear_\(\);/.test(src) && /function _aliasSrcMemoClear_\(\) \{ _aliasSrcMemo_ = null;/.test(src), 'setSetting_ xoa nho alias (qua _aliasSrcMemoClear_)');
// _tbTeam_
const chan = {}; for (let i = 0; i < 30; i++) chan['Sale' + i] = i % 2 ? 'online' : 'offline';
vm.runInContext(`_csJsonSetting_ = function() { return JSON.parse(__chan); }; _salePersonIdentity_ = function() { return { key: function(n) { return String(n).toLowerCase(); }, members: function(n) { return []; } }; }; var __chan;`, Object.assign(ctx, { __chan: JSON.stringify(chan) }));
vm.runInContext('_aliasSrcMemoClear_(); __ug = 0;', ctx);
const team = vm.runInContext('_tbTeam_()', ctx);
ok(team.list.length === 30 && vm.runInContext('__ug', ctx) === 1, '_tbTeam_ 30 nguoi chi nap nguon alias 1 lan: ' + vm.runInContext('__ug', ctx));
// ── (2) KPI Sale dung lai B cho thang hien tai ──
vm.runInContext(`
  var __b = [];
  buildSalesReportB_ = function(f) { __b.push(f.dateFrom + '..' + f.dateTo); return { bySale: [{ name: 'A', giaTri: 1000, orders: 3 }], totalGiaTri: 1000, totalOrders: 3 }; };
  readSaleKpiConfig_ = function() { return { trackingStartMonth: '2026-09', startTier: {}, overrides: {}, tierTargets: {}, startMonth: {}, commit: {}, targets: {} }; };
  var __st = {}; _cacheGetBig_ = function(k) { return __st[k] || null; }; _cachePutBig_ = function(k, v) { __st[k] = v; };
  _todayYm_ = function() { return '2026-11'; }; _vnYmd_ = function() { return '2026-11-30'; };
  getSetting_ = function() { return ''; }; readSaleGroups_ = function() { return []; }; _kpiCommitCfg_ = function() { return {}; }; _kpiCommitReadAll_ = function() { return []; }; _kpiCommitCfgNormalize_ = function() { return {}; };
`, ctx);
const run = f => { vm.runInContext('__b = []; __st = {};', ctx); const r = vm.runInContext('buildSaleKpiReport_(' + f + ')', ctx); return { calls: vm.runInContext('__b.join("|")', ctx), r }; };
const base = "dateFrom: '2026-11-01', dateTo: '2026-11-30'";
let t = run("{ " + base + ", dateField: 'ngayTao', sale: [], kenh: [], sanPham: '', byCreator: false }");
ok(t.calls === '2026-11-01..2026-11-30|2026-09-01..2026-09-30|2026-10-01..2026-10-31', 'thang nay khong loc: B ky 1 lan + 2 thang cu (thang 11 dung lai): ' + t.calls);
ok(t.r.perf.soThang === 3 && t.r.perf.perfB === null, 'perf KPI: so thang, perfB (null khi B stub khong co perf)');
t = run("{ " + base + ", dateField: 'ngayTao', sale: ['A'], kenh: [], sanPham: '', byCreator: false }");
ok(t.calls.split('|').length === 4, 'CO loc sale: khong dung lai (tinh du 4 lan B): ' + t.calls);
t = run("{ " + base + ", dateField: 'ngayDuyet', sale: [], kenh: [], sanPham: '', byCreator: false }");
ok(t.calls.split('|').length === 4, 'dateField khac ngayTao: khong dung lai: ' + t.calls);
t = run("{ dateFrom: '2026-11-05', dateTo: '2026-11-30', sale: [], kenh: [], sanPham: '' }");
ok(t.calls.split('|').length === 4, 'ky khong bat dau ngay 1: khong dung lai: ' + t.calls);
const rowsOf = x => JSON.stringify(x.r.rows);
ok(rowsOf(run("{ " + base + ", dateField: 'ngayTao', sale: [], kenh: [], sanPham: '' }")) === rowsOf(run("{ " + base + ", dateField: 'ngayDuyet', sale: [], kenh: [], sanPham: '' }")), 'KET QUA KPI giong het khi dung lai B thang hien tai va khi tinh lai');
console.log('ALL KPI-SPEED-5B TESTS PASSED');

#!/usr/bin/env node
// Test: bao cao KPI thuong co moc perf + ham do chay tay. NGUYEN NHAN GOC them: chua co so do KPI Sale (man F) va Thuong doi Sale (teamBonusReport) nen khong biet buoc nao cham
// (nghi: KPI Sale = B + doanh thu theo thang; Thuong doi = readDTTong_ + _tbCloseFor_ goi ~6 lan, moi lan quet lai ca Base + doc Pancake).
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const logs = [];
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), Logger: { log: m => logs.push(m) }, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
// ── KPI Sale ──
vm.runInContext(`
  var __bf = [];
  buildSalesReportB_ = function(f) { __bf.push(f); return { bySale: [{ name: 'A', giaTri: 1000, orders: 3 }], totalGiaTri: 1000, totalOrders: 3 }; };
  readSaleKpiConfig_ = function() { return { trackingStartMonth: '2026-11', startTier: {}, overrides: {}, tierTargets: {}, startMonth: {}, commit: {}, targets: {} }; };
  _computeSaleMonthlyRevenue_ = function() { return {}; }; _todayYm_ = function() { return '2026-11'; }; _vnYmd_ = function() { return '2026-11-30'; };
  getSetting_ = function() { return ''; }; readSaleGroups_ = function() { return []; }; _kpiCommitCfg_ = function() { return {}; }; _kpiCommitReadAll_ = function() { return []; }; _kpiCommitCfgNormalize_ = function() { return {}; };
`, ctx);
const P = vm.runInContext("buildSaleKpiReport_({ dateFrom: '2026-11-01', dateTo: '2026-11-30', dateField: 'ngayTao', sale: [], kenh: [], sanPham: '', byCreator: false }).perf", ctx);
['baoCaoB', 'cauHinh', 'doanhThuThang', 'tong'].forEach(k => ok(typeof P[k] === 'number', 'KPI Sale perf.' + k));
ok(P.dungLaiB === 0 && P.soThang >= 1, 'KPI Sale perf: tu tinh B, so thang');
const P2 = vm.runInContext("buildSaleKpiReport_({ dateFrom: '2026-11-01', dateTo: '2026-11-30', sale: [] }, { bySale: [], totalGiaTri: 0, totalOrders: 0 }).perf", ctx);
ok(P2.dungLaiB === 1, 'KPI Sale perf: danh dau dung lai B');
vm.runInContext('xemThoiGianKpiSale()', ctx);
ok(logs.length === 1 && /saleKpiReport rows=\d+ bytes=\d+ wallMs=\d+ perf\(ms tich luy\)=\{"t0":/.test(logs[0]), 'xemThoiGianKpiSale ghi 1 dong log: ' + logs[0]);
// ── Thuong doi Sale ──
vm.runInContext(`
  _tbTeam_ = function() { return { list: [{ name: 'A', group: 'online' }], memberOf: {} }; };
  readDTTong_ = function() { return [1, 2, 3]; };
  _tbDailyCounts_ = function() { return {}; };
  _tbCloseFor_ = function() { return { avgHeld: 0, rows: [], winners: [], noData: true }; };
`, ctx);
const out = vm.runInContext("_tbComputeRewards_('2026-11', teamBonusCfg_())", ctx);
['doiSale', 'docBase', 'demDonNgay', 'thuongNgayThang', 'tyLeChotThang', 'tyLeChotTuan', 'tong'].forEach(k => ok(out.perf && typeof out.perf[k] === 'number', 'Team bonus perf.' + k));
ok(out.perf.soDongBase === 3 && out.perf.soTuan === out.weekly.length, 'Team bonus perf: so dong Base, so tuan');
ok(Array.isArray(out.daily) && out.monthly, 'ket qua tinh thuong van day du');
ok(vm.runInContext('_identityMemoOn_ === false', ctx), 'bo nho danh tinh tat sau khi tinh xong');
logs.length = 0; vm.runInContext('xemThoiGianTeamBonus()', ctx);
ok(logs.length === 1 && /teamBonus month=\d{4}-\d{2} bytes=\d+ wallMs=\d+ perf\(ms tich luy\)=\{"t0":/.test(logs[0]), 'xemThoiGianTeamBonus ghi 1 dong log: ' + logs[0]);
console.log('ALL KPI-THUONG-PERF TESTS PASSED');

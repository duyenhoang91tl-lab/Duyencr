#!/usr/bin/env node
// Test NỐI cam kết KPI vào BÁO CÁO KPI (gas_v13.js buildSaleKpiReport_, mục 8 bước 8b-3): xem đúng 1 tháng → Commit = cam kết ĐÃ DUYỆT của tháng đó;
// xem nhiều tháng giữ nguyên cách cũ. Chạy: node tools/test-kpi-commit-report.js -> "ALL KPI COMMIT REPORT TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), DocumentApp: svc(), ContentService: svc(), HtmlService: svc(), console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, RegExp, Logger: { log() {} } };
vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
const run = c => vm.runInContext(c, ctx);
ctx.__set__ = {}; ctx.__recs__ = []; ctx.__throw__ = false;
run(`getSetting_ = function(k) { return __set__[k] === undefined ? '' : __set__[k]; }; setSetting_ = function(k, v) { __set__[k] = v; return { ok: true }; };
     _todayYm_ = function() { return '2026-12'; };
     buildSalesReportB_ = function() { return { bySale: [ { name: 'thuongBT', giaTri: 60000000, orders: 5 }, { name: 'Lan', giaTri: 400000000, orders: 30 } ], totalOrders: 35, totalGiaTri: 460000000 }; };
     _computeSaleMonthlyRevenue_ = function() { return {}; }; readSaleGroups_ = function() { return []; }; _saleGroupLabel_ = function() { return ''; };
     _kpiCommitReadAll_ = function() { if (__throw__) throw new Error('sheet loi'); return __recs__; };`);
ctx.__set__.saleKpiConfig = JSON.stringify({ tierModel: 2, trackingStartMonth: '2026-09', startTier: { thuongBT: 'TV', Lan: 'CT' }, startMonth: { thuongBT: '2026-11' }, tierTargets: { TV: 1e8, CT: 5e8 }, overrides: { Lan: 300000000 } });
ctx.__set__.saleChannels = '{}';
const rec = (period, sale, o) => Object.assign({ key: period + '|' + sale.toLowerCase(), period, sale, amount: 0, approvedAmount: null, status: 'none', history: [] }, o);
const rep = (from, to) => { const r = run('buildSaleKpiReport_({ dateFrom: "' + from + '", dateTo: "' + to + '" })'); return n => r.rows.filter(x => x.name === n)[0]; };
// 1) chưa có cam kết: giữ nguyên commit riêng cố định
let row = rep('2026-11-01', '2026-11-30'); ctx.__recs__ = [];
row = rep('2026-11-01', '2026-11-30');
ok(row('Lan').commit === 300000000 && row('Lan').commitSource === 'override' && row('Lan').pctCommit === 133.3 && row('Lan').commitPending === 0, 'chưa có cam kết: commit riêng 300tr: ' + JSON.stringify([row('Lan').commit, row('Lan').commitSource, row('Lan').pctCommit]));
ok(row('thuongBT').commit === null && row('thuongBT').commitSource === null && row('thuongBT').pctCommit === null, 'không có commit nào → null');
// 2) cam kết ĐÃ DUYỆT của tháng 11: thắng commit riêng
ctx.__recs__ = [rec('2026-11', 'Lan', { amount: 450000000, approvedAmount: 450000000, status: 'approved' }), rec('2026-11', 'thuongBT', { amount: 80000000, approvedAmount: 80000000, status: 'approved' })];
row = rep('2026-11-01', '2026-11-30');
ok(row('Lan').commit === 450000000 && row('Lan').commitSource === 'commitment' && row('Lan').pctCommit === 88.9 && row('Lan').passedCommit === false, 'Lan: cam kết đã duyệt 450tr thay commit riêng: ' + JSON.stringify([row('Lan').commit, row('Lan').pctCommit]));
ok(row('thuongBT').commit === 80000000 && row('thuongBT').pctCommit === 75, 'thuongBT chưa có commit riêng: dùng cam kết 80tr, 60tr = 75%');
ok(row('Lan').target === 500000000 && row('Lan').pct === 80, 'KPI theo bậc KHÔNG bị ảnh hưởng (500tr, 80%)');
// 3) cam kết CHỜ DUYỆT chưa có hiệu lực: vẫn commit riêng, báo số chờ
ctx.__recs__ = [rec('2026-11', 'Lan', { amount: 450000000, approvedAmount: null, status: 'pending' })];
row = rep('2026-11-01', '2026-11-30'); ok(row('Lan').commit === 300000000 && row('Lan').commitSource === 'override' && row('Lan').commitPending === 450000000, 'chờ duyệt: chưa hiệu lực, báo commitPending 450tr');
// 4) bản đã duyệt cũ vẫn hiệu lực khi có bản mới chờ duyệt
ctx.__recs__ = [rec('2026-11', 'Lan', { amount: 500000000, approvedAmount: 450000000, status: 'pending' })];
row = rep('2026-11-01', '2026-11-30'); ok(row('Lan').commit === 450000000 && row('Lan').commitPending === 500000000, 'sửa sau duyệt: bản 450tr đã duyệt vẫn hiệu lực, 500tr chờ duyệt');
// 5) cam kết của THÁNG KHÁC không dùng
ctx.__recs__ = [rec('2026-10', 'Lan', { amount: 450000000, approvedAmount: 450000000, status: 'approved' })];
row = rep('2026-11-01', '2026-11-30'); ok(row('Lan').commit === 300000000 && row('Lan').commitSource === 'override', 'cam kết tháng 10 không áp cho báo cáo tháng 11');
// 6) xem NHIỀU tháng: giữ nguyên cách cũ (cam kết không đụng)
ctx.__recs__ = [rec('2026-11', 'Lan', { amount: 450000000, approvedAmount: 450000000, status: 'approved' })];
row = rep('2026-11-01', '2026-12-31'); ok(row('Lan').commit === 300000000 && row('Lan').commitSource === 'override', 'xem 2 tháng: vẫn commit riêng 300tr (không đổi cách tính cũ)');
// 7) cấu hình ưu tiên commit riêng
ctx.__set__.kpiCommitConfig = JSON.stringify({ commitPriority: 'override' });
row = rep('2026-11-01', '2026-11-30'); ok(row('Lan').commit === 300000000 && row('Lan').commitSource === 'override', 'commitPriority=override: commit riêng thắng');
ctx.__set__.kpiCommitConfig = '';
// 8) lỗi đọc sheet cam kết không làm hỏng báo cáo
ctx.__throw__ = true; row = rep('2026-11-01', '2026-11-30'); ok(row('Lan').commit === 300000000 && row('Lan').target === 500000000, 'sheet cam kết lỗi → báo cáo vẫn chạy như cũ');
console.log('ALL KPI COMMIT REPORT TESTS PASSED');

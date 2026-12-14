#!/usr/bin/env node
// Test BÁO CÁO ĐIỂM KPI THEO BỘ PHẬN (gas_v13.js kpiPointsReport_, bước B2a): ghép chỉ tiêu → số liệu buildTeamMetrics_, lọc bộ phận, xem tất cả hay chỉ của mình,
// chỉ tiêu lạ, thiếu số liệu. Chạy: node tools/test-kpi-points-report.js -> "ALL KPI POINTS REPORT TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const USERS = { ad: { role: 'admin', username: 'duyen', name: 'Duyên', team: '' }, ld1: { role: 'leader', username: 'tn1', name: 'TN1', team: 'Team Thủy' }, ld2: { role: 'leader', username: 'tn2', name: 'TN2', team: 'Team Huyền' }, s1: { role: 'sale', username: 'hoa', name: 'Hoa', names: ['Hoa Nguyễn'], team: 'Team Thủy' } };
const settings = {}, calls = [];
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), DocumentApp: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console,
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
ctx._sessUser_ = t => USERS[t] || null; ctx.getSetting_ = k => settings[k] || '';
const PEOPLE = [
  { name: 'Hoa', dept: 'Team Thủy', deptKey: 'team thuy', revenue: 450000000, orders: 30, pct: 90, tyLeChot: 2.5, tongTT: 1200, sdtMangVe: 200, careLeads: 20 },
  { name: 'Lan', dept: 'Team Thủy', deptKey: 'team thuy', revenue: 600000000, orders: 40, pct: 120, tyLeChot: 3, tongTT: 1000, sdtMangVe: 150, careLeads: null },
  { name: 'Nam', dept: 'Team Huyền', deptKey: 'team huyen', revenue: 300000000, orders: 20, pct: 60, tyLeChot: null, tongTT: 0, sdtMangVe: 0, careLeads: 5 }];
ctx.buildTeamMetrics_ = (f, t) => { calls.push([f, t]); return { list: PEOPLE, warnings: ['cảnh báo thử'] }; };
const J = x => JSON.stringify(x), out = o => JSON.parse(o.getContent());
const M = (key, weight, target, cap) => ({ key, label: 'Chỉ tiêu ' + key, weight, target, cap });
settings.kpiPointsConfig = J({ departments: { 'Team Thủy': { metrics: [M('doanhthu', 60, 500000000), M('tylechot', 40, 3, 1.5)] }, 'Team Huyền': { metrics: [M('doanhthu', 70, 300000000), M('khachmoi', 30, 10), M('tyle_ban_lai', 0, 1)] } } });
const rep = (tok, dept, period) => out(ctx.kpiPointsDoGet_('kpiPointsReport', { token: tok, dept, period }));
// 1) điểm đúng công thức theo số liệu thật: Hoa 60×0,9 + 40×(2,5/3) ; Lan 60×1,2 (trần) + 40×1 (3/3)
let r = rep('ad', 'Team Thủy', '2026-11');
ok(r.ok && r.period === '2026-11' && r.rows.length === 2 && r.rows[0].name === 'Lan' && r.rows[0].points === 112 && r.rows[1].name === 'Hoa' && r.rows[1].points === 87.33, 'điểm Lan 112 (doanh thu vượt chặn trần 1,2), Hoa 87,33: ' + J(r.rows.map(x => [x.name, x.points])));
ok(calls[0][0] === '2026-11-01' && calls[0][1] === '2026-11-30', 'tính số liệu đúng tháng');
ok(r.rows[1].items[1].actual === 2.5 && r.rows[1].items[1].capped === 0.833 && r.warnings[0] === 'cảnh báo thử', 'chi tiết từng chỉ tiêu + cảnh báo từ nguồn số liệu');
// 2) chỉ lấy người của bộ phận (so khớp bỏ dấu / không phân biệt hoa thường)
r = rep('ad', 'team thuy'); ok(r.dept === 'Team Thủy' && r.rows.length === 2 && !r.rows.some(x => x.name === 'Nam'), 'gõ khác hoa/dấu vẫn đúng bộ phận, không lẫn người bộ phận khác');
// 3) thiếu số liệu = 0 điểm chỉ tiêu đó (Nam không có tỷ lệ chốt…); chỉ tiêu lạ báo unknownKeys, không đoán nguồn
r = rep('ad', 'Team Huyền'); ok(r.rows.length === 1 && r.rows[0].points === 70 + 15 && r.unknownKeys.join() === 'tyle_ban_lai', 'Nam: 70 (doanh thu đạt đủ) + 15 (5/10 × 30); chỉ tiêu lạ liệt kê: ' + J([r.rows[0].points, r.unknownKeys]));
ok(r.rows[0].items[2].missing === true, 'chỉ tiêu lạ đánh dấu missing');
// 4) quyền xem: trưởng bộ phận thấy cả bộ phận mình; sale chỉ thấy điểm của chính mình; bộ phận khác chỉ ai sửa được mới thấy cả
r = rep('ld1', 'Team Thủy'); ok(r.canSeeAll && r.rows.length === 2, 'leader xem cả bộ phận của mình');
r = rep('ld2', 'Team Thủy'); ok(!r.canSeeAll && r.rows.length === 0, 'leader bộ phận khác không thấy số của người khác');
r = rep('s1', 'Team Thủy'); ok(!r.canSeeAll && r.rows.length === 1 && r.rows[0].name === 'Hoa', 'sale chỉ thấy điểm của mình (kể cả tên phụ gắn tài khoản)');
// 5) lỗi: bộ phận chưa có chỉ tiêu; chưa đăng nhập; tháng sai → tháng hiện tại
ok(rep('ad', 'Không Có').ok === false && rep('x', 'Team Thủy').code === 'AUTH', 'bộ phận chưa cài / chưa đăng nhập');
calls.length = 0; rep('ad', 'Team Thủy', 'abc'); ok(/^\d{4}-\d{2}-01$/.test(calls[0][0]), 'tháng sai → tháng hiện tại');
// 6) danh mục nguồn số liệu trả kèm kpiPointsGet; route doGet
const g = out(ctx.kpiPointsDoGet_('kpiPointsGet', { token: 'ad' })); ok(g.sources.map(x => x.key).join() === 'doanhthu,sodon,pctkpi,tylechot,tuongtac,sdtmangve,khachmoi', 'danh mục nguồn số liệu: ' + g.sources.map(x => x.key).join());
const v = out(ctx.doGet({ parameter: { action: 'kpiPointsReport', token: 'ad', dept: 'Team Thủy', period: '2026-11' } })); ok(v.ok && v.rows.length === 2, 'doGet có route kpiPointsReport');
// 7) danh mục KHÔNG có chỉ tiêu "càng thấp càng tốt"
ok(!/failedorders|thatbai/i.test(g.sources.map(x => x.key).join()), 'không đưa chỉ tiêu càng thấp càng tốt vào danh mục');
console.log('ALL KPI POINTS REPORT TESTS PASSED');

#!/usr/bin/env node
// Test ĐIỂM KPI NHIỀU CHỈ TIÊU (gas_v13.js, mục 8 bước B1): kiểm tra chỉ tiêu, công thức Σ[trọng số × min(đạt÷định mức, trần)], phân quyền admin / trưởng bộ phận,
// action kpiPointsGet / kpiPointsSave, khoá kpiPointsConfig không ghi được bằng setSetting thường. Chạy: node tools/test-kpi-points.js -> "ALL KPI POINTS TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const USERS = { ad: { role: 'admin', username: 'duyen', name: 'Duyên', team: '' }, ld1: { role: 'leader', username: 'tn1', name: 'TN1', team: 'Team Thủy' }, ld2: { role: 'leader', username: 'tn2', name: 'TN2', team: 'Team Huyền' },
  ld0: { role: 'leader', username: 'tn0', name: 'TN0', team: '' }, s1: { role: 'sale', username: 'hoa', name: 'Hoa', team: 'Team Thủy' } };
const settings = {}, audits = [];
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true }) }, UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), DocumentApp: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console,
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
ctx._sessUser_ = t => USERS[t] || null; ctx.getSetting_ = k => settings[k] || '';
ctx.setSetting_ = (k, v) => { settings[k] = v; audits.push(k); return ctx.jsonOut_({ ok: true }); };
const J = x => JSON.stringify(x), run = c => vm.runInContext(c, ctx), out = o => JSON.parse(o.getContent());
const M = (key, weight, target, cap) => ({ key, label: 'Chỉ tiêu ' + key, weight, target, cap });
const good = [M('doanhthu', 60, 500000000), M('tylechot', 25, 30), M('donmoi', 15, 40, 1.5)];
// ── kiểm tra chỉ tiêu
const N = l => run('_kpiPtsNormMetrics_(' + J(l) + ')');
let r = N(good); ok(r.metrics && r.metrics.length === 3 && r.metrics[0].cap === 1.2 && r.metrics[2].cap === 1.5 && r.weightSum === 100, 'hợp lệ; trần mặc định 1,2');
ok(N([]).error && N(null).error, 'rỗng bị chặn');
ok(/Tong trong so phai bang 100 \(hien 90\)/.test(N([M('a', 60, 1), M('b', 30, 1)]).error), 'tổng trọng số ≠ 100 bị chặn, báo số hiện có');
ok(N([M('a', 99.995, 1), M('b', 0.005, 1)]).metrics, 'sai số làm tròn ±0,01 cho phép');
ok(N([M('Doanh Thu', 100, 1)]).error && N([M('', 100, 1)]).error && N([M('a'.repeat(31), 100, 1)]).error, 'mã chỉ tiêu sai (dấu cách/trống/quá dài)');
ok(N([M('a', 50, 1), M('A', 50, 1)]).error, 'trùng mã (không phân biệt hoa thường)');
ok(N([M('a', 100, 0)]).error && N([M('a', 100, -5)]).error && N([M('a', 100, 'x')]).error, 'định mức ≤ 0 / không phải số bị chặn');
ok(N([M('a', -10, 1), M('b', 110, 1)]).error && N([M('a', 101, 1)]).error, 'trọng số ngoài 0–100 bị chặn');
ok(N([M('a', 100, 1, 0.5)]).error && N([M('a', 100, 1, 3.5)]).error && N([M('a', 100, 1, 1)]).metrics, 'trần phải 1–3');
ok(N(Array.from({ length: 13 }, (_, i) => M('m' + i, 100 / 13, 1))).error, 'tối đa 12 chỉ tiêu');
ok(N([{ key: 'a', label: ' ', weight: 100, target: 1 }]).error, 'tên trống');
// ── công thức điểm
const S = (m, a) => run('_kpiPtsScore_(' + J(m) + ',' + J(a) + ')');
const metrics = r.metrics;
let sc = S(metrics, { doanhthu: 500000000, tylechot: 30, donmoi: 40 }); ok(sc.points === 100 && sc.weightSum === 100, 'đạt đủ mọi định mức = 100 điểm: ' + sc.points);
sc = S(metrics, { doanhthu: 250000000, tylechot: 30, donmoi: 40 }); ok(sc.points === 70 && sc.items[0].points === 30 && sc.items[0].ratio === 0.5, 'doanh thu đạt 50% → mất 30 điểm: ' + J(sc.items[0]));
sc = S(metrics, { doanhthu: 900000000, tylechot: 30, donmoi: 40 }); ok(sc.items[0].capped === 1.2 && sc.items[0].points === 72 && sc.points === 112, 'vượt định mức bị chặn ở trần 1,2 (60 × 1,2 = 72): ' + sc.points);
sc = S(metrics, { doanhthu: 500000000, tylechot: 30, donmoi: 100 }); ok(sc.items[2].capped === 1.5 && sc.items[2].points === 22.5, 'trần riêng của chỉ tiêu 1,5 (15 × 1,5)');
sc = S(metrics, { doanhthu: 500000000 }); ok(sc.points === 60 && sc.items[1].missing && sc.items[2].missing && !sc.items[0].missing, 'thiếu số liệu → 0 điểm chỉ tiêu đó, đánh dấu missing');
sc = S(metrics, { doanhthu: -5, tylechot: 'abc', donmoi: '' }); ok(sc.points === 0, 'số âm / chữ / rỗng → 0, không lỗi');
ok(S(metrics, null).points === 0 && S([], {}).points === 0, 'không dữ liệu → 0');
sc = S([M('a', 33.33, 10), M('b', 66.67, 1000)], { a: 10, b: 123 }); ok(sc.points === 41.53 && sc.items[1].points === 8.2, 'làm tròn 2 số lẻ (33,33 + 8,20041 = 41,53): ' + sc.points);
// ── phân quyền sửa
const CE = (u, d) => run('_kpiPtsCanEdit_(' + J(USERS[u]) + ',' + J(d) + ')');
ok(CE('ad', 'Team Thủy') && CE('ad', 'Bất kỳ'), 'admin sửa mọi bộ phận');
ok(CE('ld1', 'Team Thủy') && CE('ld1', 'team thuy') && CE('ld1', ' TEAM THỦY '), 'trưởng bộ phận sửa bộ phận của mình (bỏ dấu/hoa thường)');
ok(!CE('ld1', 'Team Huyền') && !CE('ld2', 'Team Thủy'), 'trưởng bộ phận KHÔNG sửa bộ phận khác');
ok(!CE('ld0', '') && !CE('ld0', 'Team Thủy'), 'leader chưa gán bộ phận → không sửa được gì');
ok(!CE('s1', 'Team Thủy'), 'sale không được sửa dù cùng team');
// ── action lưu / đọc
const save = (tok, dept, m) => out(ctx.kpiPointsDoPost_('kpiPointsSave', { token: tok, dept, metrics: m })), get = tok => out(ctx.kpiPointsDoGet_('kpiPointsGet', { token: tok }));
r = save('ld1', 'Team Thủy', good); ok(r.ok && r.dept === 'Team Thủy' && r.metrics.length === 3 && audits.length === 1, 'trưởng bộ phận lưu bộ phận mình: ' + J(r));
ok(save('ld1', 'Team Huyền', good).code === 'FORBIDDEN' && audits.length === 1, 'không lưu được bộ phận khác (không ghi gì)');
ok(save('s1', 'Team Thủy', good).code === 'FORBIDDEN', 'sale bị chặn');
ok(save('ad', 'Team Huyền', [M('doanhthu', 100, 400000000)]).ok, 'admin lưu bộ phận khác');
ok(!save('ld1', 'Team Thủy', [M('a', 50, 1)]).ok && JSON.parse(settings.kpiPointsConfig).departments['Team Thủy'].metrics.length === 3, 'chỉ tiêu sai không ghi đè cấu hình cũ');
ok(save('x', 'Team Thủy', good).code === 'AUTH', 'chưa đăng nhập');
r = save('ld1', 'TEAM THUY', [M('doanhthu', 100, 1)]); ok(r.ok && r.dept === 'Team Thủy', 'sửa trùng tên bộ phận (khác hoa/dấu) → ghi đè đúng bộ phận cũ, không tạo bản sao: ' + r.dept);
ok(Object.keys(JSON.parse(settings.kpiPointsConfig).departments).length === 2, 'chỉ có 2 bộ phận');
ok(JSON.parse(settings.kpiPointsConfig).departments['Team Huyền'].metrics[0].target === 400000000, 'sửa bộ phận này không đụng bộ phận khác');
let g = get('ld1'); ok(g.ok && g.departments['Team Thủy'].canEdit === true && g.departments['Team Huyền'].canEdit === false && g.canCreate === true && g.myTeam === 'Team Thủy', 'đọc: cờ canEdit theo vai trò: ' + J(Object.keys(g.departments)));
g = get('s1'); ok(g.ok && g.departments['Team Thủy'].canEdit === false && g.canCreate === false, 'sale xem được nhưng không sửa');
g = get('ld0'); ok(g.canCreate === false, 'leader chưa có bộ phận không tạo được');
g = get('ad'); ok(g.canCreate && g.departments['Team Huyền'].canEdit, 'admin sửa tất cả');
// ── khoá kpiPointsConfig KHÔNG ghi được bằng setSetting thường (chỉ qua action có kiểm quyền)
const post = (tok, key) => out(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'setSetting', token: tok, key, value: '{"departments":{}}' }) }, parameter: {} }));
ok(post('ld1', 'kpiPointsConfig').code === 'FORBIDDEN' && post('s1', 'kpiPointsConfig').code === 'FORBIDDEN', 'leader/sale không ghi kpiPointsConfig trực tiếp');
// ── cấu hình hỏng / bộ phận hỏng không làm vỡ
settings.kpiPointsConfig = '{xấu'; ok(get('ad').ok && J(get('ad').departments) === '{}', 'JSON hỏng → rỗng');
settings.kpiPointsConfig = J({ departments: { 'Hỏng': { metrics: [{ key: 'a', label: 'x', weight: 10, target: 1 }] }, 'Tốt': { metrics: good } } });
ok(Object.keys(get('ad').departments).join() === 'Tốt', 'bộ phận có chỉ tiêu sai (tổng trọng số ≠ 100) bị bỏ qua khi đọc, bộ phận tốt vẫn hiện');
// ── route
const viaGet = out(ctx.doGet({ parameter: { action: 'kpiPointsGet', token: 'ad' } })); ok(viaGet.ok && viaGet.departments['Tốt'], 'doGet có route kpiPointsGet');
const viaPost = out(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'kpiPointsSave', token: 'ld2', dept: 'Team Huyền', metrics: good }) }, parameter: {} })); ok(viaPost.ok === true && viaPost.dept === 'Team Huyền', 'doPost có route kpiPointsSave: ' + J(viaPost));
console.log('ALL KPI POINTS TESTS PASSED');

#!/usr/bin/env node
// Test DUYỆT ĐƠN (gas_v13.js, 1/12): ai cũng tạo được đơn; đơn chuẩn phải qua Thơm Xuxi duyệt (admin dự phòng) rồi chuyển bước tiếp theo cho bộ phận.
// Chạy: node tools/test-crm-order-approval.js -> "ALL CRM ORDER APPROVAL TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const sheets = {};
function mkSheet() { return { rows: [], getLastRow() { return this.rows.length; }, getMaxColumns() { return 60; }, getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.length), 0); }, appendRow(r) { this.rows.push(r.slice()); }, setFrozenRows() {}, insertColumnsAfter() {},
  getRange(r, c, nr, nc) { const s = this; return { getValues: () => { const o = []; for (let i = 0; i < (nr || 1); i++) { const x = s.rows[r - 1 + i] || [], row = []; for (let j = 0; j < (nc || 1); j++) row.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); o.push(row); } return o; },
    setValues: v => { for (let i = 0; i < v.length; i++) { s.rows[r - 1 + i] = s.rows[r - 1 + i] || []; for (let j = 0; j < v[i].length; j++) s.rows[r - 1 + i][c - 1 + j] = v[i][j]; } }, setValue: v => { s.rows[r - 1] = s.rows[r - 1] || []; s.rows[r - 1][c - 1] = v; }, setNumberFormat() { return this; }, setFontWeight() { return this; }, setBackground() { return this; } }; } }; }
const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet()) };
const U = (username, name, role, extra) => Object.assign({ username, name, names: [name], role, team: '', active: true }, extra || {});
const users = [U('boss', 'Boss', 'admin'), U('ceo1', 'Giám Đốc', 'ceo'), U('thom', 'Thơm XuXi', 'cs'), U('thomcu', 'Thơm Xuxi cũ', 'cs', { locked: true }), U('hoa', 'Hoa', 'sale'), U('an', 'An', 'sale'),
  U('ship1', 'Ship Một', 'cs'), U('ship2', 'Ship Hai', 'cs'), U('kt', 'Kế Toán', 'cs')];
let tokenUser = users[0];
const settings = {};
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, RegExp,
  Logger: { log() {} }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
  Utilities: { getUuid: () => 'x', formatDate: () => '261201120000' }, SpreadsheetApp: { openById: () => ss } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
ctx.SpreadsheetApp = { openById: () => ss };
ctx._sessUser_ = () => tokenUser;
ctx.readUsers_ = () => users;
ctx.getSetting_ = k => settings[k] || '';
ctx.setSetting_ = (k, v) => { settings[k] = v; return ctx.jsonOut_({ ok: true }); };
ctx.readDeptList_ = () => [{ key: 'kho', label: 'Kho vận' }, { key: 'ketoan', label: 'Kế toán' }, { key: 'trong', label: 'Phòng trống' }];
const dep = { 'Ship Một': 'kho', 'Ship Hai': 'kho', 'Kế Toán': 'ketoan' };
ctx.readSaleDepts_ = () => { const byNorm = {}; Object.keys(dep).forEach(n => { byNorm[ctx._normTxt_(n)] = { name: n, key: dep[n] }; }); return { raw: dep, byNorm }; };
const J = o => JSON.parse(o.getContent());
const as = u => { tokenUser = users.find(x => x.username === u); };
const post = (a, d) => J(ctx.crmOrderDoPost_(a, Object.assign({ token: 't' }, d)));
let seq = 0;
const mkOrder = (u, extra) => { as(u); const r = post('crmOrderSave', { refKey: 'R' + (++seq), order: Object.assign({ phone: '09430283' + String(10 + seq), custName: 'Khách ' + seq, items: [{ name: 'Vòng ngọc', qty: 1, price: 14000000 }] }, extra || {}) }); ok(r.ok, 'tạo đơn: ' + JSON.stringify(r).slice(0, 200)); return r; };
const st = (u, orderId, status, extra) => { as(u); return post('crmOrderStatus', Object.assign({ orderId, status }, extra || {})); };
const list = u => { as(u); return J(ctx.crmOrderDoGet_('crmOrders', { token: 't', limit: 500 })); };
const get = id => list('boss').orders.find(o => o.orderId === id);
const NT = () => (sheets['Notifications'] ? sheets['Notifications'].rows.slice(1) : []).map(r => ({ to: r[1], from: r[2], kind: r[3], refType: r[4], refId: r[5], text: r[7] }));
const since = n => NT().slice(n);
const tos = a => a.map(x => x.to).sort().join(',');
const hands = () => (sheets['Đơn CRM chuyển'] ? sheets['Đơn CRM chuyển'].rows.slice(1) : []);

// 1) nhận ra người duyệt mặc định theo tên (có dấu, dạng NFD, username), bỏ tài khoản khoá/test
const ap = list_ => ctx._crmApprovers_(list_).map(u => u.username).join(',');
ok(ap(ctx._crmUsers_()) === 'thom', 'mặc định = Thơm XuXi, bỏ tài khoản đã khoá: ' + ap(ctx._crmUsers_()));
ok(ap([U('a', 'Thơm Xuxi'.normalize('NFD'), 'cs'), U('thom_xuxi', 'T', 'cs'), U('b', 'Thơm', 'cs'), U('c', 'X', 'cs', { names: ['THƠM XUXI'] })]) === 'a,thom_xuxi,c', 'khớp NFD/username/bí danh, không khớp mỗi chữ "Thơm"');

// 2) ai cũng tạo được đơn → đơn 'Mới' (chờ duyệt), chuông cho người duyệt
let n = NT().length; let r = mkOrder('hoa'); const A = r.order.orderId;
ok(r.order.status === 'Mới' && r.approvers.join() === 'Thơm XuXi', 'đơn mới chờ duyệt: ' + JSON.stringify(r.approvers));
let m = since(n); ok(m.length === 1 && m[0].to === 'thom' && m[0].refType === 'crmorder' && m[0].refId === A && m[0].kind === 'crmorder' && /Đơn chờ duyệt: .*14\.000\.000đ/.test(m[0].text), 'chuông người duyệt: ' + JSON.stringify(m));
n = NT().length; as('hoa'); r = post('crmOrderSave', { refKey: 'R1', order: { phone: '0943028311', items: [{ name: 'x', qty: 1, price: 1 }] } }); ok(r.duplicate && since(n).length === 0, 'bấm Lưu 2 lần không báo chuông 2 lần');
['ceo1', 'an', 'ship1', 'kt'].forEach(u => { const x = mkOrder(u === 'ceo1' ? 'an' : u); ok(x.order.status === 'Mới', u + ' tạo được đơn'); });
n = NT().length; const T0 = mkOrder('thom').order.orderId; ok(since(n).length === 0, 'người duyệt tự tạo đơn thì không tự báo mình');

// 3) không phải người duyệt: không duyệt được (kể cả chủ đơn, CEO chỉ xem); chủ đơn vẫn Hủy được đơn của mình
['hoa', 'an', 'ceo1', 'ship1'].forEach(u => { const x = st(u, A, 'Đã xác nhận'); ok(!x.ok && x.code === 'APPROVAL' && /Thơm XuXi/.test(x.error), u + ' không duyệt được: ' + JSON.stringify(x)); });
ok(get(A).status === 'Mới', 'vẫn chờ duyệt');
const H = mkOrder('hoa').order.orderId; n = NT().length; ok(st('hoa', H, 'Hủy', { note: 'đặt nhầm' }).ok && since(n).length === 0, 'chủ đơn tự hủy đơn chờ duyệt, không tự báo mình');

// 4) chuyển sai (phòng lạ / phòng trống / tài khoản lạ) → không duyệt, không ghi gì
const bad = h => st('thom', A, 'Đã xác nhận', { handoff: h });
ok(/Không thấy phòng ban/.test(bad({ depts: ['xyz'] }).error) && /Phòng trống chưa có tài khoản/.test(bad({ depts: ['kho', 'trong'] }).error) && /Không thấy tài khoản/.test(bad({ users: ['ma'] }).error), 'chặn người nhận sai');
ok(get(A).status === 'Mới' && hands().length === 0, 'lỗi người nhận thì đơn vẫn chờ duyệt');

// 5) Thơm Xuxi duyệt + chuyển Kho vận + Kế toán
n = NT().length; r = bad({ depts: ['kho'], users: ['kt', 'ship1'], note: 'Gói quà, giao trong hôm nay' });
ok(r.ok && r.order.status === 'Đã xác nhận' && r.order.statusBy === 'thom' && r.handoff.sent === 3 && r.handoff.userNames.join('|') === 'Ship Một|Ship Hai|Kế Toán', 'duyệt + chuyển: ' + JSON.stringify(r.handoff));
ok(r.handoffs.length === 1 && r.handoffs[0].depts.join() === 'Kho vận' && r.handoffs[0].users.join() === 'ship1,ship2,kt' && r.handoffs[0].byName === 'Thơm XuXi' && hands().length === 1, 'ghi lịch sử chuyển: ' + JSON.stringify(r.handoffs));
m = since(n); ok(tos(m) === 'hoa,kt,ship1,ship2' && m.every(x => x.refId === A && x.refType === 'crmorder') && /Đơn cần xử lý: .*Gói quà/.test(m.find(x => x.to === 'ship1').text) && /Đơn đã được duyệt/.test(m.find(x => x.to === 'hoa').text), 'chuông bộ phận + chủ đơn: ' + JSON.stringify(m));

// 6) người nhận: xem được đơn được chuyển (không xem đơn khác), đổi giao/hoàn được, không Hủy được; người ngoài không đụng được
let g = list('ship2'); ok(g.orders.map(o => o.orderId).join() === A && g.approver === false && !g.depts && !g.people && g.orders[0].handoffs[0].note === 'Gói quà, giao trong hôm nay', 'người nhận chỉ thấy đơn được chuyển: ' + JSON.stringify(g.orders.map(o => o.orderId)));
ok(!st('ship2', A, 'Hủy', { note: 'x' }).ok, 'người nhận không Hủy được');
ok(!st('an', A, 'Đang giao').ok, 'người ngoài không đổi được');
ok(st('ship2', A, 'Đang giao').ok && st('ship1', A, 'Đã giao').ok && st('kt', A, 'Hoàn', { note: 'khách trả' }).ok, 'người nhận đổi giao → đã giao → hoàn');
const V = mkOrder('hoa').order.orderId; ok(st('boss', V, 'Đã xác nhận', { handoff: { users: ['ceo1'] } }).ok, 'admin duyệt dự phòng + chuyển cho tài khoản chỉ xem');
ok(!st('ceo1', V, 'Đang giao').ok, 'tài khoản chỉ xem được chuyển đơn vẫn không đổi trạng thái');

// 7) chuyển bước tiếp theo sau khi duyệt
const fw = (u, id, handoff) => { as(u); return post('crmOrderForward', { orderId: id, handoff }); };
ok(fw('hoa', V, { depts: ['kho'] }).code === 'FORBIDDEN', 'chỉ người duyệt/admin chuyển');
ok(/chưa duyệt/.test(fw('thom', T0, { depts: ['kho'] }).error), 'đơn chưa duyệt không chuyển được');
ok(/Chưa chọn/.test(fw('thom', V, { note: 'x' }).error) && /Khong tim thay/.test(fw('thom', 'CRM000000-0000', { depts: ['kho'] }).error), 'thiếu người nhận / mã đơn sai');
n = NT().length; r = fw('thom', V, { depts: ['ketoan'] }); ok(r.ok && r.handoff.sent === 1 && r.handoffs.length === 2 && tos(since(n)) === 'kt', 'chuyển thêm cho Kế toán: ' + JSON.stringify(r));
ok(list('kt').orders.some(o => o.orderId === V), 'Kế toán thấy đơn vừa chuyển');
n = NT().length; ok(st('thom', V, 'Hủy', { note: 'khách bỏ' }).ok && tos(since(n)) === 'hoa', 'người duyệt Hủy đơn của người khác → báo chủ đơn');

// 8) người duyệt thấy mọi đơn + danh sách phòng ban/người nhận; admin thấy thêm cấu hình người duyệt
g = list('thom'); ok(g.approver && g.scope === 'all' && g.total === list('boss').total && g.depts.map(d => d.key + d.count).join() === 'kho2,ketoan1,trong0' && g.people.length === 8 && !g.approverUsers, 'dữ liệu cho người duyệt: ' + JSON.stringify(g.depts));
ok(list('boss').approverUsers.join() === 'thom', 'admin thấy người duyệt hiện tại');
g = list('hoa'); ok(!g.approver && g.approvers.join() === 'Thơm XuXi' && !g.depts, 'người thường chỉ thấy tên người duyệt');

{ as('thom'); const w = J(ctx.crmOrderDoGet_('crmOrders', { token: 't', status: 'Mới', limit: 500 })); ok(w.total > 0 && w.orders.every(o => o.status === 'Mới') && w.total === list('boss').orders.filter(o => o.status === 'Mới').length, 'lọc đơn chờ duyệt: ' + w.total); }

// 9) đổi người duyệt: chỉ admin
as('thom'); ok(post('crmOrderApprovers', { users: ['an'] }).code === 'FORBIDDEN' && !settings.crmOrderApprovers, 'người duyệt không tự đổi được cấu hình');
as('boss'); r = post('crmOrderApprovers', { users: ['an'] }); ok(r.ok && r.approvers.join() === 'An', 'admin chọn An');
const B = mkOrder('hoa').order.orderId; ok(st('thom', B, 'Đã xác nhận').code === 'APPROVAL' && st('an', B, 'Đã xác nhận').ok, 'An duyệt được, Thơm không còn quyền');
as('boss'); r = post('crmOrderApprovers', { users: [] }); ok(r.ok && r.approvers.join() === 'Thơm XuXi', 'để trống → về mặc định');
// ghi thẳng Settings qua setSetting phải là admin
ctx._bizRulesWriteDenied_ = () => ({ error: 'chi admin' });
let dp = J(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'setSetting', token: 't', key: 'crmOrderApprovers', value: 'hoa' }) }, parameter: {} }));
ok(/chi admin/.test(dp.error || "") && !settings.crmOrderApprovers, 'setSetting crmOrderApprovers bị chặn nếu không phải admin: ' + JSON.stringify(dp));
dp = J(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'setSetting', token: 't', key: 'amisCfg', value: '{"nvDefault":"X"}' }) }, parameter: {} }));
ok(/chi admin/.test(dp.error || "") && !settings.amisCfg, 'setSetting amisCfg (cấu hình xuất HĐ AMIS dùng chung) bị chặn nếu không phải admin: ' + JSON.stringify(dp));
as('boss'); dp = J(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'crmOrderApprovers', token: 't', users: ['an'] }) }, parameter: {} }));
ok(dp.ok && settings.crmOrderApprovers === 'an', 'doPost điều hướng crmOrderApprovers: ' + JSON.stringify(dp)); settings.crmOrderApprovers = '';
dp = J(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'crmOrderForward', token: 't', orderId: B, handoff: { depts: ['kho'] } }) }, parameter: {} }));
ok(dp.ok && dp.handoff.sent === 2, 'doPost điều hướng crmOrderForward: ' + JSON.stringify(dp));

// 10) chưa có tài khoản Thơm Xuxi → chỉ admin duyệt, chuông về admin
users.find(x => x.username === 'thom').locked = true; n = NT().length; r = mkOrder('hoa');
ok(r.approvers.length === 0 && tos(since(n)) === 'boss' && /chờ admin duyệt/.test(st('hoa', r.order.orderId, 'Đã xác nhận').error) && st('boss', r.order.orderId, 'Đã xác nhận').ok, 'không có người duyệt → admin: ' + tos(since(n)));
console.log('ALL CRM ORDER APPROVAL TESTS PASSED');

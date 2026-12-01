#!/usr/bin/env node
// Test LUỒNG TRẠNG THÁI ĐƠN CRM DO ADMIN VẼ (gas_v13.js): mặc định = luồng cũ; chỉ admin lưu; luật khoá cứng (kho/điểm/duyệt); cấu hình hỏng → mặc định; crmOrderStatus chạy theo luồng vừa vẽ.
// Chạy: node tools/test-crm-order-flow.js -> "ALL CRM ORDER FLOW TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const sheets = {};
function mkSheet() { return { rows: [], getLastRow() { return this.rows.length; }, getMaxColumns() { return 30; }, getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.length), 0); }, appendRow(r) { this.rows.push(r.slice()); }, setFrozenRows() {}, insertColumnsAfter() {},
  getRange(r, c, nr, nc) { const s = this; return { getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const x = s.rows[r - 1 + i] || [], row = []; for (let j = 0; j < nc; j++) row.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); o.push(row); } return o; },
    setValues: v => { for (let i = 0; i < v.length; i++) { s.rows[r - 1 + i] = s.rows[r - 1 + i] || []; for (let j = 0; j < v[i].length; j++) s.rows[r - 1 + i][c - 1 + j] = v[i][j]; } }, setNumberFormat() { return this; }, setFontWeight() { return this; }, setBackground() { return this; } }; } }; }
const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet()) };
let tokenUser = { role: 'sale', username: 'hoa' };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, RegExp,
  Logger: { log() {} }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
  Utilities: { getUuid: () => 'x', formatDate: () => '261117120000' }, SpreadsheetApp: { openById: () => ss } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
ctx.SpreadsheetApp = { openById: () => ss };
ctx._sessUser_ = () => tokenUser;
const J = o => JSON.parse(o.getContent());
const rowsOf = n => (sheets[n] ? sheets[n].rows.slice(1) : []);
const save = (order, refKey) => J(ctx.crmOrderDoPost_('crmOrderSave', { token: 't', order, refKey }));
const list = (p) => J(ctx.crmOrderDoGet_('crmOrders', Object.assign({ token: 't' }, p || {})));
const base = { phone: '0943028399', custName: 'Đỗ hằng', source: 'Online', warehouse: 'KHO ONLINE', saleName: 'linhTT1997', tags: ['linhTT1997'], items: [{ code: 'DTTT-CT-TYPE B', name: 'DÂY TREO THÂN TÀI NGỌC CẨM THẠCH TYPE B', qty: 1, price: 990000, discType: 'pct', discValue: 10 }], shipFee: 40000, paid: 300000 };



// Cấu hình giả: Settings trong bộ nhớ (không đụng sheet)
const store = {}; ctx.getSetting_ = k => (store[k] === undefined || store[k] === '' ? null : store[k]); ctx.setSetting_ = (k, v) => { store[k] = v; };
const flowGet = () => J(ctx.crmOrderDoGet_('crmOrderFlow', { token: 't' }));
const flowSave = (edges) => J(ctx.crmOrderDoPost_('crmOrderFlowSave', { token: 't', edges }));
const J2 = JSON.stringify;
const DEF = { 'Mới': ['Đã xác nhận', 'Hủy'], 'Đã xác nhận': ['Đang giao', 'Hủy'], 'Đang giao': ['Đã giao', 'Hoàn', 'Hủy'], 'Đã giao': ['Hoàn'], 'Hủy': [], 'Hoàn': [] };
// 1) mặc định = luồng cũ; xem được bởi mọi tài khoản đăng nhập, canEdit chỉ admin
tokenUser = { role: 'sale', username: 'hoa' };
let g = flowGet(); ok(g.ok && J2(g.flow) === J2(DEF) && g.custom === false && g.canEdit === false, 'mặc định = luồng cũ: ' + J2(g).slice(0, 200));
tokenUser = { role: 'admin', username: 'boss' }; ok(flowGet().canEdit === true, 'admin canEdit');
tokenUser = null; ok(J(ctx.crmOrderDoGet_('crmOrderFlow', { token: 'x' })).code === 'AUTH', 'chưa đăng nhập bị chặn');
// 2) chỉ admin lưu
tokenUser = { role: 'sale', username: 'hoa' }; let r = flowSave({ 'Đã xác nhận': ['Đã giao'] }); ok(!r.ok && r.code === 'FORBIDDEN' && !store.crmOrderFlow, 'sale không vẽ được luồng');
tokenUser = { role: 'leader', username: 'tn' }; r = flowSave({ 'Đã xác nhận': ['Đã giao'] }); ok(!r.ok && r.code === 'FORBIDDEN', 'trưởng nhóm cũng không');
// 3) admin vẽ: cho phép "Đã xác nhận → Đã giao" (bỏ qua Đang giao)
tokenUser = { role: 'admin', username: 'boss' };
r = flowSave({ 'Đã xác nhận': ['Đang giao', 'Đã giao', 'Hủy'] }); ok(r.ok && r.flow['Đã xác nhận'].join() === 'Đang giao,Đã giao,Hủy', 'lưu luồng mới: ' + J2(r));
ok(ctx._crmStatusCheck_('Đã xác nhận', 'Đã giao', '') === '', 'luồng mới có hiệu lực ở máy chủ: Đã xác nhận → Đã giao');
ok(flowGet().custom === true && JSON.parse(store.crmOrderFlow).updatedBy === 'boss', 'custom=true, ghi người sửa');
// 4) khoá cứng: không vẽ được những mũi tên nguy hiểm
const bad = (edges, re, label) => { const x = flowSave(edges); ok(!x.ok && re.test(x.error), label + ': ' + J2(x)); };
bad({ 'Đã xác nhận': ['Đã xác nhận'] }, /Không vẽ được/, 'tự trỏ vào mình');
bad({ 'Đang giao': ['Mới'] }, /Không vẽ được/, 'quay về Mới');
bad({ 'Đang giao': ['Đã xác nhận', 'Đã giao'] }, /Không vẽ được/, 'vòng lại Đã xác nhận (trừ kho 2 lần)');
bad({ 'Đã xác nhận': [] }, /ít nhất 1 đường/, 'Đã xác nhận không đường ra (kẹt đơn)');
bad({ 'Đang giao': [] }, /ít nhất 1 đường/, 'Đang giao không đường ra');
bad({ 'Đã xác nhận': ['Hủy'], 'Đang giao': ['Hủy'] }, /Đã giao/, 'không còn đường tới Đã giao');
bad({ 'Đã xác nhận': 'Hủy' }, /không hợp lệ/, 'sai kiểu');
bad({ 'Đã xác nhận': ['Bay màu', 'Đang giao'] }, /Không vẽ được/, 'trạng thái lạ');
ok(ctx._crmStatusCheck_('Đã xác nhận', 'Đã giao', '') === '', 'lưu lỗi KHÔNG làm mất luồng đang chạy');
// 5) 'Hủy'/'Hoàn' vẫn cuối, 'Mới' vẫn chỉ → Đã xác nhận/Hủy, dù cấu hình có cố ghi đè trực tiếp
store.crmOrderFlow = J2({ edges: { 'Mới': ['Đã giao'], 'Hủy': ['Mới'], 'Hoàn': ['Đã giao'], 'Đã xác nhận': ['Đang giao'] } });
ok(J2(ctx._crmFlow_()['Mới']) === J2(['Đã xác nhận', 'Hủy']) && ctx._crmFlow_()['Hủy'].length === 0 && ctx._crmFlow_()['Hoàn'].length === 0, 'cấu hình ghi đè trực tiếp vào Mới/Hủy/Hoàn bị bỏ qua');
// 6) cấu hình hỏng / thiếu → mặc định, không nổ
store.crmOrderFlow = '{hong'; ok(J2(ctx._crmFlow_()) === J2(DEF), 'JSON hỏng → mặc định');
store.crmOrderFlow = J2({ edges: { 'Đã xác nhận': [], 'Đang giao': [] } }); ok(J2(ctx._crmFlow_()) === J2(DEF), 'cấu hình làm kẹt đơn → mặc định');
delete store.crmOrderFlow;
const st = (orderId, status, note) => J(ctx.crmOrderDoPost_('crmOrderStatus', { token: 't', orderId, status, note }));
// 7) luồng mới đi qua crmOrderStatus thật: đổi trạng thái theo luồng đã vẽ + chặn mũi tên không vẽ; kho/điểm vẫn chạy theo tên trạng thái
tokenUser = { role: 'sale', username: 'hoa' }; const A = save(base, 'F1').order.orderId;
tokenUser = { role: 'admin', username: 'boss' }; ok(st(A, 'Đã xác nhận').ok, 'duyệt');
ok(!st(A, 'Đã giao').ok, 'luồng mặc định: chưa cho Đã xác nhận → Đã giao');
ok(flowSave({ 'Đã xác nhận': ['Đang giao', 'Đã giao', 'Hủy'] }).ok, 'admin vẽ thêm mũi tên');
r = st(A, 'Đã giao'); ok(r.ok && r.order.status === 'Đã giao', 'luồng vừa vẽ: Đã xác nhận → Đã giao chạy thật: ' + J2(r).slice(0, 150));
ok(!st(A, 'Hủy', 'x').ok, 'Đã giao vẫn chỉ → Hoàn');
ok(flowSave(null).reset === true && J2(flowGet().flow) === J2(DEF), 'đặt lại = về luồng mặc định');
// 8) danh sách đơn kèm luồng đang áp dụng để web vẽ nút theo đúng luồng
ok(J2(list().flow) === J2(DEF), 'crmOrders trả kèm flow');
console.log('ALL CRM ORDER FLOW TESTS PASSED');

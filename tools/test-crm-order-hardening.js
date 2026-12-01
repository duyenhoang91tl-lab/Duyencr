#!/usr/bin/env node
// Test ĐƠN CRM (gas_v13.js, bước 1 backend): tính tiền đúng số liệu clip Pancake POS, kiểm dữ liệu, ghi sheet RIÊNG "Đơn CRM" (không đụng DT Tổng), chống bấm Lưu 2 lần, quyền xem.
// Chạy: node tools/test-crm-order.js -> "ALL CRM ORDER TESTS PASSED".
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


const P = (order, role, more) => { tokenUser = { role: role || 'sale', username: 'hoa', name: 'Hoa' }; return J(ctx.crmOrderDoPost_('crmOrderSave', Object.assign({ token: 't', order }, more || {}))); };
const mk = (extra, items) => Object.assign({}, base, extra || {}, items ? { items } : {});
const one = (price, qty, extra) => mk(Object.assign({ shipFee: 0, paid: 0 }, extra || {}), [{ name: 'A', qty: qty == null ? 1 : qty, price }]);
// 1) clip chuẩn vẫn đúng (không vỡ vì siết)
let r = P(mk()); ok(r.ok && r.order.total === 931000 && r.order.due === 631000, 'clip: 931.000 / còn thiếu 631.000');
// 2) tài khoản CHỈ XEM (CEO, vai trò gốc viewer): không tạo được đơn, không ghi sheet; admin/sale/cs vẫn tạo được
const n0 = rowsOf('Đơn CRM').length;
r = P(mk(), 'ceo'); ok(!r.ok && r.code === 'FORBIDDEN' && /chi xem/.test(r.error), 'CEO bị chặn tạo đơn: ' + JSON.stringify(r).slice(0, 100));
ok(rowsOf('Đơn CRM').length === n0, 'CEO bị chặn thì không ghi đơn nào');
['sale', 'cs', 'admin', 'leader'].forEach(role => ok(P(mk(), role).ok, 'vai trò ' + role + ' vẫn tạo được đơn'));
// đơn của người khác: CEO không đổi được trạng thái
const oid = P(mk({}), 'sale').order.orderId; tokenUser = { role: 'ceo', username: 'boss', name: 'Boss' };
r = J(ctx.crmOrderDoPost_('crmOrderStatus', { token: 't', orderId: oid, status: 'Hủy', note: 'x' })); ok(!r.ok, 'CEO không đổi được trạng thái đơn');
// 3) SĐT khách phải là số di động VN hợp lệ
['123', '12345', '0943028399999', '0123456789', '0000000000'].forEach(p => { r = P(mk({ phone: p })); ok(!r.ok && /khong hop le/.test(r.error), 'SĐT sai bị từ chối: ' + p + ' → ' + (r.error || 'ĐƯỢC NHẬN!')); });
['0943028399', '+84 943 028 399', '84943028399', '943028399', '0943.028.399'].forEach(p => { r = P(mk({ phone: p })); ok(r.ok && r.order.phone === '0943028399', 'SĐT hợp lệ chuẩn hoá: ' + p); });
r = P(mk({ recvPhone: '12345' })); ok(!r.ok && /nhan hang/.test(r.error), 'SĐT nhận hàng sai bị từ chối');
r = P(mk({ recvPhone: '' })); ok(r.ok && r.order.recvPhone === '0943028399', 'SĐT nhận để trống → lấy SĐT khách');
// 4) số nhập sai: báo lỗi RÕ, không âm thầm thành 0đ / 15 / 25
r = P(one('1.500.000')); ok(r.ok && r.order.total === 1500000, 'giá kiểu Việt "1.500.000" = 1,5 triệu (trước đây 0đ): ' + JSON.stringify(r).slice(0, 90));
r = P(one('1500000')); ok(r.ok && r.order.total === 1500000, 'giá chuỗi số thường');
r = P(one(1500000.4)); ok(r.ok && r.order.total === 1500000, 'giá lẻ làm tròn');
[['1,5', 1], ['abc', 1], [1000, '2,5'], [1000, 'hai'], ['1.5.0', 1], ['Infinity', 1]].forEach(([pr, q]) => { r = P(one(pr, q)); ok(!r.ok && /khong hop le/.test(r.error), 'số sai bị từ chối: giá=' + pr + ' sl=' + q + ' → ' + (r.error || 'ĐƯỢC NHẬN!')); });
['shipFee', 'surcharge', 'paid', 'discValue'].forEach(k => { r = P(mk({ [k]: '1,5' })); ok(!r.ok && /khong hop le/.test(r.error), 'ô đơn "' + k + '" sai bị từ chối'); });
r = P(mk({}, [{ name: 'A', qty: 1, price: 1000, taxPct: '10%' }])); ok(!r.ok, 'thuế "10%" (có ký tự lạ) bị từ chối');
r = P(mk({}, [{ name: 'A', qty: 1, price: 1000, discValue: 'x' }])); ok(!r.ok, 'giảm dòng "x" bị từ chối');
r = P(mk({ shipFee: '', surcharge: null, paid: undefined, discValue: '' })); ok(r.ok, 'ô để trống/null/undefined = 0, không lỗi');
// 5) số vô lý (gõ thừa số 0)
r = P(one(1e9, 1e9)); ok(!r.ok && /qua lon/.test(r.error), 'sl 1 tỷ bị chặn');
r = P(one(1000, 10000)); ok(!r.ok && /qua lon/.test(r.error), 'sl 10.000 bị chặn');
r = P(one(1000, 9999)); ok(r.ok && r.order.total === 9999000, 'sl 9.999 vẫn được');
r = P(one(1000000001, 1)); ok(!r.ok && /don gia qua lon/.test(r.error), 'giá > 1 tỷ/dòng bị chặn');
r = P(one(1000000000, 1)); ok(r.ok && r.order.total === 1000000000, 'giá đúng 1 tỷ vẫn được');
r = P(mk({ shipFee: 2e9 })); ok(!r.ok && /qua lon/.test(r.error), 'phí ship 2 tỷ bị chặn');
r = P(mk({ shipFee: 1e9, surcharge: 0 }, [{ name: 'A', qty: 9999, price: 1e9 }])); ok(!r.ok && /Tong don qua lon/.test(r.error), 'tổng > 100 tỷ bị chặn');
// 6) những thứ vốn đúng vẫn đúng: giảm % > 100 chặn ở 100%, trả quá tổng thì còn thiếu 0, SL 0.9 bị từ chối, thiếu SĐT
r = P(mk({ discType: 'pct', discValue: 150, paid: 0 })); ok(r.ok && r.order.orderDiscount === 891000 && r.order.total === 40000, 'giảm 150% chỉ giảm tối đa 100% tiền hàng');
// Chuyển khoản THỪA so với tổng đơn: CHẶN (Duyên chốt 1/12), không ghi đơn
const nOv = rowsOf('Đơn CRM').length;
r = P(mk({ paid: 99999999 })); ok(!r.ok && r.code === 'OVERPAID' && /thua/.test(r.error), 'CK thừa bị chặn: ' + JSON.stringify(r).slice(0, 140));
r = P(mk({ paid: 931001 })); ok(!r.ok && r.code === 'OVERPAID', 'CK thừa 1đ cũng bị chặn');
r = P(mk({ paid: 931000 })); ok(r.ok && r.order.due === 0, 'CK đúng bằng tổng → được, còn thiếu 0');
r = P(mk({ paid: 0 })); ok(r.ok && r.order.due === 931000, 'chưa CK → được');
ok(rowsOf('Đơn CRM').length === nOv + 2, 'đơn bị chặn không ghi sheet (chỉ 2 đơn hợp lệ ở trên)');
r = P(one(1000, 0.9)); ok(!r.ok, 'SL 0.9 bị từ chối');
r = P(mk({ phone: '' })); ok(!r.ok && /Thieu so dien thoai/.test(r.error), 'thiếu SĐT');
console.log('ALL CRM ORDER HARDENING TESTS PASSED');

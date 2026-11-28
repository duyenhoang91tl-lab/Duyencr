#!/usr/bin/env node
// Test ĐƠN POS CHỈ XEM (gas_v13.js action posOrders): tách dòng SP từ 3 chuỗi nối, trường hiển thị, lọc SĐT/ngày, phân quyền như Đơn CRM, KHÔNG ghi sheet.
// Chạy: node tools/test-pos-orders.js -> "ALL POS ORDERS TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
let writes = 0; const sheet = { getLastRow: () => 1, getMaxColumns: () => 30, getLastColumn: () => 1, appendRow() { writes++; }, getRange: () => ({ getValues: () => [], setValues() { writes++; }, setNumberFormat() { return this; } }), setFrozenRows() {}, getName: () => 'x' };
const ss = { getSheetByName: () => sheet, insertSheet: () => sheet };
let tokenUser = { role: 'admin', username: 'admin', name: 'Admin' };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, RegExp,
  Logger: { log() {} }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
  Utilities: { getUuid: () => 'x', formatDate: () => '261117120000' }, SpreadsheetApp: { openById: () => ss } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
ctx.SpreadsheetApp = { openById: () => ss }; ctx._sessUser_ = () => tokenUser;
const J = o => JSON.parse(o.getContent());
const R1 = { posRow: 10, ngayTaoDon: '27/11/2026', khachHang: 'Lan', soDienThoai: '0912345678', nguonDon: 'Facebook', theSale: 'anhNP1999, Đang giao hàng', trangThai: 'Đang giao hàng',
  sanPham: 'Nhẫn A, Vòng B', maSanPham: 'N01;V02', soLuong: '1, 2', giaTriSauGiam: 1500000, cod: 1200000, marketer: 'mkt1', ghiChu: 'Đơn M44756 ghép', tienTraTruoc: 300000, giaNiemYet: 1700000 };
const R2 = { posRow: 11, ngayTaoDon: '26/11/2026', khachHang: 'Mai', soDienThoai: '+84987654321', nguonDon: 'Zalo', theSale: 'dungnguyen1995, bichnguyen1993, Giao không thành', trangThai: 'Hoàn',
  sanPham: 'Dây treo, thân tài, ngọc', maSanPham: 'D1', soLuong: '1', giaTriSauGiam: 500000, cod: 0, marketer: '', ghiChu: '', tienTraTruoc: 0, giaNiemYet: 0 };
const R3 = { posRow: 12, ngayTaoDon: '20/10/2026', khachHang: 'Hoa', soDienThoai: '0911111111', nguonDon: 'Ads', theSale: 'linhTT1997', trangThai: '', sanPham: 'X', maSanPham: '', soLuong: '3', giaTriSauGiam: 90000, cod: 90000 };
ctx.readDonChiTiet_ = () => [R1, R2, R3];
// ── tách dòng sản phẩm
let v = ctx._posOrderToView_(R1);
ok(v.items.length === 2 && v.items[0].code === 'N01' && v.items[0].name === 'Nhẫn A' && v.items[1].qty === 2 && v.qty === 3 && !v.lineMismatch, 'tách khớp vị trí: ' + JSON.stringify(v.items));
ok(v.saleName === 'anhNP1999' && v.date === '2026-11-27' && v.orderCode === 'M44756' && v.orderId === 'POS-R10', 'sale không lẫn trạng thái, ngày ISO, mã đơn trong ghi chú');
ok(v.total === 1500000 && v.cod === 1200000 && v.paid === 300000 && v.listTotal === 1700000 && v.discount === 200000, 'tiền: sau giảm, COD, trả trước, giảm = niêm yết − sau giảm');
v = ctx._posOrderToView_(R2);
ok(v.lineMismatch && v.items.length === 1 && v.items[0].name === 'Dây treo, thân tài, ngọc' && v.items[0].code === 'D1' && v.items[0].qty === 1, 'tên có dấu phẩy → lệch: giữ nguyên chuỗi tên, không đoán: ' + JSON.stringify(v.items));
ok(v.phone === '0987654321' && v.saleName === 'dungnguyen1995, bichnguyen1993' && v.discount === 0 && v.orderCode === '', 'SĐT chuẩn hoá, 2 sale, không niêm yết → giảm 0');
v = ctx._posOrderToView_({ posRow: 5, ngayTaoDon: '01/11/2026', sanPham: 'A, B, C', maSanPham: 'a1;b2', soLuong: '1,2' });
ok(v.lineMismatch && v.items.length === 2 && v.items[1].code === 'b2' && v.items[1].name === '' && v.productRaw === 'A, B, C' && v.qty === 3, 'nhiều mã + SL khớp nhưng tên lệch → hiện mã+SL, tên gốc ở productRaw');
v = ctx._posOrderToView_({ posRow: 6, sanPham: 'A', maSanPham: 'a1;b2;c3', soLuong: '1,2' }); ok(v.lineMismatch && v.items.length === 1 && v.qty === 3, 'lệch hết → 1 dòng gộp, tổng SL');
v = ctx._posOrderToView_(R3); ok(v.items.length === 1 && v.items[0].name === 'X' && v.items[0].code === '' && v.items[0].qty === 3 && !v.lineMismatch, 'không có mã: tên + SL khớp');
v = ctx._posOrderToView_({ posRow: 1, ngayTaoDon: '', sanPham: '', maSanPham: '', soLuong: '' }); ok(v.items.length === 0 && v.date === '' && v.qty === 0, 'dòng rỗng không vỡ');
// ── action
const get = p => J(ctx.posOrderDoGet_('posOrders', Object.assign({ token: 't' }, p || {})));
let d = get(); ok(d.ok && d.scope === 'all' && d.total === 3 && d.orders.map(o => o.posRow).join() === '10,11,12', 'admin thấy hết, mới nhất trước');
d = get({ phone: '0987654321' }); ok(d.total === 1 && d.orders[0].custName === 'Mai', 'lọc theo SĐT (chuẩn hoá +84)');
d = get({ from: '2026-11-01', to: '2026-11-26' }); ok(d.total === 1 && d.orders[0].posRow === 11, 'lọc khoảng ngày');
d = get({ limit: 1 }); ok(d.total === 3 && d.orders.length === 1, 'limit cắt danh sách nhưng total vẫn đủ');
tokenUser = { role: 'sale', username: 'linhtt', name: 'linhTT1997' }; d = get(); ok(d.scope === 'own' && d.total === 1 && d.orders[0].posRow === 12, 'sale chỉ thấy đơn có tên mình trong Thẻ: ' + JSON.stringify(d.orders.map(o => o.posRow)));
tokenUser = { role: 'sale', username: 'ai-do', name: 'khongco' }; d = get(); ok(d.total === 0, 'người lạ không thấy đơn nào');
ctx._sessUser_ = () => null; d = get(); ok(d.code === 'AUTH', 'chưa đăng nhập bị chặn');
ok(writes === 0, 'KHÔNG ghi sheet nào (chỉ đọc)');
ok(ctx.POS_ORDER_GET_ACTIONS_.posOrders === 1 && /POS_ORDER_GET_ACTIONS_\[action\] === 1\) return posOrderDoGet_/.test(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8')), 'đã đăng ký routing doGet');
console.log('ALL POS ORDERS TESTS PASSED');

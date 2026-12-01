#!/usr/bin/env node
// Test BÁO CÁO ĐƠN THẤT BẠI TRÊN BASE (gas_v13.js posBaseFailed_, _posRevenueBySale_, closePosMonth_): liệt kê đơn Pos bị loại vì gốc Base Thất bại,
// tổng theo sale (ước tính chia đều), tóm tắt lưu vào ảnh chụp chốt tháng, "phát sinh sau chốt". Chạy: node tools/test-pos-base-failed.js -> "ALL POS BASE FAILED TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), DocumentApp: svc(), ContentService: svc(), HtmlService: svc(), console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, RegExp, Logger: { log() {} } };
vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
const run = c => vm.runInContext(c, ctx);
ctx.__calls__ = []; ctx.__ghep__ = []; ctx.__snaps__ = {}; ctx.__saved__ = null;
run(`buildSalesReportB_ = function(f) { __calls__.push(f); return { bySale: [{ name: 'Hoa', giaTri: 7000000 }], totalGiaTri: 7000000, ghep: { gocBiLoai: __ghep__.length, gocBiLoaiFull: __ghep__ } }; };
     _readPosSnapshots_ = function() { return JSON.parse(JSON.stringify(__snaps__)); };
     _todayYm_ = function() { return '2026-12'; };
     _posCanCloseMonth_ = function() { return { ok: true }; };
     setSetting_ = function(k, v) { __saved__ = { k: k, v: JSON.parse(v) }; return { ok: true }; };
     _loyaltyCrmCloseMonth_ = function() { return { ok: true }; };`);
const E1 = { ngay: '05/10/2026', khach: 'K1', sdt: '0900000001', theSale: 'Hoa, Lan', giaPos: 1000000, ma: ['563T10'], ghiChu: '563T10' };
const E2 = { ngay: '06/10/2026', khach: 'K2', sdt: '0900000002', theSale: '', giaPos: 400000, ma: '5T10', ghiChu: '5T10 + 6T10' };
// 1) _posRevenueBySale_: gọi báo cáo B với collectBaseFailed, chỉ trả TÓM TẮT (không kèm danh sách, vì kết quả có thể bị cache)
ctx.__ghep__ = [E1, E2]; ctx.__calls__.length = 0;
let r = run("_posRevenueBySale_('2026-10')");
ok(ctx.__calls__[0].collectBaseFailed === true && ctx.__calls__[0].dateFrom === '2026-10-01' && ctx.__calls__[0].dateTo === '2026-10-31', 'gọi báo cáo B đúng tháng + bật thu gom');
ok(r.total === 7000000 && r.bySale.Hoa === 7000000 && r.baseFailed.soDon === 2 && r.baseFailed.tongGiaTri === 1400000 && !('list' in r.baseFailed), 'tóm tắt 2 đơn / 1.400.000, không kèm danh sách: ' + JSON.stringify(r.baseFailed));
ok(JSON.stringify(r).length < 600, 'kết quả gọn (an toàn khi cache)');
// 2) chốt tháng: lưu tóm tắt vào ảnh chụp + trả về
let c = run("closePosMonth_('2026-10', false)");
ok(c.ok && c.baseFailed.soDon === 2 && ctx.__saved__.k === 'posMonthSnapshots' && ctx.__saved__.v['2026-10'].baseFailed.tongGiaTri === 1400000 && ctx.__saved__.v['2026-10'].total === 7000000, 'chốt tháng lưu baseFailed vào ảnh chụp: ' + JSON.stringify(ctx.__saved__.v['2026-10']));
ctx.__ghep__ = []; c = run("closePosMonth_('2026-09', false)"); ok(c.ok && c.baseFailed.soDon === 0, 'tháng không có đơn bị loại → 0 đơn');
// 3) báo cáo liệt kê
ctx.__ghep__ = [E1, E2]; ctx.__calls__.length = 0; ctx.__snaps__ = {};
r = run("posBaseFailed_('2026-10')");
ok(r.ok && r.month === '2026-10' && r.soDon === 2 && r.tongGiaTri === 1400000 && r.orders.length === 2 && !r.closed && r.phatSinhSauChot === null, 'báo cáo: 2 đơn, 1.400.000, chưa chốt');
ok(r.orders[0].maDon === '563T10' && r.orders[0].sales === 'Hoa, Lan' && r.orders[0].giaPos === 1000000 && r.orders[0].khach === 'K1' && r.orders[1].maDon === '5T10', 'từng đơn: mã đơn, sale, giá Pos, khách');
const by = n => r.bySale.filter(x => x.name === n)[0];
ok(by('Hoa').giaTri === 500000 && by('Lan').giaTri === 500000 && by('Hoa').orders === 1 && by('(chưa gán sale)').giaTri === 400000, 'theo sale (ước tính chia đều): Hoa 500k, Lan 500k, chưa gán 400k: ' + JSON.stringify(r.bySale));
ok(r.bySale.reduce((s, x) => s + x.giaTri, 0) === 1400000, 'tổng theo sale = tổng đơn (không lệch)');
ok(/không trừ thêm lần nữa/.test(r.note), 'ghi chú nói rõ KHÔNG trừ thêm lần nữa');
ok(ctx.__calls__[0].collectBaseFailed === true && ctx.__calls__[0].dateTo === '2026-10-31', 'gọi đúng tháng');
// 4) sau khi chốt: so với lúc chốt → phát sinh sau chốt
ctx.__snaps__ = { '2026-10': { closedAt: '2026-11-01', total: 9e6, bySale: {}, baseFailed: { soDon: 1, tongGiaTri: 1000000 } } };
r = run("posBaseFailed_('2026-10')");
ok(r.closed && r.closedAt === '2026-11-01' && r.atClose.soDon === 1 && r.phatSinhSauChot.soDon === 1 && r.phatSinhSauChot.tongGiaTri === 400000, 'phát sinh sau chốt: +1 đơn, +400.000: ' + JSON.stringify(r.phatSinhSauChot));
ctx.__snaps__ = { '2026-10': { closedAt: '2026-11-01', total: 9e6, bySale: {} } };
r = run("posBaseFailed_('2026-10')"); ok(r.closed && r.phatSinhSauChot === null, 'ảnh chụp cũ (chưa có baseFailed) → không báo phát sinh, không lỗi');
// 5) tháng sai → mặc định THÁNG TRƯỚC (đang ở 2026-12 → 2026-11)
ctx.__calls__.length = 0; run("posBaseFailed_('abc')"); ok(ctx.__calls__[0].dateFrom === '2026-11-01', 'tháng sai → tháng trước');
ctx.__ghep__ = []; r = run("posBaseFailed_('2026-10')"); ok(r.soDon === 0 && r.orders.length === 0 && r.bySale.length === 0 && r.tongGiaTri === 0, 'không có đơn bị loại → báo cáo rỗng, không lỗi');
// 6) mã nguồn: bộ thu gom đầy đủ có ở CẢ HAI chỗ loại đơn (đơn 1 mã + đơn ghép), chỉ bật khi collectBaseFailed → báo cáo B thường không nặng thêm
ok((src.match(/ghepStats\.gocBiLoaiFull\.push\(_gb\)/g) || []).length === 2 && (src.match(/if \(filters\.collectBaseFailed\) ghepStats\.gocBiLoaiFull/g) || []).length === 2, 'thu gom đủ ở cả 2 chỗ loại đơn, có điều kiện collectBaseFailed');
ok(/gocBiLoai: 0, gocBiLoaiList: \[\], gocBiLoaiFull: \[\]/.test(src), 'khởi tạo gocBiLoaiFull');
// 7) route GET
ok(/action === 'posBaseFailed'\) return jsonOut_\(posBaseFailed_\(e\.parameter\.month\)\)/.test(src), 'doGet có route posBaseFailed');
console.log('ALL POS BASE FAILED TESTS PASSED');

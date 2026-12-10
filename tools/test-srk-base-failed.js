#!/usr/bin/env node
// Test khối "Đơn thất bại trên Base" trong Báo cáo K (js/67-report-k.js): chỉ Admin, tải lười (chỉ gọi khi bấm), tóm tắt + bảng theo sale, "phát sinh sau chốt",
// CSV xuất riêng (SĐT giữ số 0, escape), lỗi GAS chưa deploy. Chạy: node tools/test-srk-base-failed.js -> "ALL SRK BASE FAILED TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const calls = []; let reply = null, admin = true, blobs = [];
const ctx = { console, window: null, location: { search: '' }, setTimeout, URL: { createObjectURL: b => { blobs.push(b); return 'blob:x'; } }, Blob: function (parts, o) { this.parts = parts; this.type = o.type; },
  document: { readyState: 'complete', addEventListener() {}, createElement: () => ({ click() {}, remove() {}, set href(v) {}, set download(v) { ctx.__dl = v; } }), body: { appendChild() {} } },
  _srState: { loading: false, kMonth: '2026-10', dataK: null, lastFetchError: '' },
  esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  _srMoney: n => Math.round(n || 0).toLocaleString('en-US') + '₫', _srBarHtml_: d => '<div>BAR' + (d || '') + '</div>',
  _srIsAdmin: () => admin, _srPosMonthClose_() {}, _srLoad() {}, _srFetch: async (a, p, c, t) => { calls.push({ a, p, t }); return reply; } };
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(R('js/67-report-k.js'), ctx, { filename: '67-report-k.js' });
const run = c => vm.runInContext(c, ctx), text = h => h.replace(/<[^>]+>/g, '|').split('|').map(x => x.trim()).filter(Boolean).join(' ');
const D = { ok: true, month: '2026-10', soDon: 2, tongGiaTri: 1400000, closed: true, closedAt: '2026-11-01', atClose: { soDon: 1, tongGiaTri: 1000000 }, phatSinhSauChot: { soDon: 1, tongGiaTri: 400000 },
  bySale: [{ name: 'Hoa', orders: 1, giaTri: 500000 }, { name: 'Lan', orders: 1, giaTri: 500000 }, { name: '(chưa gán sale)', orders: 1, giaTri: 400000 }],
  orders: [{ ngay: '05/10/2026', khach: 'Nguyễn "A"', sdt: '0900000001', sales: 'Hoa, Lan', giaPos: 1000000, maDon: '563T10', ghiChu: '563T10, giao gấp' }, { ngay: '06/10/2026', khach: 'K2', sdt: '0900000002', sales: '', giaPos: 400000, maDon: '5T10', ghiChu: '' }] };
const w = { innerHTML: '' };
// 1) chưa bấm: chỉ có nút, KHÔNG gọi GAS (báo cáo nặng)
run("_srState.kBFWrap = null"); let h = run('_srKBFHtml_()');
ok(h.includes('Đơn thất bại trên Base') && h.includes('Xem tháng 2026-10') && h.includes('_srKBFLoad_()') && !h.includes('Xuất riêng') && calls.length === 0, 'chưa bấm: chỉ nút Xem, không gọi GAS, chưa có nút xuất');
// 2) chỉ Admin
admin = false; ok(run('_srKBFHtml_()') === '', 'không phải Admin → không hiện'); admin = true;
// 3) bấm Xem: gọi posBaseFailed đúng tháng, timeout dài; hiển thị tóm tắt + bảng theo sale + phát sinh sau chốt
reply = D; ctx.renderSalesReportTabK_(w); ok(w.innerHTML.includes('Xem tháng 2026-10'), 'render K có khối mới (admin)');
(async () => {
  await run('_srKBFLoad_()');
  ok(calls[0].a === 'posBaseFailed' && calls[0].p.month === '2026-10' && calls[0].t >= 120000, 'gọi posBaseFailed đúng tháng, timeout dài: ' + JSON.stringify(calls[0]));
  const t1 = text(run('_srKBFHtml_()'));
  ok(t1.includes('2 đơn') && t1.includes('1,400,000₫') && t1.includes('không trừ thêm') && t1.includes('Phát sinh sau chốt 2026-11-01') && t1.includes('1 đơn') && t1.includes('400,000₫'), 'tóm tắt + phát sinh sau chốt: ' + t1);
  ok(t1.includes('Hoa') && t1.includes('Lan') && t1.includes('(chưa gán sale)') && t1.includes('500,000₫') && t1.includes('Xuất riêng'), 'bảng theo sale + nút xuất');
  ok(w.innerHTML.includes('Đang tải') === false, 'render K cũ không bị ảnh hưởng');
  // 4) CSV xuất riêng
  run('_srKBFCsv_()'); const csv = blobs[0].parts[0]; ok(blobs[0].type.startsWith('text/csv') && ctx.__dl === 'DonThatBaiBase_2026-10.csv', 'tên file');
  const lines = csv.replace('\ufeff', '').split('\n');
  ok(lines[0] === '"Ngày","Khách","SĐT","Sale","Giá Pos","Mã đơn","Ghi chú"', 'tiêu đề CSV: ' + lines[0]);
  ok(lines[1] === '"05/10/2026","Nguyễn ""A""","=""0900000001""","Hoa, Lan",1000000,"563T10","563T10, giao gấp"', 'dòng 1: escape ngoặc kép, SĐT giữ số 0, ghi chú có dấu phẩy: ' + lines[1]);
  ok(lines[3] === '"TỔNG 2 đơn","","","",1400000,"",""' && lines.length === 4 && csv.charCodeAt(0) === 0xFEFF, 'dòng tổng + BOM UTF-8');
  // 5) đổi tháng K → khối không hiện dữ liệu của tháng khác
  run("_srState.kMonth = '2026-09'"); const t2 = text(run('_srKBFHtml_()')); ok(t2.includes('Xem tháng 2026-09') && !t2.includes('1,400,000₫'), 'đổi tháng: không hiện dữ liệu tháng cũ');
  run("_srState.kMonth = '2026-10'");
  // 6) tháng không có đơn → báo 0 đơn, không bảng, không nút xuất
  reply = Object.assign({}, D, { soDon: 0, tongGiaTri: 0, orders: [], bySale: [], phatSinhSauChot: null }); await run('_srKBFLoad_()');
  const t3 = text(run('_srKBFHtml_()')); ok(t3.includes('0 đơn') && !t3.includes('Xuất riêng') && !t3.includes('ước tính chia đều'), 'không có đơn: 0 đơn, không bảng/nút xuất');
  // 7) lỗi: GAS chưa deploy / mất mạng
  reply = { error: 'Unknown action' }; await run('_srKBFLoad_()'); ok(text(run('_srKBFHtml_()')).includes('Unknown action'), 'lỗi từ GAS hiện ra');
  reply = null; await run('_srKBFLoad_()'); ok(text(run('_srKBFHtml_()')).includes('GAS chưa có action posBaseFailed'), 'không có phản hồi → gợi ý deploy GAS');
  // 8) khi đang tải: nút bị khoá
  run("_srState.kBF = { loading: true }"); ok(run('_srKBFHtml_()').includes('disabled') && text(run('_srKBFHtml_()')).includes('Đang tải'), 'đang tải: khoá nút');
  console.log('ALL SRK BASE FAILED TESTS PASSED');
})().catch(e => { console.error(e); process.exit(1); });

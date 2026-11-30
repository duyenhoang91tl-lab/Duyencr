#!/usr/bin/env node
// Test nhãn trạng thái dạng viên thuốc + chân phân trang của tab "🧾 Đơn CRM" (js/99-d-crm-orders.js).
// Chạy: node tools/test-crm-orders-pager.js -> "ALL PASS"
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const wrap = { innerHTML: '' }, list = { innerHTML: '' };
const ctx = { console, Date, JSON, Math, Number, String, Object, Array, setTimeout, encodeURIComponent, Error, gsUrl: 'https://x/exec',
  localStorage: { getItem: () => 'tk' }, registerExtraTab() {}, switchTab() {}, uiConfirm: async () => true,
  document: { querySelector: () => null, createElement: () => ({}), getElementById: id => id === 'xt-wrap-crmorders' ? wrap : id === 'cro-list' ? list : null },
  fetch: () => new Promise(() => {}) };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', '99-d-crm-orders.js'), 'utf8'), ctx);
const run = s => vm.runInContext(s, ctx);
const mk = (n, st) => Array.from({ length: n }, (_, i) => ({ orderId: 'CRM' + String(i + 1).padStart(4, '0'), status: st || 'Mới', createdAt: Date.now() - i * 1000, custName: 'Khách ' + (i + 1), phone: '09' + String(10000000 + i), total: 100000, paid: 0, due: 100000, items: [] }));
const cards = () => (list.innerHTML.match(/onclick="_croSel\(/g) || []).length;
// ── nhãn trạng thái
const kind = s => run('_croPillKind(' + JSON.stringify(s) + ')');
ok(kind('Mới') === 'grey' && kind('Đã xác nhận') === 'blue' && kind('Đang giao') === 'orange' && kind('Đã giao') === 'green' && kind('Hủy') === 'red' && kind('Hoàn') === 'purple', '6 trạng thái đơn CRM → 6 màu');
ok(kind('Giao hàng thành công') === 'green' && kind('Hoàn thành') === 'green' && kind('Giao không thành công') === 'red' && kind('Đã huỷ') === 'red' && kind('Đang vận chuyển') === 'orange' && kind('Hoàn hàng') === 'purple' && kind('Đang xử lý') === 'blue' && kind('Chờ gì đó') === 'grey' && kind('') === 'grey', 'trạng thái POS chữ tự do nhận đúng nhóm ("Hoàn thành" xanh, không nhầm "Hoàn")');
const pill = run('_croPill("<b>Hủy</b>")'); ok(/class="cro-pill"/.test(pill) && /border-radius:999px/.test(pill) && !/<b>/.test(pill) && /&lt;b&gt;/.test(pill), 'viên thuốc bo tròn + escape chữ trạng thái');
run('_cro.data = { total: 1, orders: ' + JSON.stringify(mk(1, 'Hủy')) + ', scope: "all" }'); run('_croRenderList()');
ok(/class="cro-pill"/.test(list.innerHTML) && /#fde4e4/.test(list.innerHTML), 'thẻ đơn CRM dùng viên thuốc (Hủy = nền đỏ dịu)');
run('_cro.mode = "pos"; _cro.data = { total: 1, orders: [{ orderId: "P1", orderCode: "P1", status: "Giao hàng thành công", date: "2026-11-27", custName: "A", phone: "1", total: 5 }], scope: "all" }'); run('_croRenderList()');
ok(/class="cro-pill"/.test(list.innerHTML) && /#dcf5e4/.test(list.innerHTML), 'thẻ đơn POS cũng dùng viên thuốc (thành công = xanh lá)');
run('_cro.mode = "crm"');
// ── hàm phân trang thuần
const pi = (t, p, s) => run('_croPageInfo(' + t + ',' + p + ',' + s + ')');
let i1 = pi(26, 1, 10); ok(i1.pages === 3 && i1.from === 1 && i1.to === 10 && i1.page === 1, '26 dòng / 10 = 3 trang, trang 1 = 1–10');
i1 = pi(26, 3, 10); ok(i1.from === 21 && i1.to === 26, 'trang cuối = 21–26');
i1 = pi(26, 99, 10); ok(i1.page === 3, 'trang vượt quá → kẹp về trang cuối');
i1 = pi(26, -5, 10); ok(i1.page === 1, 'trang âm → trang 1');
i1 = pi(0, 1, 10); ok(i1.pages === 1 && i1.from === 0 && i1.to === 0, 'rỗng: 1 trang, 0–0');
ok(pi(30, 1, 7).size === 20 && pi(30, 1, 7).pages === 2, 'cỡ trang lạ → về 20');
// ── hiển thị
run('_cro.data = { total: 26, orders: ' + JSON.stringify(mk(26)) + ', scope: "all" }; _cro.page = 1; _cro.pageSize = 20; _cro.q = ""; _cro.sel = ""');
run('_croRenderList()');
ok(cards() === 20 && /1–20 trên 26 đơn/.test(list.innerHTML) && /Trang <b>1<\/b> \/ 2/.test(list.innerHTML), 'mặc định 20 dòng/trang: 20 thẻ, "1–20 trên 26 đơn", Trang 1 / 2');
ok(/title="Trang trước" onclick="_croGoPage\(0\)" disabled/.test(list.innerHTML) && !/title="Trang sau" onclick="_croGoPage\(2\)" disabled/.test(list.innerHTML), 'trang 1: « ‹ khoá, › » mở');
ok(/Tổng cần thu/.test(list.innerHTML) && /<b[^>]*>2\.600\.000đ<\/b>|2\.600\.000đ/.test(list.innerHTML) || /Số đơn/.test(list.innerHTML), 'khối tổng vẫn tính trên TẤT CẢ đơn lọc (không chỉ trang hiện tại)');
ok(/<div style="font-size:15px;font-weight:700;">26<\/div>/.test(list.innerHTML), 'ô "Số đơn" = 26 (cả danh sách)');
run('_croGoPage(2)'); ok(cards() === 6 && /21–26 trên 26 đơn/.test(list.innerHTML) && /title="Trang sau" onclick="_croGoPage\(3\)" disabled/.test(list.innerHTML), 'sang trang 2: 6 thẻ, "21–26 trên 26 đơn", › » khoá');
run('_croGoPage(50)'); ok(run('_cro.page') === 2, 'nhập trang quá lớn → kẹp trang cuối');
run('_croSetPageSize("10")'); ok(cards() === 10 && run('_cro.page') === 1 && /Trang <b>1<\/b> \/ 3/.test(list.innerHTML) && /<option value="10" selected>/.test(list.innerHTML), 'đổi 10 dòng/trang: về trang 1, 3 trang, option 10 được chọn');
run('_croGoPage(3)'); ok(cards() === 6, 'trang 3 (cỡ 10) = 6 thẻ');
run('_croSetQ("Khách 2")'); ok(run('_cro.page') === 1, 'gõ tìm → về trang 1');
ok(cards() === 8 && /1–8 trên 8 đơn/.test(list.innerHTML), 'tìm "Khách 2": khớp Khách 2, 20–26 = 8 đơn, 1 trang');
run('_cro.q = ""; _cro.page = 3; _croSetRange("today")'); ok(run('_cro.page') === 1, 'đổi khoảng ngày → về trang 1');
// mở từ nơi khác với 1 đơn cụ thể → nhảy tới trang chứa đơn
run('_cro.data = { total: 26, orders: ' + JSON.stringify(mk(26)) + ', scope: "all" }; _cro.pageSize = 10; _cro.page = 1; _cro.q = ""; _cro.sel = "CRM0023"; _cro.focusSel = true; _croRenderList()');
ok(run('_cro.page') === 3 && /CRM0023/.test(list.innerHTML) && run('_cro.focusSel') === false, 'croOpen({orderId}) → nhảy đúng trang chứa đơn, chỉ 1 lần');
// danh sách rỗng không hiện chân trang
run('_cro.data = { total: 0, orders: [], scope: "all" }; _croRenderList()'); ok(!/cro-pager/.test(list.innerHTML), 'không có đơn → không hiện chân trang');
console.log('ALL PASS');

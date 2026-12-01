// Test THỪA TIỀN ở màn Tạo đơn (js/99-d-crm-order.js): đã CK > cần thu → hiện cảnh báo VÀ CHẶN lưu (Duyên chốt 1/12), "Còn thiếu" vẫn = 0.
// Chạy: node tools/test-crm-order-overpay.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const w = { gsUrl: 'x', currentUser: { name: 'Hoa' }, registerExtraTab() {}, toast() {}, confirm: () => true, document: { getElementById: () => null, addEventListener() {} },
  fetch: async () => ({ json: async () => ({}) }), Math, Date, Number, String, Object, JSON, isFinite, setTimeout, console, encodeURIComponent };
w.window = w; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js/99-d-crm-order.js'), 'utf8'), w);
const S = paid => ({ phone: '0912345678', items: [{ name: 'SP', qty: 1, price: 1000000, discType: 'amt', discValue: 0 }], paid });
let c = w._coCalc(S(1500000));
ok(c.total === 1000000 && c.due === 0 && c.over === 500000, 'CK 1.500.000 / đơn 1.000.000 → thừa 500.000, còn thiếu 0');
let h = w._coSummaryHtml(c);
ok(h.includes('co-over') && h.includes('THỪA') && h.includes('500.000'), 'tóm tắt hiện cảnh báo thừa 500.000đ');
c = w._coCalc(S(1000000)); ok(c.over === 0 && !w._coSummaryHtml(c).includes('co-over'), 'CK đúng bằng tổng → không cảnh báo');
c = w._coCalc(S(300000)); ok(c.over === 0 && c.due === 700000 && !w._coSummaryHtml(c).includes('co-over'), 'CK thiếu → không cảnh báo thừa, còn thiếu 700.000');
c = w._coCalc(S(0)); ok(c.over === 0 && !w._coSummaryHtml(c).includes('co-over'), 'chưa CK → không cảnh báo');
// CHẶN lưu (cùng luật server OVERPAID)
ok(/thừa 500\.000/.test(w._coValidate(S(1500000))) && /lớn hơn tổng đơn/.test(w._coValidate(S(1000001))), 'CK thừa bị chặn lúc lưu, báo rõ số tiền thừa');
ok(w._coValidate(S(1000000)) === '' && w._coValidate(S(0)) === '' && w._coValidate(S(300000)) === '', 'CK đúng/thiếu/chưa CK vẫn lưu được');
ok(/không lưu được/.test(w._coSummaryHtml(w._coCalc(S(1500000)))), 'cảnh báo nói rõ không lưu được');
// dùng điểm làm tổng đơn giảm: CK 900.000 hợp lệ với đơn 1.000.000 nhưng thừa khi trừ 200 điểm (còn 800.000)
const withPts = Object.assign(S(900000), { pointsBalance: 500, pointValue: 1000, pointsLoaded: true, pointsUse: 200 });
ok(w._coCalc(withPts).total === 800000 && /thừa 100\.000/.test(w._coValidate(withPts)), 'CK thừa SAU khi trừ điểm cũng bị chặn');
console.log('ALL OVERPAY TESTS PASSED');

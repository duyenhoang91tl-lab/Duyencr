// Test (Duyên 02/12/2026): "đơn có chuỗi mix charm bản chất là thưởng chuỗi mix charm rồi, đâu cần check tay nữa".
// Đơn vòng + sản phẩm khác, tổng ≥15tr, chưa nhập doanh thu từng dòng → KHÔNG còn needReview. Vẫn cờ đơn không có mã SP / SL lệch cột. Chạy: node tools/test-bonus-vong-no-review.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const SRC = fs.readFileSync(__dirname + '/../js/27-fn-bonuscore.js', 'utf8');
function load(src){ const c = { loadLS: () => null }; vm.createContext(c); vm.runInContext(src, c); return c; }
const vongPlus = { ghiChu: '354T11/2026', giaTriDon: 23655000, maSanPham: 'HD-1;CTH-1;MC-1', sanPham: 'VÒNG CUỐN 3 (NG BÍCH),CHARM TỲ HƯU,TRANG SỨC MẶT CỔ', soLuong: '1,1,1' };
const noCode = { ghiChu: '9T11/2026', giaTriDon: 20000000, maSanPham: '', sanPham: '', soLuong: '' };
function suite(src){
  const c = load(src), a = c.ch = c._bcOrderInfo_(vongPlus, {}, {});
  assert.strictEqual(a.hasVong, true, 'đơn có vòng'); assert.strictEqual(a.nProducts, 3, 'quy tắc 03/12: vòng cuốn, charm tỳ hưu, mặt cổ = 3 SP (chỉ charm bi không tính)');
  assert.strictEqual(a.needReview, false, 'đơn vòng ≥15tr có SP khác KHÔNG cần check tay: ' + JSON.stringify(a.reasons));
  assert.strictEqual(c._bcOrderInfo_(noCode, {}, {}).needReview, true, 'đơn không có mã SP vẫn cần check');
  return true;
}
suite(SRC); console.log('✅ test-bonus-vong-no-review: đạt');
const m = SRC.replace('// Duyên 02/12/2026: đơn có chuỗi', "else if (total >= 15000000) reasons.push('x'); //");
let caught = false; try { suite(m); } catch (e){ caught = true; }
console.log(m !== SRC && caught ? '✅ bắt được — khôi phục cờ vòng ≥15tr' : '❌ KHÔNG bắt được'); process.exit(m !== SRC && caught ? 0 : 1);

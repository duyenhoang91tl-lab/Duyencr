// Quy tắc Duyên 03/12/2026: mỗi dòng SP = 1 sản phẩm, CHỈ KHÔNG tính charm bi (169T11 = 5 SP, 18,55tr -> combo 15tr). Chạy: node tools/test-bonus-count-charm-bi.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
function load(f){ const c = { loadLS: () => null }; vm.createContext(c); vm.runInContext(fs.readFileSync(__dirname + '/../' + f, 'utf8'), c); return c; }
const o169 = { ghiChu: '169T11/2026', giaTriDon: 18553000,
  maSanPham: 'VC5;HDD;MC1;CTH;CBI;CCP',
  sanPham: 'VÒNG CUỐN 5 (LAM THỦY TRÒN),HẠT ĐỒNG ĐIẾU LAM THỦY,TRANG SỨC MẶT CỔ LỘC PHÚC TÌNH LAM THỦY (MẪU V),CHARM TỲ HƯU THIÊN LỘC LAM THỦY CÕNG TIỀN SIZE 1,CHARM BI MẪU SỐ 10 SIZE 3,CHARM CHỮ PHÚC MẪU SỐ 10',
  soLuong: '1,1,1,1,3,1' };
const lone = { ghiChu: '5T11/2026', giaTriDon: 12000000, maSanPham: 'N1;CBI', sanPham: 'TRANG SỨC NHẪN A,CHARM BI MẪU SỐ 10 SIZE 3', soLuong: '1,1' };
['js/27-fn-bonuscore.js', 'gas_v13.js'].forEach(f => {
  const c = load(f);
  const a = c._bcOrderInfo_(o169, {}, {});
  assert.strictEqual(a.nProducts, 5, f + ': 169T11 phải 5 SP (vòng cuốn, đồng điếu, mặt cổ, tỳ hưu, chữ phúc; charm bi không tính), nhận ' + a.nProducts);
  assert.strictEqual(c._bcOrderInfo_(lone, {}, {}).nProducts, 1, f + ': nhẫn + charm bi = 1 SP');
  assert.strictEqual(c._bcGuess_('CBI', 'CHARM BI MẪU SỐ 10 SIZE 3'), 'skip', f + ': charm bi = skip');
  assert.strictEqual(c._bcGuess_('CTH', 'CHARM TỲ HƯU THIÊN LỘC'), 'charm', f + ': charm tỳ hưu vẫn là charm (đếm 1 SP)');
  console.log('ok', f);
});
// mutation: quay lại cách đếm cũ (vòng+charm = 1) / charm bi tính SP → phải bị bắt
const src = fs.readFileSync(__dirname + '/../js/27-fn-bonuscore.js', 'utf8');
function caught(m){ try { const c = { loadLS: () => null }; vm.createContext(c); vm.runInContext(m, c); return c._bcOrderInfo_(o169, {}, {}).nProducts !== 5 || c._bcOrderInfo_(lone, {}, {}).nProducts !== 1; } catch (e) { return true; } }
const m1 = src.replace('var nProducts = vongLines.length + nProd;', 'var nProducts = (hasVong ? 1 : 0) + nProd;');
const m2 = src.replace(' || /^charm bi( |$)/.test(n)', '');
assert(m1 !== src && caught(m1), 'mutation đếm cũ phải bị bắt');
assert(m2 !== src && caught(m2), 'mutation charm bi tính SP phải bị bắt');
console.log('✅ mutation bị bắt\nALL CHARM-BI COUNT TESTS PASSED');

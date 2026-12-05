// Test: liệt kê sản phẩm đơn Pos "Tên ×SL" + sản phẩm khớp chương trình thưởng (js/27 + bản sao GAS). Bước 3A (Duyên 02/12 18:19).
// Chạy: node tools/test-bonus-prod-text.js   Thử phá: --mutate
const fs = require('fs'), vm = require('vm');
function suite(mut){
  let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
  const src = fs.readFileSync('tools/test-bonus-programs.js', 'utf8');
  const head = src.slice(0, src.indexOf('const calc =')).replace(/^#!.*\n/, '');
  const { ctx } = new Function('require', 'process', '__dirname', head + '\nreturn {ctx};')(require, process, require('path').join(__dirname));
  if (mut) vm.runInContext(mut(fs.readFileSync('js/27-fn-bonuscore.js', 'utf8')), ctx);
  const o = { sanPham: 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TOUR SIZE 1, Vòng B, Charm C', maSanPham: 'TH-1;VB;CC', soLuong: '2, 1, 3' };
  const T = (js) => { ctx.O = o; return vm.runInContext(js, ctx); };
  ok(T('_bcProdText_(O)') === 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TOUR SIZE 1 ×2; Vòng B ×1; Charm C ×3', 'liệt kê đủ tên × SL: ' + T('_bcProdText_(O)'));
  ctx.O2 = { sanPham: 'A, B', maSanPham: 'a;b', soLuong: '1' };
  ok(vm.runInContext('_bcProdText_(O2)', ctx) === 'A; B', 'cột SL lệch số dòng → bỏ SL, không đoán');
  ctx.O3 = { sanPham: '', maSanPham: 'X1;X2', soLuong: '1, 2' };
  ok(vm.runInContext('_bcProdText_(O3)', ctx) === 'X1 ×1; X2 ×2', 'thiếu tên → dùng mã');
  ok(vm.runInContext('_bcProdText_({})', ctx) === '' && vm.runInContext('_bcProdText_(null)', ctx) === '', 'rỗng/null an toàn');
  ok(T("_bcProdTextMatch_(O, 'tỳ hưu', '')") === 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TOUR SIZE 1 ×2', 'khớp từ khoá "tỳ hưu" (không phân biệt hoa/thường)');
  ok(T("_bcProdTextMatch_(O, 'nhẫn+tour, vòng', '')") === 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TOUR SIZE 1 ×2; Vòng B ×1', 'dấu + là VÀ, dấu phẩy là HOẶC');
  ok(T("_bcProdTextMatch_(O, 'tỳ hưu', 'tour')") === '', 'từ khoá loại trừ');
  ok(T("_bcProdTextMatch_(O, '', '')") === '', 'không từ khoá → rỗng');
  ok(T("_bcProdTextCodes_(O, ['tH-1', 'cc'])") === 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TOUR SIZE 1 ×2; Charm C ×3', 'theo mã SP (hoa/thường tuỳ ý)');
  ok(T("_bcProdTextCodes_(O, ['zz'])") === '', 'mã không có → rỗng');
  const gas = fs.readFileSync('gas_v13.js', 'utf8'), js = fs.readFileSync('js/27-fn-bonuscore.js', 'utf8');
  const blk = (s) => { const a = s.indexOf('// ĐỐI SOÁT THƯỞNG (Duyên 02/12 18:19)'), b = s.indexOf('function _bcProdTextCodes_'); return s.slice(a, s.indexOf('\n}\n', b) + 3); };
  ok(blk(js).length > 500 && blk(gas) === blk(js), 'bản sao GAS giống HỆT js/27');
  return bad;
}
if (process.argv[2] === '--mutate'){
  const muts = [['bỏ ×SL', s => s.replace("(l.qty ? ' ×' + l.qty : '')", "''")], ['luôn gán SL kể cả lệch dòng', s => s.replace("(qtys.length === n) ? Number(String(qtys[i]).replace(',', '.')) : 0", "Number(String(qtys[i]).replace(',', '.'))")], ['bỏ loại trừ', s => s.replace(" && !exs.some(function(x){ return t.indexOf(x) !== -1; })", "")], ['mã phân biệt hoa/thường', s => s.replace("String(l.code).toLowerCase()]", "String(l.code)]")]];
  let miss = 0; const base = fs.readFileSync('js/27-fn-bonuscore.js', 'utf8');
  muts.forEach(([n, f]) => { if (f(base) === base){ console.log('❌ không áp dụng:', n); miss++; return; } let c = false; try { c = suite(f) > 0; } catch (e){ c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) miss++; });
  process.exit(miss ? 1 : 0);
}
const bad = suite(); console.log(bad ? '❌ ' + bad + ' lỗi' : '✅ test-bonus-prod-text: đạt'); process.exit(bad ? 1 : 0);

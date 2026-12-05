// Test: mã bộ đếm cột R (maBoDem) của đơn Pos đi cùng lượt thưởng để ĐỐI SOÁT (Duyên 02/12/2026). Bước 1: js/27 + bản sao GAS.
// Chạy: node tools/test-bonus-pos-code-r.js   (nạp hàm thật từ js/27 như test-bonus-ghep-bill.js; thử phá: node tools/test-bonus-pos-code-r.js --mutate)
const fs = require('fs'), vm = require('vm');
function suite(extra){
  let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
  const src = fs.readFileSync('tools/test-bonus-programs.js', 'utf8');
  const head = src.slice(0, src.indexOf('const calc =')).replace(/^#!.*\n/, '');
  const { ctx } = new Function('require', 'process', '__dirname', head + '\nreturn {ctx};')(require, process, require('path').join(__dirname));
  if (extra) vm.runInContext(extra, ctx);
  const D = '2026-10-16';
  const o663 = { id: 663, saleBan: 'trangNH2005', soDienThoai: '0912345678', giaTriDon: 10260000, baseNgayTao: D, ngayTao: '16/10/2026 10:00', donGoc: true, ghiChu: '663T10/2026', maBoDem: '663T10/2026', sanPham: 'Nhẫn A, Vòng B', maSanPham: 'NH-A;VT-B', soLuong: '1, 1' };
  const o704 = { id: 704, saleBan: 'trangNH2005', soDienThoai: '0912345678', giaTriDon: 7742000, baseNgayTao: D, ngayTao: '16/10/2026 11:00', donGoc: true, ghiChu: '704T10/2026\nGHÉP ĐƠN CÙNG 663T10/2026', maBoDem: 'M49380', sanPham: 'Mặt cổ C', maSanPham: 'MC-C', soLuong: '1' };
  ctx.L = [o663, o704];
  const merged = vm.runInContext('_bcMergeGhepBills_(L, function(o){ return !!o.donGoc; })', ctx);
  ok(merged.length === 1 && merged[0].ghepSoDon === 2, 'bill ghép 663+704 gộp thành 1');
  ok(vm.runInContext('_bcPosCodeR_', ctx) && merged[0].ghepMaBoDemR.join('|') === '663T10/2026|M49380', 'bill ghép giữ cột R của CẢ 2 đơn');
  ctx.M = merged[0]; ok(vm.runInContext('_bcPosCodeR_(M)', ctx) === '663T10/2026 + M49380', 'bill ghép → "mã 1 + mã 2"');
  ctx.L = [o663, Object.assign({}, o704, { maBoDem: '663T10/2026' })]; ctx.M = vm.runInContext('_bcMergeGhepBills_(L, function(o){ return !!o.donGoc; })[0]', ctx);
  ok(vm.runInContext('_bcPosCodeR_(M)', ctx) === '663T10/2026', 'cùng mã ở 2 đơn → không lặp');
  ctx.L = [o663, Object.assign({}, o704, { maBoDem: '' })]; ctx.M = vm.runInContext('_bcMergeGhepBills_(L, function(o){ return !!o.donGoc; })[0]', ctx);
  ok(vm.runInContext('_bcPosCodeR_(M)', ctx) === '663T10/2026', 'đơn ghép thiếu cột R → chỉ hiện mã có');
  ctx.O1 = o663; ok(vm.runInContext('_bcPosCodeR_(O1)', ctx) === '663T10/2026', 'đơn đơn lẻ → cột R của nó');
  ctx.O2 = { id: 1 }; ok(vm.runInContext('_bcPosCodeR_(O2)', ctx) === '', 'không có cột R → rỗng (không bịa mã từ ghi chú)');
  ctx.O3 = { maBoDem: '  M123  ' }; ok(vm.runInContext('_bcPosCodeR_(O3)', ctx) === 'M123', 'cắt khoảng trắng');
  ok(vm.runInContext('_bcPosCodeR_(null)', ctx) === '', 'null an toàn');
  // bản sao GAS phải GIỐNG HỆT js/27 (BẢN SAO NGUYÊN VĂN)
  const gas = fs.readFileSync('gas_v13.js', 'utf8'), js = fs.readFileSync('js/27-fn-bonuscore.js', 'utf8');
  const blk = (s) => { const a = s.indexOf('function _bcMergeGhepBills_'), b = s.indexOf('function _bcPosCodeR_'); return s.slice(a, s.indexOf('\n}\n', b) + 3); };
  ok(blk(gas) === blk(js), 'bản sao GAS (merge + _bcPosCodeR_) giống HỆT js/27');
  return bad;
}
if (process.argv[2] === '--mutate'){
  const muts = [['bỏ dedupe', "if (o.ghepMaBoDemR && o.ghepMaBoDemR.length) return o.ghepMaBoDemR.concat(o.ghepMaBoDemR).join(' + ');"], ['nối sai dấu', "if (o.ghepMaBoDemR && o.ghepMaBoDemR.length) return o.ghepMaBoDemR.join(', ');"], ['bịa mã từ ghi chú', "return String(o.maBoDem || o.ghiChu || '').trim();"]];
  let miss = 0; muts.forEach(([n, code]) => { const bad = suite("function _bcPosCodeR_(o){ if (!o) return ''; " + code.replace(/^/, '') + " return String(o.maBoDem == null ? '' : o.maBoDem).trim(); }"); console.log(bad ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!bad) miss++; });
  process.exit(miss ? 1 : 0);
}
const bad = suite(); console.log(bad ? '❌ ' + bad + ' lỗi' : '✅ test-bonus-pos-code-r: đạt'); process.exit(bad ? 1 : 0);

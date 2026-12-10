#!/usr/bin/env node
// Test _bonusMergeGhep_ (js/12): (1) KẾT QUẢ y hệt bản gốc O(n²) trên dữ liệu ngẫu nhiên có đơn NG ghép/ship cùng đơn; (2) CHẠY NHANH với 20.000 đơn.
// NGUYÊN NHÂN GỐC lỗi 30/11/2026 "vào Báo cáo G là đơ luôn CRM": bản cũ duyệt toàn bộ đơn cho từng đơn "ghép cùng đơn" + split/sort mỗi vòng → 20.000 đơn = 32 s đứng hình.
// Chạy: node tools/test-bonus-merge-ghep.js -> "ALL BONUS MERGE GHEP TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const j12 = fs.readFileSync(path.join(__dirname, '..', 'js/12-fn-rendersalesreporttabe.js'), 'utf8');
const fn = n => { const i = j12.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error(n); return j12.slice(i + 1, j12.indexOf('\n}\n', i) + 3); };
const ctx = {}; vm.createContext(ctx); vm.runInContext(fn('_bonusCodeTokens_') + fn('_bonusMergeGhep_'), ctx);
// bản GỐC (trước 30/11) làm chuẩn so sánh — giữ nguyên để chứng minh kết quả không đổi
const REF = fn('_bonusMergeGhep_').replace('function _bonusMergeGhep_', 'function _refMerge_').replace(/var sk = orders\.map[\s\S]*?\n  orders\.forEach\(function\(a, i\)\{[\s\S]*?\n  \}\);\n  if \(!any\)/, `orders.forEach(function(a, i){
    var m = GR.exec(String(a.ghiChu == null ? '' : a.ghiChu).normalize('NFC').toUpperCase()); if (!m) return;
    orders.forEach(function(b, j){
      if (j === i || sKey(b) !== sKey(a) || !toks[j][m[1]]) return;
      if (/^NG/.test(m[1]) || hasNG(toks[i]) || hasNG(toks[j])) { par[find(i)] = find(j); any = true; }
    });
  });
  if (!any)`);
vm.runInContext(fn('_bonusCodeTokens_').replace('function _bonusCodeTokens_', 'function _bonusCodeTokens_') + REF, ctx);
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
function gen(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const sale = ['An', 'Binh', 'An, Binh', 'Binh, An', 'Chi'][Math.floor(rnd() * 5)], num = 100 + Math.floor(rnd() * 60), r = rnd();
    let note = (r < 0.25 ? 'NG' : '') + num + 'T11';
    if (r > 0.6) note += (rnd() < .5 ? ' ghép cùng đơn ' : ' SHIP CÙNG ĐƠN ') + (rnd() < .5 ? 'NG' : '') + (100 + Math.floor(rnd() * 60)) + 'T11';
    out.push({ saleBan: sale, ghiChu: note, giaTriDon: 1000000 + i, donGoc: rnd() < .7, sanPham: 'sp' + i, maSanPham: 'm' + i, soLuong: '1' });
  }
  return out;
}
let groups = 0;
for (let k = 0; k < 300; k++) {
  const o = gen(5 + Math.floor(rnd() * 60)), a = JSON.stringify(ctx._refMerge_(o)), b = JSON.stringify(ctx._bonusMergeGhep_(o));
  if (a !== b) { console.error('FAIL: khác bản gốc ở ca ' + k + '\n' + a.slice(0, 300) + '\n' + b.slice(0, 300)); process.exit(1); }
  groups += o.length - ctx._bonusMergeGhep_(o).length;
}
ok(groups > 50, 'dữ liệu thử có thực sự gộp đơn (đã gộp ' + groups + ' đơn) — nếu 0 thì test vô nghĩa');
// ca cụ thể: NG ghép cùng đơn → gộp 1 bill, cộng tiền
const r = ctx._bonusMergeGhep_([{ saleBan: 'An', ghiChu: '248T11', giaTriDon: 1000, donGoc: true }, { saleBan: 'An', ghiChu: 'NG5T11 ghép cùng đơn 248T11', giaTriDon: 500 }, { saleBan: 'Binh', ghiChu: '9T11', giaTriDon: 7 }]);
ok(r.length === 2 && r[0].giaTriDon === 1500 && r[0].ghepSoDon === 2, 'gộp đơn NG ghép cùng đơn của cùng sale: ' + JSON.stringify(r).slice(0, 200));
// sale khác nhau thì KHÔNG gộp
ok(ctx._bonusMergeGhep_([{ saleBan: 'An', ghiChu: '248T11', giaTriDon: 1 }, { saleBan: 'Binh', ghiChu: 'NG5T11 ghép cùng đơn 248T11', giaTriDon: 2 }]).length === 2, 'khác sale không gộp');
// tốc độ: 20.000 đơn, 10% có ghi chú ghép (bản cũ: 32 s)
const big = []; for (let i = 0; i < 20000; i++) big.push({ saleBan: 'Sale' + (i % 40), ghiChu: (1000 + i) + 'T11' + (i % 10 === 0 && i > 10 ? ' ghép cùng đơn ' + (997 + i) + 'T11' : ''), giaTriDon: 1e6, donGoc: true });
const t = Date.now(); ctx._bonusMergeGhep_(big); const ms = Date.now() - t;
ok(ms < 1500, '20.000 đơn phải < 1,5 s (đo được ' + ms + ' ms; bản cũ 32.000 ms)');
console.log('ALL BONUS MERGE GHEP TESTS PASSED (20.000 đơn: ' + ms + ' ms)');

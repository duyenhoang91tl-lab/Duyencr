#!/usr/bin/env node
// Test khối chẩn đoán Báo cáo G (_srGDiagHtml_): hiện mã bản code + cảnh báo khi 1 mã đơn nhận >1 lượt "theo đơn/sản phẩm" cho cùng 1 sale. Chạy: node tools/test-bonus-g-diag.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const fn = (src, n) => { let i = src.indexOf('function ' + n + '('); if (i < 0) throw new Error('khong thay ' + n); return src.slice(i, src.indexOf('\n}\n', i) + 3); };
let fails = 0; const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('ok   ' + m); };
const j12 = R('js/12-fn-rendersalesreporttabe.js'), j27 = R('js/27-fn-bonuscore.js');
function load(mut) {
  const ctx = { esc: s => String(s), fmt: n => String(n), _srMoney: n => String(n) + 'đ' }; vm.createContext(ctx);
  let d = j12.match(/var _BONUS_BUILD_ = '[^']*';/)[0] + '\n' + fn(j12, '_srGDiagHtml_');
  if (mut) d = mut(d);
  vm.runInContext(fn(j27, '_bcCounterOf_') + '\n' + d, ctx);
  return ctx;
}
const it = (scope, counter, program, amount) => ({ scope, counter, program, amount });
const grp = (name, items) => ({ rows: [{ name, items }] });
const C = load();
const CN = C._bcCounterOf_('417T11/2026');   // mã bộ đếm đúng như engine sinh ra (binfo.counter = _bcCounterOf_(ghiChu))
ok(!!CN, 'tách được mã bộ đếm từ ghi chú: ' + CN);
let h = C._srGDiagHtml_({ tv: { rows: [] }, ct: grp('An', [it('Theo đơn', CN, 'Combo', 20000), it('Theo ngày (doanh số)', '', 'DS', 50000)]) }, [{ ghiChu: '417T11/2026' }]);
ok(/20261202d/.test(h) && /Không có mã đơn nào nhận nhiều lượt/.test(h), 'không trùng → hiện mã bản + dòng ✅');
h = C._srGDiagHtml_({ tv: { rows: [] }, ct: grp('An', [it('Theo đơn', CN, 'Combo', 20000), it('Theo sản phẩm', CN, 'Tỳ Hưu', 8000)]) }, [{ ghiChu: '417T11/2026' }, { ghiChu: '417T11/2026' }]);
ok(/1 đơn nhận nhiều lượt/.test(h) && /417T11/.test(h) && /2 dòng trong dữ liệu/.test(h), '1 đơn 2 lượt cùng sale → cảnh báo + đếm 2 dòng dữ liệu');
h = C._srGDiagHtml_({ tv: { rows: [] }, ct: { rows: [{ name: 'An', items: [it('Theo đơn', '5T11', 'X', 1)] }, { name: 'Bình', items: [it('Theo đơn', '5T11', 'X', 1)] }] } }, []);
ok(/Không có mã đơn nào nhận nhiều lượt/.test(h), '2 sale khác nhau chia 1 đơn (mỗi người 1 lượt) → KHÔNG cảnh báo');
h = C._srGDiagHtml_({ tv: { rows: [] }, ct: grp('An', [it('Theo ngày (số đơn)', '', 'A', 1), it('Theo ngày (đơn đầu tiên)', '', 'B', 1)]) }, []);
ok(/Không có mã đơn nào nhận nhiều lượt/.test(h), 'lượt "theo ngày" (không mã đơn) không bị tính là trùng');
// mutation: bỏ điều kiện > 1 → test phải đỏ
const bad = load(s => s.replace('seen[k].length > 1', 'seen[k].length > 5'));
h = bad._srGDiagHtml_({ tv: { rows: [] }, ct: grp('An', [it('Theo đơn', CN, 'Combo', 20000), it('Theo sản phẩm', CN, 'Tỳ Hưu', 8000)]) }, []);
ok(/Không có mã đơn nào nhận nhiều lượt/.test(h), '✅ mutation (không phát hiện trùng) bị bắt: test 2 lượt sẽ đỏ');
if (fails) { console.error('FAILED ' + fails); process.exit(1); } console.log('ALL G DIAG TESTS PASSED');

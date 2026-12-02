// Test: CRM x2 (Duyen 02/12: 722T11, 442T11, 286T11). Chay: node tools/test-kt-recon-dup.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const SRC = fs.readFileSync(__dirname + '/../js/102-kt-recon-core.js', 'utf8');
function load(src){ const c = {}; vm.createContext(c); vm.runInContext(src, c); return c; }
const H = ['Thẻ', null, null, null, null, null, null, null, 'Ghi chú nội bộ', 'Nguồn đơn', 'Giá trị đơn hàng sau giảm giá'];
const L = (the, note, val) => [the, null, null, null, null, null, null, null, note, 'FB', val];
function suite(ctx){
  const kt = ctx.ktParseWorkbook_([{ name: 'S', rows: [H, L('a1', '722T11/2026', 2000000), L('a1', '442T11/2026', 1000000), L('a1', '286T11/2026', 500000), L('a1', '10T11/2026', 700000)] }]);
  const d = (note, v, phone, date) => ({ ghiChu: note, giaTriSauGiam: v, theSale: 'a1', soDienThoai: phone, ngayTaoDon: date });
  const crm = [
    d('722T11/2026', 2000000, '0901', '05/11/2026'), d('722T11/2026', 2000000, '0901', '05/11/2026'),   // ban sao -> gop 1
    d('442T11/2026', 1000000, '0902', '06/11/2026'), d('442T11/2026', 1000000, '0902', '06/11/2026'),
    d('286T11/2026', 500000, '0903', '07/11/2026'), d('286T11/2026', 500000, '0903', '07/11/2026'),
    d('10T11/2026', 350000, '0904', '08/11/2026'), d('10T11/2026', 350000, '0904', '08/11/2026'),     // 2 dong CRM = 700000 khop KT -> KHONG gop
  ];
  const r = ctx.ktReconcile_(kt, crm, []);
  const row = k => r.rows.find(x => (x.key === k || x.key === k + '/2026'));
  ['722T11', '442T11', '286T11'].forEach(k => { assert.strictEqual(row(k).status, 'KHOP', k); assert.strictEqual(row(k).crmRows, 1, k); assert.ok(row(k).crmDupRows === 1 && /trùng hệt/.test(row(k).why), k); });
  assert.strictEqual(row('722T11').crmValue, 2000000);
  assert.strictEqual(row('10T11').status, 'KHOP'); assert.strictEqual(row('10T11').crmRows, 2); assert.strictEqual(row('10T11').crmDupRows, 0);   // da khop thi giu nguyen
  assert.strictEqual(r.tot.crmValue, 4200000, 'tong CRM sau gop');
  // Khong khop sau khi gop -> giu nguyen, bao lech that
  const kt2 = ctx.ktParseWorkbook_([{ name: 'S', rows: [H, L('a1', '5T11/2026', 1234567)] }]);
  const r2 = ctx.ktReconcile_(kt2, [d('5T11/2026', 2000000, '0905', '01/11/2026'), d('5T11/2026', 2000000, '0905', '01/11/2026')], []);
  assert.strictEqual(r2.rows[0].status, 'LECH_GIA_TRI'); assert.strictEqual(r2.rows[0].crmRows, 2);
  // 2 dong khac SDT (don that khac nhau) -> khong gop
  const kt3 = ctx.ktParseWorkbook_([{ name: 'S', rows: [H, L('a1', '6T11/2026', 2000000)] }]);
  const r3 = ctx.ktReconcile_(kt3, [d('6T11/2026', 2000000, '0906', '01/11/2026'), d('6T11/2026', 2000000, '0907', '01/11/2026')], []);
  assert.strictEqual(r3.rows[0].status, 'LECH_GIA_TRI'); assert.strictEqual(r3.rows[0].crmRows, 2);
  // Dong thu 2 KHAC gia tri (722T11: 4.095.000 + 4.945.000 vs KT 4.095.000) -> khong gop, nhung phai liet ke tung dong de tim dong thua
  const kt4 = ctx.ktParseWorkbook_([{ name: 'S', rows: [H, L('a1', '722T11/2026', 4095000)] }]);
  const r4 = ctx.ktReconcile_(kt4, [d('722T11/2026', 4095000, '0911', '22/11/2026'), d('722T11/2026', 4945000, '0912', '23/11/2026')], []);
  assert.strictEqual(r4.rows[0].status, 'LECH_GIA_TRI'); assert.strictEqual(r4.crmMulti.length, 2); assert.strictEqual(r4.crmMulti[1].value, 4945000); assert.strictEqual(r4.crmMulti[1].phone, '0912');
  assert.strictEqual(r.crmMulti.length, 0, 'ma khop khong liet ke');
}
suite(load(SRC)); console.log('✅ test-kt-recon-dup: đạt');
const muts = [
  ['khong gop ban sao', s => s.replace('if (uniq.length === g.rows) return;', 'return;')],
  ['gop ca khi khong khop KT', s => s.replace('if (Math.abs(a.value - v) > tol) return;', '')],
  ['bo qua SDT khi nhan dien ban sao', s => s.replace("String(it.phone || '').replace(/\\D/g, ''), ", '')],
];
let bad = 0;
muts.forEach(([n, f]) => { const m = f(SRC); if (m === SRC){ console.log('❌ mutation không áp dụng:', n); bad++; return; } let c = false; try { suite(load(m)); } catch (e) { c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++; });
process.exit(bad ? 1 : 0);

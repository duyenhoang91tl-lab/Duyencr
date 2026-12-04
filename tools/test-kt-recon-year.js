#!/usr/bin/env node
// Test: khoa doi soat KT co NAM (Duyen 2026-12-02: doi soat phai theo nam 2026, sang nam la 2027).
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', '102-kt-recon-core.js'), 'utf8');
function load(src){ const ctx = { console }; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx; }
function suite(src, tag){
  const c = load(src);
  // 1. khoa co nam
  assert.strictEqual(c.ktKeyY_('1179T11/2026\n thu cod', '2026-11-30'), '1179T11/2026');
  assert.strictEqual(c.ktKeyY_('1179T11/2026thu cod', '', 2026), '1179T11/2026', 'KT go dinh lien chu: ma 1179T11 + nam lay theo defYear/ngay');
  assert.strictEqual(c.ktKeyY_('1179T11', '2026-11-30'), '1179T11/2026', 'ma khong nam -> nam cua ngay don');
  assert.strictEqual(c.ktKeyY_('1179T11', '', 2026), '1179T11/2026', 'khong co ngay -> defYear');
  assert.strictEqual(c.ktKeyY_('1179T11/26', ''), '1179T11/2026', 'nam 2 so');
  assert.strictEqual(c.ktKeyY_('1179T11/2027', '2026-11-30'), '1179T11/2027', 'nam ghi trong ma thang ngay don');
  assert.strictEqual(c.ktKeyY_('M44756', '2026-11-30'), 'M44756', 'ma quay khong co nam');
  assert.strictEqual(c.ktKeyY_('12T12', '2027-01-02'), '12T12/2026', 'T12 ghi dau thang 1 nam sau = nam truoc');
  assert.strictEqual(c.ktKeyY_('5T1', '2027-01-20'), '5T1/2027', 'T1 thang 1 = cung nam');
  assert.strictEqual(c.ktKeyY_('khong co ma', '2026-11-30'), '');
  // 2. doi soat: cung ma T11 khac nam KHONG duoc ghep voi nhau
  const kt = { ledger: [{ note: '1179T11', value: 2250000, the: 'anhtrinh1995', date: '2025-11-30', row: 2 }], pos: [], saleTotals: [], mp: [], cancel: [], dateFrom: '2025-11-01', dateTo: '2025-11-30' };
  const crm = [{ ghiChu: '1179T11/2026\n thu cod', giaTriSauGiam: 2250000, theSale: 'anhtrinh1995', ngayTaoDon: '30/11/2026' }];
  const r = c.ktReconcile_(kt, crm, [], {});
  const st = {}; r.rows.forEach(x => st[x.key] = x.status);
  assert.deepStrictEqual(st, { '1179T11/2025': 'CHI_KT', '1179T11/2026': 'CHI_CRM' }, tag + ': 2025 va 2026 la 2 don khac nhau ' + JSON.stringify(st));
  // 3. dung nam -> khop, ke ca KT go khong nam / dinh lien chu
  ['1179T11', '1179T11/2026thu cod', '1179T11/26'].forEach(n => {
    const k2 = { ledger: [{ note: n, value: 2250000, the: 'anhtrinh1995', date: '2026-11-30', row: 2 }], pos: [], saleTotals: [], mp: [], cancel: [] };
    const r2 = c.ktReconcile_(k2, crm, [], { defYear: 2026 });
    assert.strictEqual(r2.rows.length, 1, n); assert.strictEqual(r2.rows[0].status, 'KHOP', tag + ': ' + n); assert.strictEqual(r2.rows[0].key, '1179T11/2026');
  });
  // 4. sang nam 2027
  const crm27 = [{ ghiChu: '3T1/2027', giaTriSauGiam: 1000000, theSale: 'a1', ngayTaoDon: '05/01/2027' }];
  const k27 = { ledger: [{ note: '3T1', value: 1000000, the: 'a1', date: '2027-01-05', row: 2 }], pos: [], saleTotals: [], mp: [], cancel: [] };
  const r3 = c.ktReconcile_(k27, crm27, [], { defYear: 2027 }); assert.strictEqual(r3.rows[0].key, '3T1/2027'); assert.strictEqual(r3.rows[0].status, 'KHOP');
}
suite(SRC, 'that');
// mutation: bo nam khoi khoa (nhu cu) -> test PHAI do
const MUT = SRC.replace("return yr ? base + '/' + yr : base;", "return base;");
assert.notStrictEqual(MUT, SRC);
let caught = false; try { suite(MUT, 'mut'); } catch (e) { caught = true; }
assert.ok(caught, 'MUTATION bo nam khoi khoa phai bi test bat');
console.log('✅ test-kt-recon-year: khoa co nam OK (+ mutation bat duoc)');

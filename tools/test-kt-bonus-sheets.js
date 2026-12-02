// Test file thuong Online/Offline (js/105-kt-bonus-sheets.js). Du lieu gia lap dung dung dang _srGBuildExport_. Chay: node tools/test-kt-bonus-sheets.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const SRC = fs.readFileSync(__dirname + '/../js/105-kt-bonus-sheets.js', 'utf8');
const load = src => { const c = {}; vm.createContext(c); vm.runInContext(src, c); return c; };
const DH = ['Nhóm', 'Sale', 'Loại Sale', 'Ngày bắt đầu (Thử việc)', 'Ngày thưởng (ngày tạo đơn Base)', 'Ngày thứ (Thử việc)', 'Phạm vi', 'Chương trình', 'Chi tiết', 'Mã đơn Pos (ghi chú đơn)', 'Tiền thưởng', 'Mã bộ đếm', 'Số sản phẩm', 'DT phần vòng + charm mix'];
const D = (nhom, sale, loai, prog, amt, code) => [nhom, sale, loai, '', '2026-11-05', '', 'Đơn', prog, 'ct', code, amt, code, 2, ''];
const x = {
  detail: [DH, D('Chính thức', 'An', 'Online', 'Combo 2 SP', 20000, '1T11'), D('Chính thức', 'An', 'Online', 'Tỳ hưu', 10000, '2T11'), D('Chính thức', 'Binh', 'Offline', 'Combo 2 SP', 20000, '3T11'), D('Thử việc', 'Chi', 'Thử việc', 'Đơn đầu ngày', 50000, '4T11'), D('Chính thức', 'Dung', 'Chưa phân loại', 'Tỳ hưu', 8000, '5T11')],
  summary: [['Nhóm', 'Sale', 'Loại Sale', 'Ngày bắt đầu', 'Số lượt thưởng', 'Tổng thưởng'], ['Chính thức', 'An', 'Online', '', 2, 30000], ['Chính thức', 'Binh', 'Offline', '', 1, 20000], ['Chính thức', 'Em', 'Offline', '', 0, 0], ['Chính thức — TỔNG', '', '', '', 3, 50000], ['Thử việc', 'Chi', 'Thử việc', '2026-11-01', 1, 50000], ['TỔNG CHUNG', '', '', '', '', 108000]],
  orders: [['Ngày tạo', 'Mã'], ['05/11/2026', '1T11']], programs: [], groups: {} };
function evalF(f, rows){
  const cell = ref => { const m = /^([A-Z]+)(\d+)$/.exec(ref); let c = 0; for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64; const v = (rows[+m[2] - 1] || [])[c - 1]; return Number((v && typeof v === 'object') ? v.v : v) || 0; };
  let e = f.replace(/SUM\(([A-Z]+)(\d+):([A-Z]+)(\d+)\)/g, (_, c1, r1, c2, r2) => { let s = 0; for (let r = +r1; r <= +r2; r++) s += cell(c1 + r); return String(s); });
  e = e.replace(/[A-Z]+\d+/g, m => String(cell(m))); return Function('return (' + e + ')')();
}
function suite(src){
  const items = load(src).ktBonusSheets_(x, { dateFrom: '2026-11-01', dateTo: '2026-11-30', orderCount: 1 }), by = n => (items.find(i => i.name === n) || {}).rows;
  ['Thưởng - Tổng hợp', 'Theo chương trình', 'Thưởng Online', 'Thưởng Offline', 'Thưởng Thử việc (offline)', 'Thưởng chưa phân loại', 'Đơn Pos tính thưởng'].forEach(n => assert.ok(by(n), 'thieu sheet ' + n));
  let nf = 0; items.forEach(it => it.rows.forEach(r => r.forEach(c => { if (c && typeof c === 'object' && c.f){ nf++; assert.ok(Math.abs(evalF(c.f, it.rows) - c.v) < 0.01, it.name + ' ' + c.f); } })));
  assert.ok(nf >= 8);
  const on = by('Thưởng Online'); assert.strictEqual(on.filter(r => r[1] === 'An').length, 2); assert.ok(!on.some(r => r[1] === 'Binh'));       // Online khong lan Offline
  assert.strictEqual(on[on.length - 1][10].v, 30000);
  assert.strictEqual(by('Thưởng Offline')[by('Thưởng Offline').length - 1][10].v, 20000);
  assert.strictEqual(by('Thưởng Thử việc (offline)')[by('Thưởng Thử việc (offline)').length - 1][10].v, 50000);
  const sum = by('Thưởng - Tổng hợp'), line = l => sum.find(r => r[0] === l && typeof r[1] === 'number');
  assert.strictEqual(line('Online')[3], 30000); assert.strictEqual(line('Offline')[1], 2); assert.strictEqual(line('Offline')[3], 20000);   // 2 sale offline, ke ca sale 0 thuong
  const pr = by('Theo chương trình'), combo = pr.find(r => r[0] === 'Combo 2 SP'); assert.strictEqual(combo[2], 20000); assert.strictEqual(combo[4], 20000); assert.strictEqual(combo[8].v, 40000);
  return true;
}
suite(SRC); console.log('✅ test-kt-bonus-sheets: đạt');
let bad = 0;
[['Online lan Offline', s => s.replace("return loaiOf(r) === g.id;", "return true;")], ['bo qua Sale 0 thuong', s => s.replace("return r[1] && !/TỔNG/.test(String(r[0]));", "return r[1] && !/TỔNG/.test(String(r[0])) && _ktbNum_(r[5]) > 0;")], ['sai cot tien', s => s.replace('amount: 10', 'amount: 9')]].forEach(([n, f]) => {
  const m = f(SRC); if (m === SRC){ console.log('❌ không áp dụng:', n); bad++; return; } let c = false; try { suite(m); } catch (e){ c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++; });
process.exit(bad ? 1 : 0);

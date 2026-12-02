// Test file thuong Online/Offline (js/105-kt-bonus-sheets.js). Du lieu gia lap dung dung dang _srGBuildExport_. Chay: node tools/test-kt-bonus-sheets.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const SRC = fs.readFileSync(__dirname + '/../js/105-kt-bonus-sheets.js', 'utf8');
const load = src => { const c = {}; vm.createContext(c); vm.runInContext(src, c); return c; };
const DH = ['Nhóm', 'Sale', 'Loại Sale', 'Ngày bắt đầu (Thử việc)', 'Ngày thưởng (ngày tạo đơn Base)', 'Ngày thứ (Thử việc)', 'Phạm vi', 'Chương trình', 'Chi tiết', 'Mã đơn Pos (ghi chú đơn)', 'Tiền thưởng', 'Mã bộ đếm', 'Số sản phẩm', 'DT phần vòng + charm mix'];
const D = (nhom, sale, loai, prog, amt, code) => [nhom, sale, loai, '', '2026-11-05', '', 'Đơn', prog, 'ct', code + '/2026\nGHEP', amt, sale === 'Dung' ? '' : code, 2, ''];
const x = {
  detail: [DH, D('Chính thức', 'An', 'Online', 'Combo 2 SP', 20000, '1T11'), D('Chính thức', 'An', 'Online', 'Tỳ hưu', 10000, '2T11'), D('Chính thức', 'Binh', 'Offline', 'Combo 2 SP', 20000, '3T11'), D('Thử việc', 'Chi', 'Thử việc', 'Đơn đầu ngày', 50000, '4T11'), D('Chính thức', 'Dung', 'Chưa phân loại', 'Tỳ hưu', 8000, '5T11')],
  summary: [['Nhóm', 'Sale', 'Loại Sale', 'Ngày bắt đầu', 'Số lượt thưởng', 'Tổng thưởng'], ['Chính thức', 'An', 'Online', '', 2, 30000], ['Chính thức', 'Binh', 'Offline', '', 1, 20000], ['Chính thức', 'Em', 'Offline', '', 0, 0], ['Chính thức', 'Dung', 'Chưa phân loại', '', 1, 8000], ['Chính thức — TỔNG', '', '', '', 3, 50000], ['Thử việc', 'Chi', 'Thử việc', '2026-11-01', 1, 50000], ['TỔNG CHUNG', '', '', '', '', 108000]],
  orders: [['Ngày tạo', 'Mã'], ['05/11/2026', '1T11']], programs: [], groups: {} };
function evalF(f, rows){
  const cell = ref => { const m = /^([A-Z]+)(\d+)$/.exec(ref); let c = 0; for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64; const v = (rows[+m[2] - 1] || [])[c - 1]; return Number((v && typeof v === 'object') ? v.v : v) || 0; };
  let e = f.replace(/SUM\(([A-Z]+)(\d+):([A-Z]+)(\d+)\)/g, (_, c1, r1, c2, r2) => { let s = 0; for (let r = +r1; r <= +r2; r++) s += cell(c1 + r); return String(s); });
  e = e.replace(/[A-Z]+\d+/g, m => String(cell(m))); return Function('return (' + e + ')')();
}
function suite(src){
  const ctx = load(src); vm.runInContext(fs.readFileSync(__dirname + '/../js/102-kt-recon-core.js', 'utf8'), ctx);
  const items = ctx.ktBonusSheets_(x, { dateFrom: '2026-11-01', dateTo: '2026-11-30' }), by = n => (items.find(i => i.name === n) || {}).rows;
  assert.deepStrictEqual(Array.from(items.map(i => i.name)), ['Tổng hợp theo Sale', 'Thưởng chi tiết'], 'chi 2 sheet, KHONG tach Online/Offline');
  let nf = 0; items.forEach(it => it.rows.forEach(r => r.forEach(c => { if (c && typeof c === 'object' && c.f){ nf++; assert.ok(Math.abs(evalF(c.f, it.rows) - c.v) < 0.01, it.name + ' ' + c.f); } })));
  assert.ok(nf >= 3);
  const dt = by('Thưởng chi tiết'), hd = dt[5];
  assert.strictEqual(hd[5], 'Ghi chú đơn Pos (mã đơn ghi chú)'); assert.strictEqual(hd[6], 'Mã bộ đếm');     // ghi chu + ma bo dem ke nhau
  const data = dt.slice(6, 6 + 5); assert.strictEqual(data.length, 5);
  assert.strictEqual(dt[dt.length - 1][8].v, 108000);                                                   // tat ca loai Sale chung 1 sheet
  const r1 = data.find(r => r[0] === 'An' && r[3] === 'Combo 2 SP'); assert.strictEqual(r1[6], '1T11'); assert.ok(!/[\r\n]/.test(r1[5]));
  const noCounter = data.find(r => r[0] === 'Dung'); assert.strictEqual(noCounter[6], '5T11/2026', 'thieu counter thi lay ma dau trong ghi chu');
  assert.ok(!JSON.stringify(items).match(/CRM|chương trình thưởng đã cài/), 'khong con dong nhac CRM / ct thuong da cai');
  const sm = by('Tổng hợp theo Sale'); assert.ok(sm.some(r => r[0] === 'Em' && r[2] === 0), 'Sale 0 thuong van co'); assert.strictEqual(sm[sm.length - 1][2].v, 108000);
  return true;
}
suite(SRC); console.log('✅ test-kt-bonus-sheets: đạt');
let bad = 0;
[['bo ma bo dem du phong tu ghi chu', s => s.replace("var l = ktCodes_(row[KT_BONUS_COL_.note]); return l.length ? l[0] : '';", "return '';")], ['bo Sale 0 thuong', s => s.replace("return r[1] && !/TỔNG/.test(String(r[0]));", "return r[1] && !/TỔNG/.test(String(r[0])) && _ktbNum_(r[5]) > 0;")], ['sai cot tien', s => s.replace('amount: 10', 'amount: 9')], ['ghi chu nhieu dong khong gop 1 dong', s => s.replace("return String(s == null ? '' : s).replace(/\\s*[\\r\\n]+\\s*/g, ' ⏎ ').trim();", "return String(s == null ? '' : s);")]].forEach(([n, f]) => {
  const m = f(SRC); if (m === SRC){ console.log('❌ không áp dụng:', n); bad++; return; } let c = false; try { suite(m); } catch (e){ c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++; });
process.exit(bad ? 1 : 0);

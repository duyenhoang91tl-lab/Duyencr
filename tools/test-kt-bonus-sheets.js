// Test file thuong theo layout "Thuong_T11_chuan" (js/105-kt-bonus-sheets.js). Du lieu gia lap dung dang _srGBuildExport_ (21 cot). Chay: node tools/test-kt-bonus-sheets.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const SRC = fs.readFileSync(__dirname + '/../js/105-kt-bonus-sheets.js', 'utf8');
const load = src => { const c = {}; vm.createContext(c); vm.runInContext(src, c); return c; };
// cot: 0 nhom,1 sale,2 loai,3 bd,4 ngay,5 ngay thu,6 pham vi,7 CT,8 chi tiet,9 ghi chu Pos,10 tien,11 counter,12 so SP,13 DT vong,14 ma bo dem R,15 SP don,16 SP CT,17 DT don,18 thuong ca don,19 chia cho,20 so sale chia
const R = (nhom, sale, ngay, scope, prog, detail, note, amt, counter, nsp, posR, spDon, dt, full, n) => [nhom, sale, 'x', '', ngay, '', scope, prog, detail, note, amt, counter, nsp, '', posR, spDon, '', dt, full, sale, n];
const DH = new Array(21).fill('h');
const x = {
  detail: [DH,
    R('Chính thức', 'An (an1)', '2026-11-05', 'Theo đơn', 'Bill combo 2 sản phẩm', 'Giá trị đơn 12310000', '75T11/2026\nGHEP', 10000, '75T11/2026', 2, 'R75', 'HẠT ĐỒNG, CHARM', 12310000, 20000, 2),
    R('Chính thức', 'Binh (b1)', '2026-11-05', 'Theo đơn', 'Bill combo 2 sản phẩm', 'Giá trị đơn 12310000', '75T11/2026\nGHEP', 10000, '75T11/2026', 2, 'R75', 'HẠT ĐỒNG, CHARM', 12310000, 20000, 2),
    R('Chính thức', 'An (an1)', '2026-11-09', 'Theo sản phẩm', 'Tỳ Hưu Thiên Lộc Tourmaline (Hồng)', 'SL: 3 × 8.000 — SP', '328T11 + NG50T11/2026', 8000, '328T11/2026', 3, 'R328', 'TỲ HƯU x3', 27150000, 24000, 3),
    R('Chính thức', 'Binh (b1)', '2026-11-09', 'Theo sản phẩm', 'Tỳ Hưu Thiên Lộc Tourmaline (Hồng)', 'SL: 3 × 8.000 — SP', '328T11 + NG50T11/2026', 8000, '328T11/2026', 3, 'R328', 'TỲ HƯU x3', 27150000, 24000, 3),
    R('Chính thức', 'Binh (b1)', '2026-11-14', 'Theo ngày (doanh số)', 'Thưởng doanh số ngày (đạt từ 60tr)', 'Doanh số ngày 66924000', '', 50000, '', '', '', '', '', 50000, 1),
    R('Thử việc', 'Chi', '2026-11-06', 'Theo ngày (số đơn)', 'Bậc số đơn/ngày', 'Đạt 2 đơn/ngày (bậc từ 2 đơn)', '', 30000, '', '', '', '', '', 30000, 1)],
  summary: [['Nhóm', 'Sale', 'Loại Sale', 'BD', 'Số lượt', 'Tổng'], ['Chính thức', 'Em (e1)', 'Online', '', 0, 0]],
  review: [{ date: '2026-11-03', counter: '9T11/2026', ghiChu: '9T11/2026\nGẤP', reasons: ['Đơn không có mã sản phẩm.'], sale: 'An (an1)' }]
};
function ev(f, rows, rules){   // tinh INDEX/MATCH/SUMIFS don gian de doi chieu v voi f
  let m = /^INDEX\('Quy tắc'!\$([A-Z])\$2:\$[A-Z]\$\d+,MATCH\(E(\d+),'Quy tắc'!\$([A-Z])\$2:\$[A-Z]\$\d+,0\)\)(\*I(\d+))?(\/(\d+))?$/.exec(f);
  if (!m) return null; const row = rows[+m[2] - 1], tbl = rules.filter(r => (m[1] === 'C' ? r[0] : r[4]) === row[4]); assert.ok(tbl.length, 'abbr co trong Quy tac: ' + row[4]);
  return (m[1] === 'C' ? tbl[0][2] : tbl[0][6]) * (m[4] ? row[8] : 1) / (m[7] ? +m[7] : 1);
}
function suite(src){
  const items = load(src).ktBonusSheets_(x, { dateFrom: '2026-11-01', dateTo: '2026-11-30' }), by = n => (items.find(i => i.name === n) || {}).rows;
  assert.deepStrictEqual(Array.from(items.map(i => i.name)), ['Thưởng T11 chuẩn', 'Quy tắc', 'Tổng theo sale', 'Cần check tay'], '4 sheet dung layout file chuan');
  const m = by('Thưởng T11 chuẩn'), q = by('Quy tắc'), h = m[0];
  assert.deepStrictEqual(Array.from(h.slice(0, 5)), ['STT', 'Tên Sale', 'Ngày nhận thưởng', 'Tháng thưởng', 'Phân loại thưởng']);
  assert.strictEqual(h[6], 'Mã đơn (ghi chú Pos + mã Base)'); assert.strictEqual(h[11], 'Mã bộ đếm Pos'); assert.strictEqual(h[12], 'Thưởng cả đơn (đ, trước chia)'); assert.strictEqual(h[13], 'Số sale chia');
  const rows = m.slice(1, 7); assert.strictEqual(rows.length, 6);
  rows.forEach(r => { if (r[5] && typeof r[5] === 'object' && r[5].f){ const e = ev(r[5].f, m, q); assert.ok(e !== null && Math.abs(e - r[5].v) < 0.01, 'cong thuc ' + r[5].f + ' = ' + e + ' vs ' + r[5].v); } });
  const a = rows.find(r => r[1] === 'An (an1)' && r[4] === '10tr'); assert.ok(/\/2$/.test(a[5].f) && a[5].v === 10000, 'combo 2 SP chia /2 sale = 10.000/sale'); assert.strictEqual(a[12], 20000); assert.strictEqual(a[13], 2);   // thuong ca don 20k, chia 2
  const t = rows.find(r => r[4] === 'THT'); assert.ok(/\*I\d+\/3$/.test(t[5].f) && t[5].v === 8000 && t[8] === 3, 'THT: x SL / 3 sale');
  assert.strictEqual(t[6], '328T11 + NG50T11/2026', 'ghi chu Pos giu ca ma Base NG'); assert.strictEqual(t[11], 'R328', 'ma bo dem Pos rieng 1 cot');
  const d = rows.find(r => r[4] === '60tr'); assert.strictEqual(d[7], 'Thưởng doanh số ngày'); assert.strictEqual(d[9], 66924000); assert.strictEqual(d[2], 14); assert.strictEqual(d[3], 11);
  const tv = rows.find(r => r[1] === 'Chi'); assert.strictEqual(tv[4], '2 đơn'); assert.strictEqual(tv[10], 'Thử việc (offline)');
  assert.strictEqual(m[7][5].v, 20000 + 16000 + 50000 + 30000 + 0 + 0 - 0 + 0 === 116000 ? 116000 : 0, 'TONG dong cuoi'); assert.strictEqual(m[7][5].f, 'SUM(F2:F7)');
  const s = by('Tổng theo sale'), sa = s.find(r => r[0] === 'An (an1)'); assert.strictEqual(sa[2].v, 18000 - 0 + 0 === 18000 ? 18000 : 0); assert.ok(/^SUMIFS\('Thưởng T11 chuẩn'!\$F\$2:\$F\$7/.test(sa[2].f));
  assert.ok(s.some(r => r[0] === 'Em (e1)' && r[2].v === 0), 'Sale 0 thuong van co');
  const c = by('Cần check tay'); assert.strictEqual(c[1][0], 'An (an1)'); assert.strictEqual(c[1][3], 'Đơn không có mã sản phẩm.'); assert.ok(!/[\r\n]/.test(c[1][4]));
  return true;
}
suite(SRC); console.log('✅ test-kt-bonus-sheets: đạt');
let bad = 0;
[['bo cot ma bo dem Pos', s => s.replace('r.counter || null,', 'null,')], ['khong chia /1 sale', s => s.replace("(r.n > 1 ? '/' + r.n : '')", "''")], ['sai viet tat THT', s => s.replace("[/Tourmaline \\(Hồng/i, 'THT']", "[/Tourmaline \\(Hồng/i, 'TH']")],
 ['mat ma Base trong ghi chu (lay moi counter)', s => s.replace("code: ord ? (_ktbFirstLine_(r[C.note]) || _ktbCounter_(r)) : ''", "code: ord ? _ktbCounter_(r) : ''")], ['bo Sale 0 thuong', s => s.replace("!tot[r[1]]){ tot[r[1]]", "false){ tot[r[1]]")], ['mat sheet Can check tay', s => s.replace("items.push({ name: 'Cần check tay'", "items.push({ name: 'Check'")]].forEach(([n, f]) => {
  const m = f(SRC); if (m === SRC){ console.log('❌ không áp dụng:', n); bad++; return; } let c = false; try { suite(m); } catch (e){ c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++; });
process.exit(bad ? 1 : 0);

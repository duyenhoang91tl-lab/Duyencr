#!/usr/bin/env node
// Test toc do Thuong doi Sale (2026-11-30): teamBonus KHONG duoc doc lap cung 1 sheet khi tinh thang + cac tuan.
// NGUYEN NHAN GOC: teamBonusReport khong chay trong bo nho tam bao cao (_RPT_MEMO_) va PancakeStats chi nho 5 giay, trong khi Ty le chot
// tinh 6 ky (thang + 5 tuan) => moi ky doc lai Settings / Users / PancakePageMap / PancakeStats (do 30/11: Ty le chot 23,2 / 29,5 giay).
// Cach do: nap NGUYEN gas_v13.js voi Google Sheet GIA (dung chung bo gia cua test-report-speed.js), dem LUOT DOC (khong phai giay that).
const fs = require('fs'), path = require('path'), Module = require('module');
const base = fs.readFileSync(path.join(__dirname, 'test-report-speed.js'), 'utf8'), cut = base.indexOf('const clean =');
if (cut < 0) { console.error('FAIL: khong tim thay phan du lieu gia trong test-report-speed.js'); process.exit(1); }
const m = new Module(path.join(__dirname, '_fake-sheets.js'), module); m.filename = m.id; m.paths = module.paths;
m._compile(base.slice(0, cut) + '\nmodule.exports = make;', m.filename);
const make = m.exports;
const ok = (c, msg) => { if (!c) { console.error('FAIL: ' + msg); process.exit(1); } console.log('ok   ' + msg); };

function world() {
  const f = make();
  // Them dong Pancake GOP NHIEU NGAY + so lieu theo ngay, de duong doc PancakeStatsDaily cung duoc kiem (du lieu that co ca hai)
  for (let g = 0; g < 3; g++) f.books.PancakeStats.rows.push(['2026-10-02', 'p' + g, 'Trang ' + g, 'PK ' + g, 4, 6, 90, 9, 9, 9, 3, 3, 6, '2026-10-20', '']);
  const daily = [Array(11 + 1).fill('h')];
  for (let g = 0; g < 3; g++) for (let d = 2; d <= 20; d++) { const r = Array(12).fill(1); r[0] = '2026-10-' + String(d).padStart(2, '0'); r[1] = 'p' + g; r[2] = 'Trang ' + g; r[5] = d; r[11] = 1 + (d % 3); daily.push(r); }
  f.books[f.run('SH_PK_DAILY')] = { name: f.run('SH_PK_DAILY'), rows: daily };
  // Dong ho gia: moi luot doc sheet troi 6 giay => cac bo nho 5 giay het han nhu tren may that
  f.ctx.__C = f.C; f.run('var __now = Date.now.bind(Date); Date.now = function () { return __now() + __C.read * 6000; };');
  return f;
}
const CODE = "JSON.stringify(_rptMemoRun_(function () { return _tbComputeRewards_('2026-10', teamBonusCfg_()); }))";   // giong duong web/teamBonus: chay trong bo nho tam bao cao
const strip = t => JSON.stringify(JSON.parse(t), (k, v) => k === 'perf' ? undefined : v);

const slow = world(); slow.run('_rptMemoRun_ = function (fn) { return fn(); };'); slow.reset();   // doi chung: tat bo nho tam
const a = slow.run(CODE), na = slow.C.read, byA = { ...slow.C.bySheet };
const fast = world(); fast.reset();
const b = fast.run(CODE), nb = fast.C.read, byB = { ...fast.C.bySheet };
if (process.argv.includes('--in')) console.log(na, byA, '\n', nb, byB);
const R = JSON.parse(b);
ok(R.weekly.length >= 4 && R.monthly.rows.length > 0 && R.monthly.rows.some(x => x.closed > 0) && R.weekly.some(w => w.rows.length), 'du lieu thu co tuong tac, don va du cac tuan');
ok(strip(a) === strip(b), 'bat/tat bo nho tam ra CUNG ket qua thuong');
const daily = fast.run('SH_PK_DAILY');
ok(byA.PancakeStats > 1 && byA.PancakePageMap > 1 && byA.Users > 2 && byA[daily] > 1, 'du lieu thu du de bat loi doc lap (' + JSON.stringify(byA) + ')');
for (const [s, max] of [['PancakeStats', 1], [daily, 1], ['PancakePageMap', 1], ['PancakeNameMap', 1], ['SaleDirectory', 1], ['DT TỔNG ', 1], ['Users', 2], ['Settings', 3]])
  ok((byB[s] || 0) <= max, s + ' doc toi da ' + max + ' luot (' + (byA[s] || 0) + ' -> ' + (byB[s] || 0) + ')');
ok(fast.run('_RPT_MEMO_ === null'), 'tinh xong thi bo nho tam da tat');
// Goi lan 2 sau khi du lieu doi (qua 5 giay) phai thay du lieu MOI, khong dung lai ban nho cua lan truoc
fast.books.PancakeStats.rows.filter(r => r[3] === 'PK 1').forEach(r => { r[6] = (+r[6] || 0) + 1000; });
fast.run('var __t = Date.now; Date.now = function () { return __t() + 60000; };');
ok(strip(fast.run(CODE)) !== strip(b), 'lan chay sau doc lai du lieu moi');
// Do con ben trong Ty le chot
const P = R.perf, SEG = ['ngayPancake', 'locDon', 'bcPancake', 'ghepTen', 'bangTyLe'];
ok(SEG.every(k => typeof P.chiTietTyLeChot[k] === 'number' && P.chiTietTyLeChot[k] >= 0), 'perf.chiTietTyLeChot du 5 doan');
ok(P.tungTuan.length === R.weekly.length, 'perf.tungTuan: 1 so cho moi tuan');
for (const [fn, seg] of [['_pkTrackedDatesByPageAndSale_', 'ngayPancake'], ['_srCloseRateSections_', 'bangTyLe']]) {
  const w = make(); w.run('var __f = ' + fn + '; ' + fn + ' = function () { var t = Date.now(); while (Date.now() - t < 30) {} return __f.apply(this, arguments); };');
  const p = JSON.parse(w.run(CODE)).perf;
  ok(p.chiTietTyLeChot[seg] >= 25 * (p.soTuan + 1), 'cham o ' + fn + ' thi cong don vao doan ' + seg + ' (' + p.chiTietTyLeChot[seg] + ' ms)');
}
console.log('ALL TEAM-BONUS-SPEED TESTS PASSED');

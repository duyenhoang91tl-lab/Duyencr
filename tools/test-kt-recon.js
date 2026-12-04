// Test LOI doi soat CRM <-> ke toan (js/102-kt-recon-core.js). Chay: node tools/test-kt-recon.js
// Du lieu GIA LAP (khong dung file ke toan that). Co "mutation": pha 4 cho trong ma nguon, test PHAI do.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const SRC = fs.readFileSync(__dirname + '/../js/102-kt-recon-core.js', 'utf8');
function load(src){ const ctx = {}; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx; }

function suite(ctx){
  // ---- ma / khoa ----
  assert.strictEqual(ctx.ktKey_('NG102T10/202'), 'NG102T10');                       // go cut nam
  assert.strictEqual(ctx.ktKey_('1346T10 + BH442T10/2026/5160'), '1346T10');          // ma dau tien
  assert.strictEqual(ctx.ktKey_('1343T10/2026\nGHEP DON BH'), '1343T10');
  assert.strictEqual(ctx.ktKey_('M44756'), 'M44756');                                 // ma quay
  assert.strictEqual(ctx.ktKey_('khong co ma'), '');
  assert.strictEqual(ctx.ktKey_('765T10/2026'), ctx.ktKey_('765t10'));                // khong phan biet hoa/thuong/nam
  assert.deepStrictEqual(Array.from(ctx.ktSales_('anh1, bich2, Dang giao hang')), ['anh1', 'bich2']);   // cum trang thai co dau cach bi loai
  assert.deepStrictEqual(Array.from(ctx.ktSales_('NguyenXoan, ')), ['NguyenXoan']);
  assert.strictEqual(ctx.ktNum_('1.234.567'), 1234567); assert.strictEqual(ctx.ktNum_(5700000), 5700000); assert.strictEqual(ctx.ktNum_(null), 0);

  // ---- workbook gia lap ----
  const H_LED = ['The', null, null, null, null, null, null, null, 'Ghi chú nội bộ', 'Nguồn đơn', 'Giá trị đơn hàng sau giảm giá', null, null, null, null, null, null, 'Tên sale ', 'TỔNG '];
  const led = (the, note, val, extra) => [the, null, null, null, null, null, null, null, note, 'FB', val, null, null, null, null, null, null].concat(extra || []);
  const sheets = [
    { name: 'Trang_tính1', rows: [[null], H_LED.map((x, i) => i === 0 ? 'Thẻ' : x),
      led('a1', '1T10/2026', 1000000, ['a1', 1500000]),                    // khop
      led('a1', '765T10/2026', 5700000, ['b2', 3000000]),                  // KT tach 2 dong
      led('a1', '765T10/2026', 6033000),
      led('b2', '3T10/2026', 2000000),                                     // lech gia tri (CRM 1.5tr)
      led('a1, b2', '4T10/2026', 1000000),                                 // lech sale (CRM chi a1)
      led('a1', '5T10/2026', 700000),                                      // chi KT
      led('b2', 'M444', 800000),                                           // ma quay, chi KT
      led('b2', '', 216000),                                               // khong co ma
      led('b2', 'NG102T10/202', 300000)] },                                // go cut nam, khop voi NG102T10/2026
    { name: 'ĐƠN PT', rows: [['STT', 'Thẻ', 'Mã đơn hàng', 'Ghi chú nội bộ', 'Giá trị đơn hàng sau giảm giá', 'Ngày tạo đơn', 'Trạng thái', 'Khách hàng', 'Số điện thoại'],
      [1, 'a1', 'M1', '1T10/2026', 1000000, '02/10/2026', 'Mới', 'K1', '0901'], [2, 'a1', 'M2', '6T10/2026', 900000, '03/10/2026', 'Mới', 'K2', '0902'],
      [3, 'b2', 'M3', '3T10/2026', 2000000, '31/10/2026', 'Đã nhận', 'K3', '0903']] },
    { name: 'ĐƠN MP', rows: [['STT', 'Thẻ', 'Mã đơn hàng', 'Ghi chú nội bộ', 'Giá trị đơn hàng sau giảm giá', 'Ngày tạo đơn'], [1, 'x', 391, '343', 500000, '30/10/2026']] },
    { name: 'đơn huỷ', rows: [['Sale', 'bán', null, null, null, null, 'Mã bộ đếm', 'Kênh bán', 'DTHU HUỶ'], ['a1', null, null, null, null, null, '9T09/2026', 'Zalo', 100000]] },
  ];
  const kt = ctx.ktParseWorkbook_(sheets);
  assert.strictEqual(kt.ledger.length, 9); assert.strictEqual(kt.pos.length, 3); assert.strictEqual(kt.mp.length, 1); assert.strictEqual(kt.cancel.length, 1);
  assert.strictEqual(kt.dateFrom, '2026-10-02'); assert.strictEqual(kt.dateTo, '2026-10-31');
  assert.strictEqual(kt.saleTotals.length, 2);
  // T11: moi sale 1 COT (cot The + cac cot do ben phai) -> phai gop du, khong chi lay cot dau
  const kt2 = ctx.ktParseWorkbook_([{ name: 'DTHU', rows: [[null], H_LED.map((x, i) => i === 0 ? 'Thẻ' : x),
    ['a1', 'b2', null, null, null, null, null, null, '7T11/2026', 'FB', 1000000],
    ['a1', null, null, null, null, null, null, null, '8T11/2026', 'FB', 500000]] }]);
  assert.deepStrictEqual(Array.from(ctx.ktSales_(kt2.ledger[0].the)), ['a1', 'b2']);
  assert.deepStrictEqual(Array.from(ctx.ktSales_(kt2.ledger[1].the)), ['a1']);

  const crm = [
    { ghiChu: '1T10/2026', giaTriSauGiam: 1000000, theSale: 'a1', ngayTaoDon: '02/10/2026' },
    { ghiChu: '765T10/2026', giaTriSauGiam: 99, giaTriPos: 11733000, theSale: 'a1' },        // gia Pos goc (giaTriPos) moi dung de so, khong phai gia bao cao
    { ghiChu: '3T10/2026', giaTriSauGiam: 1500000, theSale: 'b2' },
    { ghiChu: '4T10/2026', giaTriSauGiam: 1000000, theSale: 'a1' },
    { ghiChu: '7T10/2026', giaTriSauGiam: 400000, theSale: 'a1' },                           // chi CRM
    { ghiChu: 'NG102T10/2026', giaTriSauGiam: 300000, theSale: 'b2' },
    { ghiChu: '8T10/2026', giaTriSauGiam: 700000, theSale: 'a1' },                           // KT go sai ma 5T10 -> goi y ghep (cung tien + sale)
  ];
  const r = ctx.ktReconcile_(kt, crm, [{ name: 'a1', giaTri: 123 }]);
  const st = k => (r.rows.find(x => (x.key === k || x.key === k + '/2026')) || {}).status;
  assert.strictEqual(st('1T10'), 'KHOP');
  assert.strictEqual(st('765T10'), 'KHOP');                 // KT tach 2 dong, CRM 1 dong: gop theo ma roi so tong
  assert.strictEqual(st('3T10'), 'LECH_GIA_TRI'); assert.strictEqual(r.rows.find(x => (x.key === '3T10' || x.key === '3T10' + '/2026')).diff, 500000);
  assert.strictEqual(st('4T10'), 'LECH_SALE');
  assert.strictEqual(st('5T10'), 'CHI_KT'); assert.strictEqual(st('M444'), 'CHI_KT');
  assert.strictEqual(st('7T10'), 'CHI_CRM');
  assert.strictEqual(st('NG102T10'), 'KHOP');               // go cut nam van khop
  assert.strictEqual(r.cnt.khop, 3); assert.strictEqual(r.cnt.chiKT, 2); assert.strictEqual(r.cnt.chiCRM, 2); assert.strictEqual(r.cnt.lechGiaTri, 1); assert.strictEqual(r.cnt.lechSale, 1);
  assert.strictEqual(r.ktNoKey.length, 1); assert.strictEqual(r.tot.ktNoKeyValue, 216000);
  assert.strictEqual(r.suggest.length, 1); assert.strictEqual(r.suggest[0].ktKey, '5T10/2026'); assert.strictEqual(r.suggest[0].crmKey, '8T10/2026');
  assert.strictEqual(r.skipped.length, 1); assert.strictEqual(r.skipped[0].key, '6T10/2026');      // Pos goc co, so chot khong co
  assert.strictEqual(r.tot.mpRows, 1); assert.strictEqual(r.tot.cancelValue, 100000);
  // theo sale: chia deu theo the; KT tinh lai phai bang dung o TONG ke toan ghi san (a1 1500000? khong - gia lap khong dung tong that, chi kiem co du lieu)
  const a1 = r.bySale.find(x => x.sale === 'a1'); assert.ok(a1 && a1.crmReport === 123 && a1.ktChot === 1500000);
  // Don KT CO THEM ma CRM khong co (5T10 a1 700000 + M444 b2 800000) -> tu coi la DUNG (Duyen 02/12): tach rieng, chenh bo phan nay (khong tinh loi)
  assert.strictEqual(r.tot.ktExtraValue, 1500000, 'tong KT co them');
  assert.strictEqual(r.tot.diffAdj, r.tot.diff - 1500000, 'chenh tong sau khi bo KT co them');
  const b2 = r.bySale.find(x => x.sale === 'b2');
  assert.strictEqual(a1.ktExtra, 700000); assert.strictEqual(b2.ktExtra, 800000);
  r.bySale.forEach(x => assert.strictEqual(x.diffAdj, Math.round((x.ktRecalc - x.ktExtra - x.crmPos) * 100) / 100, 'diffAdj tung sale = KT tinh lai - KT co them - CRM'));
  assert.ok(/coi là ĐÚNG/.test(r.rows.find(x => (x.key === '5T10' || x.key === '5T10' + '/2026')).why), 'ly do dong KT co them ghi ro coi la dung');
  const both = ctx.ktReconcile_(ctx.ktParseWorkbook_([sheets[0]]), [], []);       // chi co so chot, CRM rong
  assert.strictEqual(both.cnt.chiKT, both.rows.length);
  return true;
}
suite(load(SRC)); console.log('✅ test-kt-recon: lõi đạt');

// ---- MUTATION: pha code, test PHAI do ----
const muts = [
  ['chi lay cot The dau (bo cot sale thu 2..)', s => s.replace('if (cN > cT + 1){', 'if (false){')],
  ['khong gop theo ma (ghi de thay vi cong)', s => s.replace('g.value += Number(it.value) || 0;', 'g.value = Number(it.value) || 0;')],
  ['khong bo nam khoi khoa', s => s.replace("return String(c).replace(/\\/\\d{2,4}$/, '');", 'return String(c);')],
  ['sai so cho phep qua rong', s => s.replace('var KT_TOL_ = 1;', 'var KT_TOL_ = 1e9;')],
  ['khong tach KT co them theo sale', s => s.replace('ktR2_(sExtra[k].value)', '0')],
  ['chenh tong khong tru KT co them', s => s.replace('tot.diffAdj = ktR2_(tot.diff - tot.ktExtraValue + tot.crmOtherMonthValue);', 'tot.diffAdj = tot.diff;')],
  ['so voi gia bao cao thay vi gia Pos goc', s => s.replace('(o.giaTriPos != null) ? Number(o.giaTriPos) : Number(o.giaTriSauGiam)', 'Number(o.giaTriSauGiam)')],
];
let bad = 0;
muts.forEach(([name, f]) => {
  const m = f(SRC); if (m === SRC) { console.log('❌ mutation không áp dụng được:', name); bad++; return; }
  let caught = false; try { suite(load(m)); } catch (e) { caught = true; }
  console.log(caught ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', name); if (!caught) bad++;
});

// ---- PHAM VI DOI SALE + gop ten hien thi/tai khoan (Duyen 02/12) ----
function suiteScope(ctx){
  const H = ['Thẻ', null, null, null, null, null, null, null, 'Ghi chú nội bộ', 'Nguồn đơn', 'Giá trị đơn hàng sau giảm giá', null, null, null, null, null, null, 'Tên sale ', 'TỔNG '];
  const L = (the, note, val, ex) => [the, null, null, null, null, null, null, null, note, 'FB', val, null, null, null, null, null, null].concat(ex || []);
  const kt = ctx.ktParseWorkbook_([{ name: 'S', rows: [H,
    L('ninhnga99', '1T11/2026', 1000000, ['ninhnga99', 1000000, ]),   // doi sale (tai khoan) = CRM "Mai Ninh"
    L('ctv9', '2T11/2026', 500000, ['ctv9', 500000]),                  // ngoai doi: bo qua
    L('ninhnga99, ctv9', '3T11/2026', 800000),                          // dong doi + ngoai doi: giu ca don, chia deu theo the
    L('ctv9', '4T11/2026', 300000)] }]);                                // ngoai doi, CRM khong co -> khong duoc bao "CRM thieu"
  const crm = [{ ghiChu: '1T11/2026', giaTriSauGiam: 1000000, saleBanValid: 'Mai Ninh', theSale: 'ninhnga99' }, { ghiChu: '5T11/2026', giaTriSauGiam: 9000000, theSale: '' },   // 5T11 khong sale -> ngoai doi
    { ghiChu: '3T11/2026', giaTriSauGiam: 800000, saleBanValid: 'Mai Ninh,ctv9', theSale: 'ninhnga99, ctv9' }, { ghiChu: '6T11/2026', giaTriSauGiam: 700000, saleBanValid: 'Mai Ninh' }];
  const canon = n => { const f = ctx.ktFold_(n); return f === 'mai ninh' || f === 'ninhnga99' ? 'ninh' : f; };
  const opts = { canon, inScope: k => k === 'ninh', label: k => k === 'ninh' ? 'Mai Ninh' : k };
  const r = ctx.ktReconcile_(kt, crm, [], opts);
  const st = k => (r.rows.find(x => (x.key === k || x.key === k + '/2026')) || {}).status;
  assert.strictEqual(st('1T11'), 'KHOP');                              // "Mai Ninh" == "ninhnga99"
  assert.strictEqual(st('3T11'), 'KHOP');
  assert.strictEqual(st('6T11'), 'CHI_CRM');                           // thuoc doi, KT khong co
  assert.strictEqual(st('2T11'), undefined); assert.strictEqual(st('4T11'), undefined); assert.strictEqual(st('5T11'), undefined);
  assert.strictEqual(r.rows.length, 3); assert.strictEqual(r.tot.outScope.ktCodes, 2); assert.strictEqual(r.tot.outScope.crmCodes, 1);
  assert.strictEqual(r.tot.ktValue, 1800000); assert.strictEqual(r.tot.crmValue, 2500000);
  assert.deepStrictEqual(Array.from(r.bySale.map(x => x.sale)), ['Mai Ninh']);     // khong co dong ctv9
  assert.strictEqual(r.bySale[0].ktRecalc, 1400000);                   // 1.000.000 + 800.000/2 (mau so van la moi sale tren the)
  const noScope = ctx.ktReconcile_(kt, crm, [], {});                   // khong loc -> thay ca ngoai doi
  assert.ok(noScope.rows.length > r.rows.length);
  return true;
}
suiteScope(load(SRC)); console.log('✅ test-kt-recon: phạm vi đội sale + gộp tên đạt');
const mutS = [['bo loc pham vi', s => s.replace("if (!inScope || Object.keys(G.map[k].sales).some(inScope)) keyIn[k] = true;", 'keyIn[k] = true;')],
  ['sale ten co dau cach bi rot (dung luat the Pancake cho CRM)', s => s.replace("? ktSalesCanon_(o.saleBanValid) : ktSales_(o.theSale)", "? ktSales_(o.saleBanValid) : ktSales_(o.theSale)")],
  ['khong gop ten (canon mac dinh)', s => s.replace('opts.canon || ktFold_', 'ktFold_')]];
mutS.forEach(([n, f]) => { const m = f(SRC); if (m === SRC){ console.log('❌ mutation không áp dụng:', n); bad++; return; } let c = false; try { suiteScope(load(m)); } catch (e){ c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++; });

// ---- MA THANG KHAC (Duyen 02/12): 1059T10 la don THANG 10, dang doi soat THANG 11 -> KHONG bao 'ke toan thieu' ----
function suiteMonth(ctx){
  assert.strictEqual(ctx.ktCodeMonth_('1059T10'), '10'); assert.strictEqual(ctx.ktCodeMonth_('NG102T10'), '10'); assert.strictEqual(ctx.ktCodeMonth_('5T9'), '9');
  assert.strictEqual(ctx.ktCodeMonth_('1059T10/2026'), '10', 'khoa co /nam'); assert.strictEqual(ctx.ktCodeMonth_('NG102T10/26'), '10'); assert.strictEqual(ctx.ktCodeMonth_('M444'), ''); assert.strictEqual(ctx.ktCodeMonth_('5T13'), ''); assert.strictEqual(ctx.ktCodeMonth_(''), '');
  assert.strictEqual(ctx.ktRefMonth_(null, ['1T11', '2T11', '3T10']), '11', 'thang pho bien nhat trong ma KT');
  assert.strictEqual(ctx.ktRefMonth_(null, ['1T11', '3T10']), '', 'hoa -> khong loc theo thang');
  assert.strictEqual(ctx.ktRefMonth_('2026-10', ['1T11']), '10'); assert.strictEqual(ctx.ktRefMonth_(11, []), '11'); assert.strictEqual(ctx.ktRefMonth_(null, ['M1', 'M2']), '');
  const H = ['Thẻ', null, null, null, null, null, null, null, 'Ghi chú nội bộ', 'Nguồn đơn', 'Giá trị đơn hàng sau giảm giá', null, null, null, null, null, null, 'Tên sale ', 'TỔNG '];
  const L = (the, note, val, ex) => [the, null, null, null, null, null, null, null, note, 'FB', val, null, null, null, null, null, null].concat(ex || []);
  const kt = ctx.ktParseWorkbook_([{ name: 'S', rows: [H, L('a1', '1T11/2026', 1000000, ['a1', 1000000]), L('a1', '2T11/2026', 500000), L('a1', '3T11/2026', 400000), L('a1', '9T10/2026', 300000)] }]);
  const crm = [{ ghiChu: '1T11/2026', giaTriSauGiam: 1000000, theSale: 'a1' }, { ghiChu: '1059T10/2026', giaTriSauGiam: 2000000, theSale: 'a1' }, { ghiChu: 'NG55T12/2026', giaTriSauGiam: 100000, theSale: 'a1' },
    { ghiChu: '7T11/2026', giaTriSauGiam: 700000, theSale: 'a1' }, { ghiChu: 'M444', giaTriSauGiam: 50000, theSale: 'a1' }];
  const r = ctx.ktReconcile_(kt, crm, []);
  const st = k => (r.rows.find(x => x.key === k) || {}).status;
  assert.strictEqual(r.refMonth, '11');
  assert.strictEqual(st('1059T10/2026'), 'NGOAI_KY'); assert.strictEqual(st('NG55T12/2026'), 'NGOAI_KY');
  assert.strictEqual(st('7T11/2026'), 'CHI_CRM', 'cung thang -> van la KT thieu'); assert.strictEqual(st('M444'), 'CHI_CRM', 'khong co thang -> van xet nhu cu');
  assert.strictEqual(st('9T10/2026'), 'CHI_KT');
  assert.strictEqual(r.cnt.ngoaiKy, 2); assert.strictEqual(r.sum.ngoaiKy, 2100000); assert.strictEqual(r.cnt.chiCRM, 2); assert.strictEqual(r.sum.chiCRM, 750000);
  assert.ok(/THÁNG 10/.test(r.rows.find(x => x.key === '1059T10/2026').why) && /THÁNG 11/.test(r.rows.find(x => x.key === '1059T10/2026').why), 'ly do ghi ro thang');
  assert.strictEqual(r.tot.crmOtherMonthValue, 2100000);
  assert.strictEqual(r.tot.diffAdj, r.tot.diff - r.tot.ktExtraValue + 2100000, 'chenh tong bo KT co them + bo don CRM thang khac');
  const a1 = r.bySale.find(x => x.sale === 'a1'); assert.strictEqual(a1.crmOtherMonth, 2100000);
  assert.strictEqual(a1.diffAdj, Math.round((a1.ktRecalc - a1.ktExtra - (a1.crmPos - 2100000)) * 100) / 100, 'diffAdj tung sale bo don CRM thang khac');
  assert.strictEqual(r.ngoaiKy.length, 2);
  // ep thang: doi soat THANG 10 -> 1059T10 tro lai thanh KT thieu, 7T11 thanh ngoai ky
  const r10 = ctx.ktReconcile_(kt, crm, [], { month: '2026-10' }); const st10 = k => (r10.rows.find(x => x.key === k) || {}).status;
  assert.strictEqual(r10.refMonth, '10'); assert.strictEqual(st10('1059T10/2026'), 'CHI_CRM'); assert.strictEqual(st10('7T11/2026'), 'NGOAI_KY');
  // file KT khong co ma co thang (hoac hoa) -> khong loc: moi ma CRM-only van la KT thieu
  const ktNo = ctx.ktParseWorkbook_([{ name: 'S', rows: [H, L('a1', 'M1', 1000000, ['a1', 1000000]), L('a1', 'M2', 500000)] }]);
  const rN = ctx.ktReconcile_(ktNo, crm, []); assert.strictEqual(rN.refMonth, ''); assert.strictEqual(rN.cnt.ngoaiKy, 0);
  return true;
}
suiteMonth(load(SRC)); console.log('✅ test-kt-recon: mã tháng khác (1059T10 khi đối soát T11) đạt');
const mutM = [['khong loc ma thang khac', s => s.replace('if (cm && refMonth && cm !== refMonth){', 'if (false){')],
  ['bo qua opts.month', s => s.replace('ktRefMonth_(opts.month, K0.order)', 'ktRefMonth_(null, K0.order)')],
  ['diffAdj tung sale khong bo don CRM thang khac', s => s.replace('(cr - ot)', 'cr')],
  ['thang khong kiem tra 1..12', s => s.replace('return (n >= 1 && n <= 12) ? String(n) : \'\';', 'return String(n);')],
  ['hoa thang van chon 1', s => s.replace('return tie ? \'\' : best;', 'return best;')]];
mutM.forEach(([n, f]) => { const m = f(SRC); if (m === SRC){ console.log('❌ mutation không áp dụng:', n); bad++; return; } let c = false; try { suiteMonth(load(m)); } catch (e){ c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++; });
process.exit(bad ? 1 : 0);

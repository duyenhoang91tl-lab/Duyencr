#!/usr/bin/env node
// Test (Duyên 02/12/2026): 1 đơn = CT theo bill (1 CT cao nhất) + thưởng sản phẩm bán (Tỳ Hưu…) + T21/T31 Tourmaline cao cấp (cộng riêng, chỉ mốc cao nhất, có ngưỡng). NGUYÊN NHÂN GỐC: T21/T31 nằm chung "best" với combo nên combo bị mất, và rule "cùng CT chỉ tính 1 lần" nuốt thưởng.
// Chạy: node tools/test-bonus-bill-plus-product.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const j12 = R('js/12-fn-rendersalesreporttabe.js'), j01 = R('js/01-fn-splitmulti.js'), j05 = R('js/05-fn-saveeditphone.js'), j27 = R('js/27-fn-bonuscore.js'), j62 = R('js/62-sale-channel-periods.js');
const fn = (src, n) => { let i = src.indexOf('\nfunction ' + n + '('); if (i < 0) i = src.indexOf('\nasync function ' + n + '('); if (i < 0) throw new Error('khong thay ' + n); return src.slice(i + 1, src.indexOf('\n}\n', i) + 3); };
let fails = 0; const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('ok   ' + m); };
function load(mutate) {
  const ctx = { loadLS: () => null, SALE_CHANNELS: { 'An': 'online' }, SALE_CHANNEL_PERIODS: {}, BONUS_PROGRAMS: [], _srMoney: n => String(n), accounts: [], _acctNamesOf: () => [] };
  vm.createContext(ctx);
  let src12 = j12; if (mutate) src12 = mutate(src12);
  vm.runInContext(j27 + '\n' + fn(j05, 'esc') + fn(j01, 'splitMulti_') + j01.match(/function isNumTagSale_\(x\)\{[^\n]*\}/)[0] + '\nvar _SALE_ALIAS_MAP = {};\n' + fn(j01, '_cfgAliasesOf') + fn(j01, '_cfgByAlias') + fn(j01, '_saleChannelOf_') + ['_scpNorm_', '_scpListOf_', '_saleChannelOn_'].map(n => fn(j62, n)).join('\n') +
    ['_bonusProgramApplies_', '_ddmmyyyyToYmd_', '_daysSinceStart_', '_saleStartDate_', '_bonusProductQty_', '_bonusNamesOfOrder_', '_bonusParticipants_', '_bonusCodeTokens_', '_bonusMergeGhep_', '_bonusDedupeOrders_', '_bonusIsTourCaoCap_', '_orderRevenueShares_',
      '_bonusNormSrc_', '_bonusSourceOk_', '_bonusOrderProductQtys_', '_bonusAggSources_', '_bonusRequireKw_', '_bonusRequireProductOk_', '_computeBonusData_'].map(n => fn(src12, n)).join('\n'), ctx);
  return (progs, orders) => { ctx.P = progs; ctx.O = orders; return JSON.parse(vm.runInContext('BONUS_PROGRAMS = P; JSON.stringify(_computeBonusData_(O))', ctx)); };
}
const base = { dateFrom: '', dateTo: '', audience: { online: false, offline: false }, product: '', requireProduct: '', tier: { enabled: false, rows: [] }, revenue: { enabled: false, scope: 'order', min: '', max: '' }, firstOrder: { enabled: false, amount: '' }, probationDay: { enabled: false }, bonusAmount: '' };
const P = (o) => Object.assign({}, base, o);
const tour = P({ id: 't', name: 'Ty Huu Tourmaline', product: 'tỳ hưu thiên lộc+tour', bonusAmount: 8000 });
const billMix = P({ id: 'b', name: 'Bill 15tr (20k)', revenue: { enabled: true, scope: 'order', min: 15000000, max: '' }, bonusAmount: 20000 });
const bill10 = P({ id: 'c', name: 'Don tu 10tr', revenue: { enabled: true, scope: 'order', min: 10000000, max: '' }, bonusAmount: 20000 });
const bill15 = P({ id: 'd', name: 'Don tu 15tr', revenue: { enabled: true, scope: 'order', min: 15000000, max: '' }, bonusAmount: 30000 });
const ds60 = P({ id: 'e', name: 'DS ngay 60tr', revenue: { enabled: true, scope: 'day', min: 60000000, max: '' }, bonusAmount: 50000 });
const ds100 = P({ id: 'f', name: 'DS ngay 100tr', revenue: { enabled: true, scope: 'day', min: 100000000, max: '' }, bonusAmount: 100000 });
const SP = 'VÒNG CUỐN 3 (TÓC VG) ,HẠT ĐỒNG ĐIẾU TÓC VÀNG ,CHARM TỲ HƯU THIÊN LỘC TOUR SIZE 3 ,CHARM HỒ LY NHÂN DUYÊN (TÓC VG)';
const ord = (id, ma, val, extra) => Object.assign({ id, saleBan: 'Dung Nguyen, Mai Ninh', nguonDon: 'fb', sanPham: SP, soLuong: '1, 1, 1, 1', giaTriDon: val, ghiChu: ma, ngayTao: '12/11/2026 10:00', baseNgayTao: '2026-11-12', donGoc: true }, extra || {});
const sale = (r, n) => (r.bySale.find(x => x.name === n) || { total: 0, items: [] });
// Duyên 02/12/2026 (chốt lại): bill combo + T21/T31 (Tourmaline cao cấp) + Tỳ Hưu = thưởng ĐỦ cả 3, không loại nhau. Mỗi CT chỉ tính 1 lần.
const bill20 = P({ id: 'b20', name: 'Combo 4 SP 20tr (20k)', revenue: { enabled: true, scope: 'order', min: 20000000, max: '' }, bonusAmount: 20000 });
const T21 = P({ id: 't21', name: 'Tourmaline cao cấp — đơn từ 21tr500', requireProduct: 'nhẫn tour trơn cao cấp', excludeCancelled: true, revenue: { enabled: true, scope: 'order', min: 21500000, max: '' }, bonusAmount: 100000 });
const T31 = P({ id: 't31', name: 'Tourmaline cao cấp — đơn từ 31tr500', requireProduct: 'nhẫn tour trơn cao cấp', excludeCancelled: true, revenue: { enabled: true, scope: 'order', min: 31500000, max: '' }, bonusAmount: 200000 });
const THT = P({ id: 'tht', name: 'Tỳ Hưu Thiên Lộc Tourmaline', product: 'tỳ hưu thiên lộc+tour', bonusAmount: 8000 });
const SP4 = 'TRANG SỨC NHẪN TOUR TRƠN CAO CẤP, CHARM TỲ HƯU THIÊN LỘC TOUR, VÒNG CUỐN 3, CHARM HỒ LY';
const o1 = (val, extra) => Object.assign({ id: 1, saleBan: 'An', nguonDon: 'fb', sanPham: SP4, maSanPham: 'TC1;TH1;V1;H1', soLuong: '1, 1, 1, 1', giaTriDon: val, ghiChu: '900T11/2026', ngayTao: '12/11/2026 10:00', baseNgayTao: '2026-11-12', donGoc: true }, extra || {});
const calc = load();
let r = calc([bill20, T21, T31, THT], [o1(22000000)]);
ok(sale(r, 'An').total === 128000 && sale(r, 'An').items.length === 3, 'bill 22tr: combo 20k + T21 100k + Tỳ Hưu 8k = 128k (đủ cả 3): ' + sale(r, 'An').total + ' / ' + sale(r, 'An').items.length + ' lượt');
r = calc([bill20, T21, T31, THT], [o1(32000000)]);
ok(sale(r, 'An').total === 228000, 'bill 32tr: combo 20k + CHỈ T31 200k (không cộng T21) + Tỳ Hưu 8k = 228k: ' + sale(r, 'An').total);
r = calc([bill20, T21, T31, THT], [o1(20500000)]);
ok(sale(r, 'An').total === 28000, 'bill 20,5tr dưới ngưỡng T21: combo 20k + Tỳ Hưu 8k, KHÔNG T21 = 28k: ' + sale(r, 'An').total);
r = calc([bill20, T21, THT], [o1(22000000, { trangThai: 'Đã hủy' })]);
ok(sale(r, 'An').total === 28000, 'đơn huỷ: T21 bị loại, combo + Tỳ Hưu vẫn tính = 28k: ' + sale(r, 'An').total);
// T21 đã tích mã chuẩn: vẫn chỉ 1 lần (100k, không 200k), dưới ngưỡng = 0
const T21c = Object.assign({}, T21, { productCodes: ['tc1'] });
r = calc([bill20, T21c, THT], [o1(22000000)]);
ok(sale(r, 'An').total === 128000, 'T21 tích mã: vẫn 100k 1 lần (không nhân đôi): ' + sale(r, 'An').total);
r = calc([T21c], [o1(15000000)]);
ok(sale(r, 'An').total === 0, 'T21 tích mã nhưng đơn 15tr dưới ngưỡng → 0 (không trả theo mã)');
// 2 CT combo khác nhau vẫn chỉ 1 (cao nhất) — luật bill không đổi
r = calc([bill10, bill15, bill20], [o1(22000000)]);
ok(sale(r, 'An').total === 30000, '3 CT bill đạt → vẫn chỉ 1 CT bill cao nhất 30k: ' + sale(r, 'An').total);

// MUTATION: quay lại luật cũ (T21 tranh với combo / cùng CT tính 1 lần) → test phải đỏ
const bad = (name, mutate) => { const c = load(mutate); const rr = c([bill20, T21, T31, THT], [o1(22000000)]); const caught = sale(rr, 'An').total !== 128000; console.log((caught ? '✅ bắt được — ' : '❌ KHÔNG bắt được — ') + name); if (!caught) fails++; };
bad('T21 quay lại tranh mức cao nhất với combo', s => s.replace('if (_bcIsTourCaoCapName_(p.name)){ if (!bestTc', 'if (false){ if (!bestTc'));
bad('bỏ cộng T21 riêng', s => s.replace("if (bestTc) cands.push({ex:bestTc, scope:'Theo sản phẩm'});", ''));
// GAS (thưởng CS): cùng cấu trúc
const G = R('gas_v13.js');
ok(/bestTc = \{ amount: amt2/.test(G) && /if \(bestTc\) cands\.push/.test(G) && !/best\.program === ex\.program/.test(G), 'GAS buildCsStats_ có bestTc cộng riêng và không còn gộp "cùng CT chỉ 1 lần" với bill');
ok(!/best && best\.program === ex\.program/.test(j12), 'js/12 không còn nhánh gộp cùng CT');
if (fails) { console.error('FAILED ' + fails); process.exit(1); } console.log('ALL BILL-PLUS-PRODUCT TESTS PASSED');

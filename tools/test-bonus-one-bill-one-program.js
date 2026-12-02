#!/usr/bin/env node
// Test (Duyên 02/12/2026, đơn 417T11/2026 tính thưởng nhiều lần cho 1 Sale): (1) nhiều bản sao của CÙNG 1 đơn (cùng mã bộ đếm + bộ Sale + ngày lên Base) chỉ tính 1 lần;
// (2) 1 BILL chỉ nhận ĐÚNG 1 chương trình (CT theo bill: mức cao nhất; thưởng theo sản phẩm bán cộng riêng — Duyên chốt lại 02/12); (3) thưởng doanh số/ngày lấy mức cao nhất trong ngày, doanh thu ngày gồm cả đơn đã nhận thưởng bill.
// Chạy: node tools/test-bonus-one-bill-one-program.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const j12 = R('js/12-fn-rendersalesreporttabe.js'), j01 = R('js/01-fn-splitmulti.js'), j05 = R('js/05-fn-saveeditphone.js'), j27 = R('js/27-fn-bonuscore.js'), j62 = R('js/62-sale-channel-periods.js');
const fn = (src, n) => { let i = src.indexOf('\nfunction ' + n + '('); if (i < 0) i = src.indexOf('\nasync function ' + n + '('); if (i < 0) throw new Error('khong thay ' + n); return src.slice(i + 1, src.indexOf('\n}\n', i) + 3); };
let fails = 0; const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('ok   ' + m); };
function load(mutate) {
  const ctx = { loadLS: () => null, SALE_CHANNELS: { 'Dung Nguyen': 'online', 'Mai Ninh': 'online' }, SALE_CHANNEL_PERIODS: {}, BONUS_PROGRAMS: [], _srMoney: n => String(n), accounts: [], _acctNamesOf: () => [] };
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

const calc = load();
// Ca thật: đơn 417T11 (bill 15.365.000, có Tỳ Hưu Tourmaline x1 = 8k), 4 bản sao → CHỈ 1 lượt thưởng/Sale và là chương trình cao nhất (20k chia 2 = 10k).
let r = calc([tour, billMix], [ord(1, '417T11/2026', 15365000), ord(2, '417T11/2026', 15365000), ord(3, '417T11/2026', 15365000), ord(4, '417T11/2026', 15365000)]);
ok(sale(r, 'Dung Nguyen').items.length === 2 && sale(r, 'Dung Nguyen').total === 14000, '417T11 x4 bản sao → tính 1 lần: bill 20k/2 + Tỳ Hưu 8k/2 = 14.000/Sale: ' + sale(r, 'Dung Nguyen').total + ' / ' + sale(r, 'Dung Nguyen').items.length + ' lượt');
ok(sale(r, 'Mai Ninh').total === 14000, 'Mai Ninh cũng 14.000');
// Bản sao có giá trị khác nhau (dòng thiếu tiền): giữ dòng có giá trị đơn lớn nhất
r = calc([billMix], [ord(1, '417T11/2026', 5000000), ord(2, '417T11/2026', 15365000)]);
ok(sale(r, 'Dung Nguyen').total === 10000, 'bản sao giá trị khác nhau → lấy dòng lớn nhất, không tính 2 lần');
// 1 bill, nhiều chương trình đạt → chỉ MỘT, lấy cao nhất (đơn 21tr: combo 10tr 20k + 15tr 30k + vòng mix 20k + Tỳ Hưu 8k → 30k)
r = calc([bill10, bill15, billMix, tour], [ord(1, '10T11/2026', 21000000)]);
ok(sale(r, 'Dung Nguyen').items.length === 2 && sale(r, 'Dung Nguyen').total === 19000, '1 bill chỉ 1 CT THEO BILL (cao nhất 30k/2 = 15k) + thưởng sản phẩm 8k/2 = 19k: ' + sale(r, 'Dung Nguyen').total);
// Thưởng sản phẩm bán CỘNG với 1 CT theo bill
const tourBig = P({ id: 'tb', name: 'Tour x', product: 'tỳ hưu thiên lộc+tour', bonusAmount: 50000 });
r = calc([bill10, tourBig], [ord(1, '20T11/2026', 12000000)]);
ok(sale(r, 'Dung Nguyen').total === 35000 && sale(r, 'Dung Nguyen').items.length === 2, 'CT sản phẩm 50k/2 + bill 20k/2 = 35k (thưởng sản phẩm cộng với 1 CT bill)');
// 2 bill KHÁC mã → mỗi bill 1 lượt
r = calc([bill10], [ord(1, '30T11/2026', 12000000), ord(2, '31T11/2026', 12000000)]);
ok(sale(r, 'Dung Nguyen').items.length === 2, '2 mã đơn khác nhau → 2 lượt');
// Doanh số/ngày: chỉ MỘT mức cao nhất, doanh thu ngày gồm cả đơn đã thưởng bill; bản sao không nhân doanh thu ngày
r = calc([bill10, ds60, ds100], [ord(1, 'A1T11/2026'.replace('A1', '41'), 40000000, { saleBan: 'Dung Nguyen' }), ord(2, '42T11/2026', 30000000, { saleBan: 'Dung Nguyen' })]);
const dayRows = sale(r, 'Dung Nguyen').items.filter(x => x.scope === 'Theo ngày (doanh số)');
ok(dayRows.length === 1 && dayRows[0].amount === 50000, 'DS ngày 70tr (gồm cả 2 đơn đã thưởng bill) → chỉ mốc 60tr = 50k: ' + JSON.stringify(dayRows.map(x => x.amount)));
r = calc([ds60, ds100], [ord(1, '41T11/2026', 40000000, { saleBan: 'Dung Nguyen' }), ord(2, '41T11/2026', 40000000, { saleBan: 'Dung Nguyen' })]);
ok(sale(r, 'Dung Nguyen').items.filter(x => x.scope === 'Theo ngày (doanh số)').length === 0, 'cùng 1 đơn 40tr bị lặp 2 bản sao → doanh thu ngày vẫn 40tr (không đạt 60tr)');

// MUTATION: bỏ gộp bản sao / bỏ luật 1 bill 1 CT → test phải đỏ
const bad = (name, mutate) => { const before = fails; const c = load(mutate); const rr = c([tour, billMix], [ord(1, '417T11/2026', 15365000), ord(2, '417T11/2026', 15365000), ord(3, '417T11/2026', 15365000), ord(4, '417T11/2026', 15365000)]);
  const caught = sale(rr, 'Dung Nguyen').total !== 10000; console.log((caught ? '✅ bắt được — ' : '❌ KHÔNG bắt được — ') + name); if (!caught) fails++; };
bad('bỏ gộp bản sao', s => s.replace('orders = _bonusDedupeOrders_(orders);', ''));
bad('quay lại cộng dồn bill + sản phẩm', s => s.replace('cands.forEach(function(c){ if (!pick || c.ex.amount > pick.ex.amount) pick = c; });', 'cands.forEach(function(c){ pick = pick || c; });').replace('if (pick){\n        var rec = ensure(name), ex = pick.ex', 'if (pick && cands.length > 1){ cands.slice(1).forEach(function(c){ ensure(name).total += Math.round(c.ex.amount / nParts); }); }\n      if (pick){\n        var rec = ensure(name), ex = pick.ex'));
if (fails) { console.error('FAILED ' + fails); process.exit(1); } console.log('ALL ONE-BILL-ONE-PROGRAM TESTS PASSED');

#!/usr/bin/env node
// Test Node: thuong theo SAN PHAM (ma x so luong) + theo NGUON (chung online/offline) trong js/12 + buildDonProducts_ trong gas_v13.js.
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const j12 = R('js/12-fn-rendersalesreporttabe.js'), g = R('gas_v13.js'), j01 = R('js/01-fn-splitmulti.js'), j05 = R('js/05-fn-saveeditphone.js');
const fn = (src, n) => { let i = src.indexOf('\nfunction ' + n + '('); if (i < 0) i = src.indexOf('\nasync function ' + n + '(');   // 26/11: hàm có thể đã chuyển sang async (uiConfirm)
  if (i < 0) throw new Error('khong thay ' + n); return src.slice(i + 1, src.indexOf('\n}\n', i) + 3); };
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const j27 = R('js/27-fn-bonuscore.js'), j62 = R('js/62-sale-channel-periods.js');
const ctx = { loadLS: () => null, SALE_CHANNELS: { An: 'online', Binh: 'offline' }, SALE_CHANNEL_PERIODS: {}, BONUS_PROGRAMS: [], _srMoney: n => String(n), accounts: [], _acctNamesOf: () => [] };
vm.createContext(ctx);
vm.runInContext(j27 + '\n' + fn(j05, 'esc') + fn(j01, 'splitMulti_') + j01.match(/function isNumTagSale_\(x\)\{[^\n]*\}/)[0] + '\n' + 'var _SALE_ALIAS_MAP = {};\n' + fn(j01, '_cfgAliasesOf') + fn(j01, '_cfgByAlias') + fn(j01, '_saleChannelOf_') + ['_scpNorm_', '_scpListOf_', '_saleChannelOn_'].map(n => fn(j62, n)).join('\n') + ['_bonusProgramApplies_', '_ddmmyyyyToYmd_', '_daysSinceStart_', '_saleStartDate_', '_bonusProductQty_', '_bonusNamesOfOrder_', '_bonusParticipants_', '_bonusCodeTokens_', '_bonusMergeGhep_', '_bonusDedupeOrders_', '_bonusIsTourCaoCap_', '_orderRevenueShares_',
  '_bonusNormSrc_', '_bonusSourceOk_', '_bonusOrderProductQtys_', '_bonusAggSources_', '_bonusRequireKw_', '_bonusRequireProductOk_', '_computeBonusData_'].map(n => fn(j12, n)).join('\n'), ctx);
const calc = (progs, orders) => { ctx.P = progs; ctx.O = orders; return JSON.parse(vm.runInContext('BONUS_PROGRAMS = P; JSON.stringify(_computeBonusData_(O))', ctx)); };
const base = { dateFrom: '', dateTo: '', audience: { online: false, offline: false }, product: '', requireProduct: '', tier: { enabled: false, rows: [] }, revenue: { enabled: false, scope: 'order', min: '', max: '' }, firstOrder: { enabled: false, amount: '' }, probationDay: { enabled: false }, bonusAmount: '' };
const o = (id, sale, nguon, ma, sl, val, ngay) => ({ id, saleBan: sale, nguonDon: nguon, maSanPham: ma, soLuong: sl, sanPham: 'x', giaTriDon: val || 1000000, ngayTao: ngay || '05/09/2026 10:00' });
// --- san pham ---
const prod = Object.assign({}, base, { id: 'p1', name: 'Thuong SP', prodRules: { enabled: true, items: [{ code: 'SP1', name: 'Ty huu', amount: '10000' }, { code: 'sp2', name: 'Nhan', amount: 5000 }, { code: 'SP9', name: 'Khong ban', amount: 99999 }] } });
let r = calc([prod], [o(1, 'An', 'fb', 'SP1;SP2;SP3', '2, 1, 4'), o(2, 'An, Binh', 'fb', 'SP1', '3')]);
const an = r.bySale.find(x => x.name === 'An'), bi = r.bySale.find(x => x.name === 'Binh');
ok(an.total === 25000 + 15000, 'An: don1 25k + don2 chia doi 15k = ' + an.total);
ok(bi.total === 15000, 'Binh: nua don2 = ' + bi.total);
ok(an.items.every(x => x.scope === 'Theo sản phẩm'), 'scope');
// 2 chuong trinh SP khac nhau cung don -> 1 BILL CHI 1 CHUONG TRINH, lay muc cao nhat (Duyen 02/12/2026): 25000 (khong cong 4000)
const prodB = Object.assign({}, prod, { id: 'p2', name: 'SP khac', prodRules: { enabled: true, items: [{ code: 'SP3', name: 'Khac', amount: 1000 }] } });
r = calc([prod, prodB], [o(1, 'An', 'fb', 'SP1;SP2;SP3', '2, 1, 4')]);
ok(r.bySale[0].total === 29000, '2 CT thuong san pham khac nhau cung don -> cong don (25000 + 4000): ' + r.bySale[0].total);
// ma khong khop -> 0 ; tat enabled -> 0
ok(calc([Object.assign({}, prod, { prodRules: { enabled: false, items: prod.prodRules.items } })], [o(1, 'An', 'fb', 'SP1', '2')]).total === 0, 'tat thi 0');
ok(calc([prod], [o(1, 'An', 'fb', 'ZZ', '2')]).total === 0, 'ma khong khop');
// --- nguon ---
const src = Object.assign({}, base, { id: 's1', name: 'Nguon FB', sources: ['Facebook'], tier: { enabled: true, rows: [{ count: 2, bonus: 30000 }] } });
const day = [o(1, 'An', 'facebook', 'A', '1'), o(2, 'An', ' FACEBOOK ', 'A', '1'), o(3, 'An', 'zalo', 'A', '1'),      // An: 2 don FB + 1 zalo -> dat bac 2
  o(4, 'Binh', 'facebook', 'A', '1'), o(5, 'Binh', 'zalo', 'A', '1'), o(6, 'Binh', 'zalo', 'A', '1'),                  // Binh: 1 FB + 2 zalo -> KHONG dat (chi dem FB)
  o(7, 'Chi', 'facebook', 'A', '1'), o(8, 'Chi', 'facebook', 'A', '1')];                                               // Chi chua phan loai kenh -> van duoc (chung online/offline)
r = calc([src], day);
const by = n => (r.bySale.find(x => x.name === n) || { total: 0 }).total;
ok(by('An') === 30000 && by('Binh') === 0 && by('Chi') === 30000, 'theo nguon: ' + JSON.stringify(r.bySale.map(x => [x.name, x.total])));
// CT theo nguon voi audience online: van ap chung (bo qua audience)
r = calc([Object.assign({}, src, { audience: { online: true, offline: false } })], day);
ok(by('Binh') === 0 && by('Chi') === 30000 && by('An') === 30000, 'bo qua audience khi co nguon');
// CT khong co nguon van tinh tat ca (3 don An)
r = calc([Object.assign({}, src, { sources: [] })], day);
ok(by('An') === 30000 && by('Binh') === 30000, 'khong gioi han nguon = nhu cu');
// doanh so ngay chi cong don thuoc nguon
r = calc([Object.assign({}, base, { id: 'r1', name: 'DS FB', sources: ['facebook'], revenue: { enabled: true, scope: 'day', min: 3000000, max: '' }, bonusAmount: 50000 })],
  [o(1, 'An', 'facebook', 'A', '1', 2000000), o(2, 'An', 'zalo', 'A', '1', 5000000)]);
ok(r.total === 0, 'doanh so chi tinh nguon FB (2tr < 3tr): ' + r.total);
// nguon theo don + gia tri don
r = calc([Object.assign({}, base, { id: 'r2', name: 'Don FB', sources: ['facebook'], revenue: { enabled: true, scope: 'order', min: 1000000, max: '' }, bonusAmount: 20000 })],
  [o(1, 'An', 'facebook', 'A', '1', 2000000), o(2, 'An', 'zalo', 'A', '1', 5000000)]);
ok(r.total === 20000, 'don theo nguon: ' + r.total);
// --- GAS buildDonProducts_ ---
const gctx = { _donHasExcludedStatus_: t => /hoan/i.test(t || '') }; vm.createContext(gctx);
vm.runInContext(fn(g, 'splitMulti_') + fn(g, 'buildDonProducts_'), gctx);
gctx.rows = [{ trangThai: '', maSanPham: 'SP1;SP2', sanPham: 'Ty huu, Nhan', soLuong: '2, 1' }, { trangThai: '', maSanPham: 'SP1', sanPham: 'Ty huu', soLuong: '3' }, { trangThai: 'Da hoan', maSanPham: 'SP1', sanPham: 'Ty huu', soLuong: '9' },
  { trangThai: '', maSanPham: 'SP3;SP4', sanPham: 'Chi mot ten', soLuong: '1, 1' }];
const pr = vm.runInContext('buildDonProducts_(rows)', gctx);
ok(pr[0].code === 'SP1' && pr[0].qty === 5 && pr[0].name === 'Ty huu' && pr.find(x => x.code === 'SP2').name === 'Nhan' && pr.find(x => x.code === 'SP3').name === '', 'buildDonProducts_: ' + JSON.stringify(pr));
console.log('ALL BONUS TESTS PASSED');
// --- ve thu form modal (khong loi, co muc 4b/4c) ---
const uctx = { esc: s => String(s == null ? '' : s), _srState: { nguonOptions: ['facebook', 'zalo'], optionsLoaded: true }, gsUrl: '', setTimeout: () => 0, document: { getElementById: () => null }, _bpDraft: null, BONUS_PROGRAMS: [] };
vm.createContext(uctx);
vm.runInContext(['_bonusNormSrc_', '_bonusRequireKw_', '_bpNewProgram', '_bpNormalize_', '_bpProdSectionHtml_', '_bpProdListHtml_', '_bpProdSelHtml_', '_bpSrcSectionHtml_', '_bpSrcListHtml_', '_bpSrcSelHtml_', '_bpNorm_', '_bpFacetHtml_', '_bpFilteredProducts_', '_bpProdPickAll', '_bpPickAllHtml_', '_bpFacetToggle', '_bpProdRefresh_', '_bpSrcRefresh_', '_bpProdToggle', '_bpSrcToggle', '_bpXSrcListHtml_', '_bpXSrcSelHtml_', '_bpXSrcRefresh_', '_bpXSrcToggle'].map(n => fn(j12, n)).join('\n') +
  '\nfunction _bpLoadFacets_(){}function _bpLoadProducts_(){}var _bpFacets=null,_bpFacetLoading=false,_bpSizeSel=[],_bpMatSel=[];var _bpProducts=[{code:"SP1",name:"Tỳ hưu Tourmaline 10mm",qty:5},{code:"SP2",name:"Tỳ hưu Thạch anh 12mm",qty:4},{code:"SP3",name:"Nhẫn bạc",qty:1}], _bpProdLoading=false,_bpProdErr="",_bpProdQuery="",_bpSrcQuery="",_bpXSrcQuery="";_bpDraft=_bpNormalize_(_bpNewProgram());_bpDraft.prodRules.enabled=true;', uctx);
const html = vm.runInContext('_bpProdSectionHtml_(_bpDraft)+_bpSrcSectionHtml_(_bpDraft)', uctx);
ok(/Tỳ hưu/.test(html) && /facebook/.test(html) && /4b\./.test(html) && /4c\./.test(html), 'form render');
vm.runInContext('_bpProdToggle("SP1",true);_bpSrcToggle("zalo",true);', uctx);
ok(vm.runInContext('_bpDraft.prodRules.items.length===1&&_bpDraft.sources[0]==="zalo"', uctx), 'toggle');
vm.runInContext('_bpDraft.prodRules.items=[];_bpProdQuery="ty huu"', uctx);
ok(vm.runInContext('_bpFilteredProducts_().length', uctx) === 2, 'tim khong dau');
vm.runInContext('_bpFacets={sizes:["10mm","12mm"],mats:["Tourmaline","Thạch anh"]};_bpMatSel=["Tourmaline"]', uctx);
ok(vm.runInContext('_bpFilteredProducts_().length', uctx) === 1, 'loc chat lieu');
vm.runInContext('_bpMatSel=[];_bpSizeSel=["12mm"]', uctx);
ok(vm.runInContext('_bpFilteredProducts_()[0].code', uctx) === 'SP2', 'loc size');
vm.runInContext('_bpSizeSel=[];_bpProdPickAll()', uctx);
ok(vm.runInContext('_bpDraft.prodRules.items.length', uctx) === 2, 'tich tat ca ket qua');
ok(/Lọc thêm theo Size/.test(vm.runInContext('_bpFacetHtml_()', uctx)), 'facet html');
console.log('FORM OK');

// --- MOC PHAN LOAI THEO NGAY (js/62): Sale doi tu Thu viec -> Online giua ky, CT theo doi tuong ap dung DUNG theo loai tai ngay don ---
{
  const onlineOnly = Object.assign({}, base, { id: 'pp', name: 'CT Online', audience: { online: true, offline: false }, bonusAmount: '10000', revenue: { enabled: true, scope: 'order', min: '1', max: '' } });
  ctx.SALE_CHANNELS.Chi = 'online';   // hien tai = chinh thuc
  ctx.SALE_CHANNEL_PERIODS = { Chi: [{ from: '2026-09-10', channel: 'probation' }, { from: '2026-10-11', channel: 'online' }] };
  const rr = calc([onlineOnly], [o(1, 'Chi', 'fb', '', '1', 1000000, '15/09/2026 10:00'), o(2, 'Chi', 'fb', '', '1', 1000000, '10/10/2026 23:00'), o(3, 'Chi', 'fb', '', '1', 1000000, '11/10/2026 08:00')]);
  const chi = rr.bySale.find(x => x.name === 'Chi');
  ok(chi && chi.total === 10000 && chi.items.length === 1 && chi.items[0].date === '2026-10-11', 'chi don tu 11/10 (chinh thuc) nhan thuong CT Online: ' + JSON.stringify(chi));
  ctx.SALE_CHANNEL_PERIODS = {};   // khong co moc -> nhu cu: ca 3 don theo loai hien tai (online)
  const r0 = calc([onlineOnly], [o(1, 'Chi', 'fb', '', '1', 1000000, '15/09/2026 10:00'), o(3, 'Chi', 'fb', '', '1', 1000000, '11/10/2026 08:00')]);
  ok(r0.bySale.find(x => x.name === 'Chi').total === 20000, 'khong co moc -> hanh vi cu');
  console.log('moc phan loai theo ngay: PASS');
}

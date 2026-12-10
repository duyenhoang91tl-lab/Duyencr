#!/usr/bin/env node
// Test (Duyên 02/12/2026, đơn 354T11/2026 giá trị 23.655.000đ KHÔNG có Tourmaline vẫn nhận "Tourmaline cao cấp — đơn từ 21tr500" 100k):
// CT lưu từ form có requireProduct = '' (chuỗi rỗng) nên khoá dự phòng 'nhẫn tour' theo tên CT không chạy. Nay: ô rỗng → dự phòng; ô có chữ vẫn thắng; CT khác tên không bị gate.
// Kiểm cả web (js/12 + js/27) và GAS (gas_v13.js). Chạy: node tools/test-bonus-tour-cao-cap-gate.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const fn = (src, n) => { let i = src.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('khong thay ' + n); return src.slice(i + 1, src.indexOf('\n}\n', i) + 3); };
let fails = 0; const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('ok   ' + m); };
const j12 = R('js/12-fn-rendersalesreporttabe.js'), j27 = R('js/27-fn-bonuscore.js'), j01 = R('js/01-fn-splitmulti.js'), j05 = R('js/05-fn-saveeditphone.js'), j62 = R('js/62-sale-channel-periods.js'), G = R('gas_v13.js');
const base = { dateFrom: '', dateTo: '', audience: { online: false, offline: false }, product: '', requireProduct: '', tier: { enabled: false, rows: [] }, revenue: { enabled: false, scope: 'order', min: '', max: '' }, firstOrder: { enabled: false, amount: '' }, probationDay: { enabled: false }, bonusAmount: '' };
const T21 = (rp) => Object.assign({}, base, { id: 't21', name: 'Tourmaline cao cấp — đơn từ 21tr500', requireProduct: rp, revenue: { enabled: true, scope: 'order', min: 21500000, max: '' }, bonusAmount: 100000 });
const ord = (sp, val) => ({ id: 1, saleBan: 'An', nguonDon: 'fb', sanPham: sp, maSanPham: 'X1', soLuong: '1', giaTriDon: val, ghiChu: '354T11/2026', ngayTao: '10/11/2026 10:00', baseNgayTao: '2026-11-10', donGoc: true });
const NOTOUR = 'VÒNG CUỐN 3 TÓC VÀNG, NHẪN TỲ HƯU VÀNG, CHARM HỒ LY', TOUR = 'NHẪN TOUR TRƠN CAO CẤP 3 LI, VÒNG CUỐN 3';
function load(mut) {
  const ctx = { loadLS: () => null, SALE_CHANNELS: { An: 'online' }, SALE_CHANNEL_PERIODS: {}, BONUS_PROGRAMS: [], _srMoney: n => String(n), accounts: [], _acctNamesOf: () => [] }; vm.createContext(ctx);
  let s12 = j12, s27 = j27; if (mut) { s12 = mut(s12); s27 = mut(s27); }
  vm.runInContext(s27 + '\n' + fn(j05, 'esc') + fn(j01, 'splitMulti_') + j01.match(/function isNumTagSale_\(x\)\{[^\n]*\}/)[0] + '\nvar _SALE_ALIAS_MAP = {};\n' + fn(j01, '_cfgAliasesOf') + fn(j01, '_cfgByAlias') + fn(j01, '_saleChannelOf_') + ['_scpNorm_', '_scpListOf_', '_saleChannelOn_'].map(n => fn(j62, n)).join('\n') +
    ['_bonusProgramApplies_', '_ddmmyyyyToYmd_', '_daysSinceStart_', '_saleStartDate_', '_bonusProductQty_', '_bonusNamesOfOrder_', '_bonusParticipants_', '_bonusCodeTokens_', '_bonusMergeGhep_', '_bonusDedupeOrders_', '_bonusIsTourCaoCap_', '_orderRevenueShares_',
      '_bonusNormSrc_', '_bonusSourceOk_', '_bonusOrderProductQtys_', '_bonusAggSources_', '_bonusRequireKw_', '_bonusRequireProductOk_', '_computeBonusData_'].map(n => fn(s12, n)).join('\n'), ctx);
  return (p, o) => { ctx.P = [p]; ctx.O = [o]; const r = JSON.parse(vm.runInContext('BONUS_PROGRAMS = P; JSON.stringify(_computeBonusData_(O))', ctx)); return r.total; };
}
const calc = load();
ok(calc(T21(''), ord(NOTOUR, 23655000)) === 0, 'đơn 354T11 23,655tr KHÔNG có Tourmaline, requireProduct rỗng → 0đ');
ok(calc(T21(''), ord(TOUR, 23655000)) === 100000, 'đơn có NHẪN TOUR TRƠN CAO CẤP → T21 100k');
ok(calc(T21(undefined), ord(NOTOUR, 23655000)) === 0, 'requireProduct undefined (CT cũ) cũng bị gate');
ok(calc(T21('nhẫn tour, nhẫn tourmaline'), ord(NOTOUR, 23655000)) === 0 && calc(T21('vòng'), ord(NOTOUR, 23655000)) === 100000, 'ô có chữ vẫn thắng (đặt "vòng" → đơn có vòng được tính)');
const other = Object.assign({}, base, { id: 'c', name: 'Bill từ 20tr', revenue: { enabled: true, scope: 'order', min: 20000000, max: '' }, bonusAmount: 40000 });
ok(calc(other, ord(NOTOUR, 23655000)) === 40000, 'CT khác tên (không phải Tourmaline cao cấp) KHÔNG bị gate theo sản phẩm');
// GAS: cùng hành vi
const g = {}; vm.createContext(g); vm.runInContext(G.match(/var BC_TOUR_CAO_CAP_KW_ = [^\n]*/)[0] + '\n' + ['_bcIsTourCaoCapName_', '_bcNoCancel_', '_bcOrderCancelled_', '_bcFold_', '_bcRequireKw_', '_csRequireProductOk_'].map(n => fn(G, n)).join('\n'), g);
const gasOk = (rp, sp) => { const p = { name: 'Tourmaline cao cấp — đơn từ 21tr500', requireProduct: rp }; g.p = p; g.sp = sp; return vm.runInContext("(function(){ var rk=_bcRequireKw_(p), okP=_csRequireProductOk_(p, sp); if (rk && !String(p.requireProduct == null ? '' : p.requireProduct).trim()) okP=_csRequireProductOk_({requireProduct: rk}, sp); return okP; })()", g); };
ok(gasOk('', NOTOUR) === false && gasOk('', TOUR) === true && gasOk(undefined, NOTOUR) === false, 'GAS (thưởng cho CS): requireProduct rỗng cũng gate theo nhẫn tour');
ok(/if \(rk && !String\(p\.requireProduct == null/.test(G), 'GAS buildCsStats_ dùng điều kiện mới');

// ── 02/12/2026 (Duyên: "thưởng tourmaline phải đúng sản phẩm và đơn không bị hủy") ──
const NHANTOUR_THUONG = 'TRANG SỨC NHẪN TOUR HỒNG 3 LI', NHANTOUR_CC = 'TRANG SỨC NHẪN TOUR TRƠN CAO CẤP';
ok(calc(T21(''), ord(NHANTOUR_THUONG, 23655000)) === 0, 'nhẫn Tour THƯỜNG (không phải trơn cao cấp) KHÔNG nhận T21');
ok(calc(T21(''), ord(NHANTOUR_CC, 23655000)) === 100000, 'đúng sản phẩm NHẪN TOUR TRƠN CAO CẤP nhận T21');
const ordSt = (sp, val, st) => Object.assign(ord(sp, val), { trangThai: st });
for (const st of ['Đã hủy', 'Hủy', 'Đã hoàn', 'Đang hoàn', 'Trả hàng', 'Thất bại']) ok(calc(T21(''), ordSt(NHANTOUR_CC, 23655000, st)) === 0, 'đơn "' + st + '" KHÔNG nhận T21');
for (const st of ['Đã giao hàng', 'Đang giao hàng', 'Mới', '']) ok(calc(T21(''), ordSt(NHANTOUR_CC, 23655000, st)) === 100000, 'đơn "' + st + '" vẫn nhận T21');
const otherC = Object.assign({}, other); ok(calc(otherC, ordSt(NOTOUR, 23655000, 'Đã hủy')) === 40000, 'CT khác (không phải Tourmaline) KHÔNG bị loại đơn huỷ (giữ hành vi cũ, vì luật KT chỉ ghi cho Tourmaline)');
ok(calc(Object.assign({}, other, { excludeCancelled: true }), ordSt(NOTOUR, 23655000, 'Đã hủy')) === 0, 'CT bật excludeCancelled → loại đơn huỷ');
ok(calc(Object.assign({}, T21(''), { excludeCancelled: false }), ordSt(NHANTOUR_CC, 23655000, 'Đã hủy')) === 100000, 'excludeCancelled=false tường minh thắng mặc định');
// GAS cùng hành vi
g.run = (code) => vm.runInContext(code, g);
ok(gasOk('', NHANTOUR_THUONG) === false && gasOk('', NHANTOUR_CC) === true, 'GAS: nhẫn Tour thường bị loại, trơn cao cấp được');
ok(g.run("_bcNoCancel_({name:'Tourmaline cao cấp — đơn từ 31tr500'}) && _bcOrderCancelled_({trangThai:'Đã hủy'}) && !_bcOrderCancelled_({trangThai:'Đã giao hàng'}) && !_bcNoCancel_({name:'Bill từ 20tr'})"), 'GAS: _bcNoCancel_/_bcOrderCancelled_ đúng');
ok(/_bcNoCancel_\(p\) && _bcOrderCancelled_\(o\)/.test(G) && /_bcNoCancel_\(p\) && _bcOrderCancelled_\(o\)/.test(j12), 'cả js/12 và GAS buildCsStats_ có chốt loại đơn huỷ');
// ── 02/12/2026: THEO MÃ SẢN PHẨM CHUẨN (p.productCodes — màn Thưởng Sale, tab Nhóm sản phẩm) ──
const ordC = (ma, sp, qty, val) => Object.assign(ord(sp, val), { maSanPham: ma, soLuong: qty });
const moon = (codes) => Object.assign({}, base, { id: 'moon', name: 'Tỳ Hưu Thiên Lộc Moon', product: 'tỳ hưu thiên lộc+moon', bonusAmount: 10000 }, codes ? { productCodes: codes } : {});
ok(calc(moon(['m1']), ordC('M1;X2', 'NHẪN GÌ ĐÓ, VÒNG', '2,1', 5000000)) === 20000, 'CT theo SP có productCodes: đếm theo MÃ × số lượng (2 × 10k) dù tên không khớp từ khoá');
ok(calc(moon(['m1']), ordC('Z9', 'NHẪN TỲ HƯU THIÊN LỘC MOON', '1', 5000000)) === 0, 'tên khớp từ khoá nhưng KHÁC mã đã tích → 0 (mã thắng từ khoá)');
ok(calc(moon(), ordC('Z9', 'NHẪN TỲ HƯU THIÊN LỘC MOON', '1', 5000000)) === 10000, 'không tích mã → quay về khớp từ khoá tên như cũ');
const T21c = (codes) => Object.assign({}, T21(''), { productCodes: codes });
ok(calc(T21c(['tc1']), ordC('TC1', 'NHẪN GÌ ĐÓ', '1', 23655000)) === 100000, 'T21 tích mã: đơn có mã đó → 100k (không cần tên "trơn cao cấp")');
ok(calc(T21c(['tc1']), ordC('ABC', 'NHẪN TOUR TRƠN CAO CẤP', '1', 23655000)) === 0, 'T21 tích mã: đơn không có mã → 0 dù tên giống');
ok(calc(T21c(['tc1']), Object.assign(ordC('TC1', 'x', '1', 23655000), { trangThai: 'Đã hủy' })) === 0, 'T21 tích mã nhưng đơn huỷ → vẫn 0');
// GAS cùng hàm
vm.runInContext(fn(G, '_bcCodes_') + '\n' + fn(G, '_bcCodeQty_'), g);
ok(/_bcCodeQty_\(o, _pc\)/.test(G) && /_bcCodeQty_\(o, _rc\)\.matched/.test(G), 'GAS buildCsStats_ dùng productCodes (thưởng CS)');
// MUTATION: trả về cách cũ → test phải đỏ
const old = s => s.replace("if (rp) return rp;", "if (rp !== null) return rp;");
const bad = load(old);
const badC = load(x => x.replace('if (_bcNoCancel_(p) && _bcOrderCancelled_(o)) return;', ''));
ok(badC(T21(''), ordSt(NHANTOUR_CC, 23655000, 'Đã hủy')) === 100000, '✅ mutation (bỏ chốt đơn huỷ) bị bắt'); ok(bad(T21(''), ord(NOTOUR, 23655000)) === 100000, '✅ mutation (quay lại bản cũ) bị bắt: đơn không Tourmaline lại nhận 100k');
if (fails) { console.error('FAILED ' + fails); process.exit(1); } console.log('ALL TOUR CAO CAP GATE TESTS PASSED');

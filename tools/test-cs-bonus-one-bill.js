#!/usr/bin/env node
// Test GAS buildCsStats_ (thưởng hiển thị cho CS) khớp luật web: 1 bill = 1 chương trình (cao nhất) + khử bản sao đơn (Duyên 02/12/2026, ca 417T11).
// Chạy ĐÚNG đoạn "5) Thuong" của hàm thật trong gas_v13.js. Chạy: node tools/test-cs-bonus-one-bill.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const G = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('ok   ' + m); };
const a = G.indexOf('  mine = _csDedupeMine_(mine);'), b = G.indexOf('  // Chuong trinh thuong dang ap dung cho CS');
if (a < 0 || b < 0) throw new Error('khong thay doan thuong trong buildCsStats_');
function build(mut) {
  let seg = G.slice(a, b); if (mut) seg = mut(seg);
  const ctx = { console, Logger: { log() {} } }; vm.createContext(ctx);
  vm.runInContext(G, ctx);   // nạp toàn bộ GAS (chỉ khai báo hàm; API Apps Script chỉ chạm khi gọi)
  vm.runInContext('function __seg(mine, programs, channel, prodMap, orderOvr, user){ var __r = {};\n' + seg + '\n return { items: bonusItems, total: bonusTotal }; }', ctx);
  return ctx;
}
const ctx = build();
const base = { dateFrom: '', dateTo: '', audience: { online: false, offline: false }, product: '', excludeProduct: '', requireProduct: '', tier: { enabled: false, rows: [] }, firstOrder: { enabled: false }, probationDay: { enabled: false }, sources: [], excludeSources: [], prodRules: { enabled: false, items: [] } };
const COMBO = Object.assign({}, base, { name: 'Combo 20tr', revenue: { enabled: true, scope: 'order', min: 20000000, max: '' }, bonusAmount: 40000 });
const TYHUU = Object.assign({}, base, { name: 'Tỳ Hưu', product: 'tỳ hưu', revenue: { enabled: false, scope: 'order', min: '', max: '' }, bonusAmount: 8000 });
const mk = (code, val, sp, extra) => Object.assign({ date: '2026-11-10', time: '10:00', giaTri: val, share: val, nSales: 1, sanPham: sp, soLuong: '1', maSanPham: 'X', goc: true, info: { nProducts: 2, hasVong: false, vongRev: null, counter: code.split('/')[0] }, ghiChu: code, soDienThoai: '09' + code.length, saleBan: 'An', trangThai: 'ok' }, extra || {});
const run = (mine, progs) => { ctx.M = mine; ctx.P = progs; return JSON.parse(vm.runInContext('(function(){ var r = __seg(M, P, "online", {}, {}, { startDate: "" }); return JSON.stringify(r); })()', ctx)); };
let r = run([mk('417T11/2026', 23000000, 'TỲ HƯU VÀNG')], [COMBO, TYHUU]);
ok(r.items.length === 1 && r.total === 40000, '1 bill đạt combo 40k + Tỳ Hưu 8k → CHỈ 1 lượt cao nhất (40k), không cộng dồn 48k');
r = run([mk('417T11/2026', 23000000, 'TỲ HƯU VÀNG'), mk('417T11/2026', 23000000, 'TỲ HƯU VÀNG'), mk('417T11/2026', 23000000, 'TỲ HƯU VÀNG'), mk('417T11/2026', 23000000, 'TỲ HƯU VÀNG')], [COMBO, TYHUU]);
ok(r.items.length === 1 && r.total === 40000, 'đơn 417T11 có 4 bản sao → 1 lượt (không nhân 4)');
r = run([mk('417T11/2026', 5000000, 'TỲ HƯU VÀNG'), mk('417T11/2026', 23000000, 'TỲ HƯU VÀNG')], [COMBO, TYHUU]);
ok(r.total === 40000, 'bản sao khác giá → giữ bản giá lớn nhất');
r = run([mk('417T11/2026', 5000000, 'TỲ HƯU VÀNG'), mk('418T11/2026', 5000000, 'TỲ HƯU VÀNG')], [COMBO, TYHUU]);
ok(r.items.length === 2 && r.total === 16000, '2 đơn khác mã → 2 lượt (không bị gộp nhầm)');
r = run([mk('417T11/2026', 23000000, 'X'), mk('417T11/2026', 23000000, 'X', { saleBan: 'Bình' })], [COMBO]);
ok(r.items.length === 2, 'cùng mã nhưng khác bộ sale → không gộp (giống web)');
r = run([mk('417T11/2026', 5000000, 'TỲ HƯU VÀNG', { nSales: 2 })], [TYHUU]);
ok(r.total === 4000, 'đơn chia 2 sale: mỗi người nhận 1/2 mức (8k/2)');
r = run([mk('417T11/2026', 5000000, 'TỲ HƯU VÀNG')], [TYHUU, Object.assign({}, TYHUU, { name: 'Tỳ Hưu 2', bonusAmount: 10000 })]);
ok(r.items.length === 1 && r.total === 10000, '2 CT sản phẩm cùng đạt → chỉ lấy mức cao nhất (10k)');
// mutation 1: cộng dồn lại → phải bắt được
const m1 = build(s => s.replace('cands.forEach(function(c) { if (!pick || c.ex.amount > pick.ex.amount) pick = c; });', 'cands.forEach(function(c) { pick = pick ? pick : c; if (c !== pick) { bonusTotal += c.ex.amount; bonusItems.push({ amount: c.ex.amount }); } });'));
m1.M = [mk('417T11/2026', 23000000, 'TỲ HƯU VÀNG')]; m1.P = [COMBO, TYHUU]; const r1 = JSON.parse(vm.runInContext('JSON.stringify(__seg(M, P, "online", {}, {}, { startDate: "" }))', m1));
ok(r1.items.length > 1 || r1.total !== 40000, '✅ mutation (cộng dồn lại) bị bắt');
// mutation 2: bỏ khử bản sao
const m2 = build(s => s.replace('mine = _csDedupeMine_(mine);', ''));
m2.M = [mk('417T11/2026', 23000000, 'X'), mk('417T11/2026', 23000000, 'X')]; m2.P = [COMBO];
const r2 = JSON.parse(vm.runInContext('JSON.stringify(__seg(M, P, "online", {}, {}, { startDate: "" }))', m2));
ok(r2.items.length === 2, '✅ mutation (bỏ khử bản sao) bị bắt');
if (fails) { console.error('FAILED ' + fails); process.exit(1); } console.log('ALL CS BONUS ONE-BILL TESTS PASSED');

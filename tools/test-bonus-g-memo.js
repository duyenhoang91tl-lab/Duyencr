#!/usr/bin/env node
// Test Báo cáo G (js/12 + js/11): _srGBuildGroups_ NHỚ kết quả (mỗi lần vẽ lại không tính lại) nhưng PHẢI tính lại khi đầu vào đổi
// (mảng đơn mới, chương trình thưởng, loại kênh, mốc ngày, bí danh); và dòng ⏱ đo thời gian hiện ở cuối báo cáo.
// Bối cảnh: Duyên 30/11/2026 "báo cáo G lag đến mức không bấm được F12" — mỗi lần vẽ lại G tính lại thưởng cho cả chục nghìn đơn.
// Chạy: node tools/test-bonus-g-memo.js -> "ALL BONUS G MEMO TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const noop = () => {}, store = {};
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, RegExp, parseInt, parseFloat, isNaN, isFinite, setTimeout, clearTimeout, setInterval: noop, Map, Set, encodeURIComponent,
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => delete store[k] }, document: { getElementById: () => null, querySelector: () => null, addEventListener: noop }, navigator: { userAgent: 'x' },
  addEventListener: noop, fetch: () => new Promise(noop), alert: noop, confirm: () => true, gsUrl: '', _srMoney: n => 'M' + n, fmt: n => String(n), accounts: [], _acctNamesOf: () => [] };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ['js/27-fn-bonuscore.js', 'js/62-sale-channel-periods.js', 'js/01-fn-splitmulti.js', 'js/05-fn-saveeditphone.js', 'js/12-fn-rendersalesreporttabe.js']) vm.runInContext(R(f), ctx, { filename: f });
const base = { dateFrom: '', dateTo: '', audience: { online: false, offline: false }, product: '', requireProduct: '', tier: { enabled: false, rows: [] }, revenue: { enabled: false, scope: 'order', min: '', max: '' }, firstOrder: { enabled: false, amount: '' }, probationDay: { enabled: false }, bonusAmount: '' };
const prog = amt => [Object.assign({}, base, { id: 'p', name: 'DS', sources: ['facebook'], revenue: { enabled: true, scope: 'order', min: 1000000, max: '' }, bonusAmount: amt })];
const mk = n => { const o = []; for (let i = 0; i < n; i++) o.push({ id: i, saleBan: i % 2 ? 'An' : 'Binh', nguonDon: 'Facebook', giaTriDon: 2000000, ngayTao: '05/11/2026 10:00', baseNgayTao: '2026-11-05', donGoc: true, ghiChu: (1000 + i) + 'T11', maSanPham: 'SP1', soLuong: '1' }); return o; };
ctx.SALE_CHANNELS = { An: 'online', Binh: 'offline' }; ctx.BONUS_PROGRAMS = prog(50000);
const O = mk(200);
const total = () => ctx._srGBuildGroups_(O).total;
const g1 = ctx._srGBuildGroups_(O); ok(g1.total === 200 * 50000, 'tính đúng: ' + g1.total);
const g2 = ctx._srGBuildGroups_(O); ok(g2 === g1 && vm.runInContext('_srGMemo_.hit', ctx) === true, 'cùng đầu vào → trả đúng kết quả đã nhớ (không tính lại)');
ctx.BONUS_PROGRAMS = prog(70000); const g3 = ctx._srGBuildGroups_(O); ok(g3 !== g1 && g3.total === 200 * 70000, 'đổi chương trình thưởng → tính lại: ' + g3.total);
ctx.SALE_CHANNELS = { An: 'online' }; const g4 = ctx._srGBuildGroups_(O); ok(g4 !== g3 && g4.total === 100 * 70000 && g4.skipped.indexOf('Binh') >= 0, 'đổi loại kênh (Binh không còn thuộc đội) → tính lại: ' + g4.total);
ctx.SALE_CHANNELS = { An: 'online', Binh: 'offline' }; const g5 = ctx._srGBuildGroups_(O); ok(g5.total === 200 * 70000, 'trả lại kênh cũ → tính lại đúng');
const O2 = mk(200); const g6 = ctx._srGBuildGroups_(O2); ok(g6 !== g5, 'mảng đơn MỚI (tải lại báo cáo) → tính lại');
const O3 = O2.slice(); O3.pop(); ok(ctx._srGBuildGroups_(O3).total === 199 * 70000, 'bớt 1 đơn (mảng mới) → tính lại: ' + ctx._srGBuildGroups_(O3).total);
O2.push(Object.assign({}, O2[0], { id: 9999, ghiChu: '9999T11' })); ok(ctx._srGBuildGroups_(O2).total === 201 * 70000, 'cùng mảng nhưng thêm đơn (độ dài đổi) → tính lại');
vm.runInContext("SALE_CHANNEL_PERIODS = { An: [{ from: '2026-11-10', channel: 'probation' }] };", ctx); const g7 = ctx._srGBuildGroups_(O2); ok(g7 !== undefined && vm.runInContext('_srGMemo_.hit', ctx) === false, 'đổi mốc ngày kênh → tính lại');
vm.runInContext('_SALE_ALIAS_MAP["x"] = "An";', ctx); ctx._srGBuildGroups_(O2); ok(vm.runInContext('_srGMemo_.hit', ctx) === false, 'đổi bí danh → tính lại');
ok(ctx._srGBuildGroups_(null).total === 0 && ctx._srGBuildGroups_([]).total === 0, 'đầu vào rỗng/null không lỗi');
// bản nhớ khớp bản tính thẳng (không nhớ) trên nhiều bộ ngẫu nhiên
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
for (let k = 0; k < 40; k++) { const o = mk(5 + Math.floor(rnd() * 80)); o.forEach(x => { if (rnd() < .3) x.saleBan = 'An, Binh'; if (rnd() < .3) x.giaTriDon = 500000; }); ctx.BONUS_PROGRAMS = prog(10000 * (1 + k % 5));
  const a = JSON.stringify(ctx._srGBuildGroupsRaw_(o)), b = JSON.stringify(ctx._srGBuildGroups_(o)), c = JSON.stringify(ctx._srGBuildGroups_(o)); ok(a === b && b === c, 'nhớ = tính thẳng, ca ' + k); }
// dòng ⏱ + vẽ dùng kết quả đã nhớ
Object.assign(ctx, { _srState: { gTiming: { fetchMs: 12300, prepMs: 400 } }, _srNoDataHtml_: () => 'nodata', _srIsAdmin: () => true, _srBasisNoteHtml_: () => '', _saleStartDate_: () => '', _srTotalRowHtml_: () => '', _saleChannelOf_: n => ctx.SALE_CHANNELS[n] || '' });
ctx.BONUS_PROGRAMS = prog(50000); vm.runInContext('SALE_CHANNEL_PERIODS = {};', ctx);
const h1 = ctx._srRenderG_({ orders: O }), h2 = ctx._srRenderG_({ orders: O });
ok(/id="sr-g-timing"/.test(h1) && /tải dữ liệu 12\.3s · xử lý 0\.4s/.test(h1) && /200 đơn/.test(h1), 'dòng ⏱ hiện thời gian tải/xử lý/số đơn');
ok(!/dùng lại/.test(h1) === true || /dùng lại/.test(h2), 'lần vẽ thứ 2 dùng lại kết quả: ' + (h2.match(/⏱[^<]*/) || [''])[0]);
ok(/dùng lại kết quả đã tính/.test(h2), 'lần vẽ lại ghi rõ dùng kết quả đã tính');
console.log('ALL BONUS G MEMO TESTS PASSED');

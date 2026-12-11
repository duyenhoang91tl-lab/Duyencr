#!/usr/bin/env node
// Test: don POS chua co don gia cot S (don moi) -> Hoi AI / Tao don van thay SP, gia = GIA SAU GIAM cot L (chi 1 SP, SL 1). Chay: node tools/test-pos-fallback-l.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent,
  Logger: { log() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, putAll() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) }, Utilities: { getUuid: () => 'x' } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
ok(ctx.POS_FALLBACK_L_ === false, 'MAC DINH TAT: gia cot L (sau giam) khong duoc dung');
const offList = ctx._posLastPricesFromRows_([(() => { const r = new Array(20).fill(''); r[1] = '10/12/2026'; r[8] = 'LẮC VIÊN MÃN'; r[10] = '1'; r[11] = 5950000; return r; })()], { fallbackL: true });
ok(offList.length === 0, 'tat co -> khong lay gia cot L, khong hien gia sai');
ctx.POS_FALLBACK_L_ = true;   // cac ca duoi kiem tra co che du phong khi BAT lai
const row = o => { const r = new Array(20).fill(''); r[1] = o.d; r[8] = o.names; r[9] = o.codes || ''; r[10] = o.qty; r[11] = o.l == null ? '' : o.l; r[14] = o.st || ''; r[18] = o.gia == null ? '' : o.gia; return r; };
const V = 'TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10';
let vals = [row({ d: '10/12/2026', names: V, codes: 'LMVM -10K', qty: '1', l: 5550000, st: 'Đã nhận' })];
ctx.getDTSS_ = () => ({ getSheetByName: n => (n === 'dữ liệu đơn' ? { getLastRow: () => vals.length + 1, getMaxColumns: () => 30, getRange: (rr, c, nr) => ({ getValues: () => vals.slice(rr - 2, rr - 2 + nr) }) } : null) });
let r = ctx.posProductsFlat_();
ok(r.ok && r.items.length === 1 && r.items[0].p === 5550000 && r.items[0].f === 1, 'T trong, 1 SP SL 1 -> lay cot L, danh dau f');
ok(ctx._posAskFallback_('giá viên mãn').indexOf('5.550.000đ (giá SAU GIẢM của đơn POS 10/12/2026)') >= 0, 'Hoi AI ra gia + ghi ro la gia sau giam');
ok(ctx.posPrice_(JSON.stringify([{ t: V }])).results[0].found === false, 'posPrice (combo) KHONG dung gia sau giam');
// nhieu SP / SL>1 / L trong -> khong doan
vals = [row({ d: '10/12/2026', names: V + ', NHẪN', qty: '1,1', l: 9e6 }), row({ d: '10/12/2026', names: V, qty: '2', l: 9e6 }), row({ d: '10/12/2026', names: V, qty: '1', l: '' })];
ok(ctx.posProductsFlat_().items.length === 0, 'nhieu SP / SL>1 / L trong -> bo, khong doan');
// co don gia niem yet cot S thi uu tien, du don sau giam moi hon
vals = [row({ d: '05/12/2026', names: V, codes: 'LMVM -10K', qty: '1', gia: '6.000.000', l: 5e6 }), row({ d: '10/12/2026', names: V, codes: 'LMVM -10K', qty: '1', l: 5550000 })];
r = ctx.posProductsFlat_();
ok(r.items.length === 1 && r.items[0].p === 6000000 && !r.items[0].f, 'co gia niem yet cot S -> uu tien, khong de gia sau giam len');
vals = [row({ d: '10/12/2026', names: V, codes: 'LMVM -10K', qty: '1', gia: '6.000.000', l: 5e6 }), row({ d: '11/12/2026', names: V, codes: 'LMVM -10K', qty: '1', l: 5550000 })];
ok(ctx.posProductsFlat_().items[0].p === 6000000, 'T cu van thang don sau giam moi');
vals = [row({ d: '10/12/2026', names: V, qty: '1', l: 5550000 })];
const dg = ctx.posDiag_('viên mãn'); ok(/^OK/.test(dg.matches[0].result) && /SAU GIAM/.test(dg.matches[0].result), 'posDiag bao dung gia sau giam');

// ĐƠN THẬT Duyên dán (09/12/2026): 3 SP, SL "1 ,1 ,2001", đơn giá ở cột S "5550000 ;0 ;0" → lắc viên mãn = 5.550.000 (không phải 5.950k)
{
  const line = "1\t09/12/2026\t\tc liên\t364671991\t\t\tQuầy Hào Nam\tTRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10 ,COMBO TAM LỘC ,HƯƠNG TRẦM\tLMVM -10K ;CB-TL ;HUONG-TRAM\t1 ,1 ,2001\t5550000\t0\t\tĐã nhận\tLẮC TAY; NGUỒN ;QUÀ TẶNG ;TRANG TRÍ\tTT CK\tM50468\t5550000 ;0 ;0";
  const rr = line.split('\t'); while (rr.length < 20) rr.push('');
  ctx.POS_FALLBACK_L_ = false;
  const real = ctx._posLastPricesFromRows_([rr], { fallbackL: true });
  ok(real.length === 1 && /VIÊN MÃN/.test(real[0].n) && real[0].p === 5550000 && real[0].c === 'LMVM -10K', 'đơn thật: giá lắc viên mãn = 5.550.000 lấy từ cột S (SP giá 0 bị bỏ)');
}
console.log('ALL POS-FALLBACK-L TESTS PASSED');

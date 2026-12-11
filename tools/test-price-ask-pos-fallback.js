#!/usr/bin/env node
// Test: Hoi AI gia (priceAsk) — SP KHONG co trong DANH_MUC (SP nguon, vd "TRANG SUC LAC MANH VIEN MAN MAU SO 10") tra gia tu don POS gan nhat (cot I ten, cot T don gia).
// Chay: node tools/test-price-ask-pos-fallback.js -> "ALL PRICE-ASK-POS TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent,
  Logger: { log() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, putAll() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
  Utilities: { getUuid: () => 'x' } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
const row = (o) => { const r = new Array(20).fill(''); r[1] = o.d; r[8] = o.names; r[9] = o.codes || ''; r[10] = o.qty; r[14] = o.st || ''; r[19] = o.gia; return r; };
const vals = [
  row({ d: '10/12/2026', names: 'TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10', codes: 'LMVM10', qty: '1', gia: '5.550.000' }),
  row({ d: '11/12/2026', names: 'TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 100', codes: 'LMVM100', qty: '1', gia: '9.990.000' }),
  row({ d: '09/12/2026', names: 'TRANG SỨC NHẪN 4 LÁ MẪU SỐ 10', codes: 'N4L10', qty: '1', gia: '5.550.000' }),
  row({ d: '12/12/2026', names: 'TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10', codes: 'LMVM10', qty: '1', st: 'Hủy đơn', gia: '1.000.000' }),
  row({ d: '01/12/2026', names: 'TRANG SỨC LẮC CŨ MẪU SỐ 7', codes: 'LC7', qty: '1', gia: '1.234.000' }),
];
ctx.getDTSS_ = () => ({ getSheetByName: n => (n === 'dữ liệu đơn' ? { getLastRow: () => vals.length + 1, getMaxColumns: () => 30, getRange: (rr, c, nr, nc) => ({ getValues: () => vals.slice(rr - 2, rr - 2 + nr).map(x => x.slice(0, nc)) }) } : null) });
// DANH_MUC khong co SP nguon
ctx._priceCatalogRowsCached_ = () => [{ 'Tên sản phẩm': 'VÒNG TAY BẠC', 'Giá thường': 450 }];
ctx._priceVariantsForPrompt_ = () => '';
ctx.searchPriceCatalog_ = () => [];
ctx._priceCombosNone_ = 0; ctx._priceAskCombos_ = () => [];

let r = ctx.priceAsk_('giá trang sức lắc mảnh viên mãn mẫu số 10 bao nhiêu');
ok(r.ok && r.found && r.source === 'pos' && r.unit === 'dong', 'SP nguon khong co DANH_MUC -> tra gia POS');
ok(/5\.550\.000đ/.test(r.text) && /10\/12\/2026/.test(r.text), 'dung gia 5.550.000đ + ngay don');
ok(!/9\.990\.000/.test(r.text), '"mau so 10" khong khop nham "mau so 100"');
ok(!/1\.000\.000đ/.test(r.text), 'don huy bi bo');
ok(!/NHẪN 4 LÁ/.test(r.text), 'khong lan SP khac');
r = ctx.priceAsk_('nhẫn 4 lá mẫu số 10 giá sao em');
ok(r.found && /5\.550\.000đ/.test(r.text) && /NHẪN 4 LÁ/.test(r.text), 'vi du NHAN 4 LA mau so 10: 5.550k');
r = ctx.priceAsk_('trang sức lắc');
const ix = x => r.text.indexOf(x);
ok(r.found && ix('SỐ 100') > 0 && ix('SỐ 100') < ix('SỐ 10 ') + 0 + 1000 && ix('MẪU SỐ 100') < ix('MẢNH VIÊN MÃN MẪU SỐ 10:') && ix('MẢNH VIÊN MÃN MẪU SỐ 10:') < ix('LẮC CŨ'), 'sap xep don MOI nhat len truoc (11/12 > 10/12 > 01/12)');
r = ctx.priceAsk_('giá lắc');
ok(!r.found, 'chi 1 tu khoa (lac) -> khong khop bua');
r = ctx.priceAsk_('giá sản phẩm');
ok(!r.found, 'cau hoi qua chung (<2 tu khoa) khong khop bua');
r = ctx.priceAsk_('lắc zzz không có');
ok(!r.found, 'khong co trong POS -> khong bia');
// DANH_MUC co khop thi van uu tien DANH_MUC
ctx._priceVariantsForPrompt_ = () => 'Vòng tay bạc: 450';
r = ctx.priceAsk_('giá vòng tay bạc');
ok(r.found && r.source === undefined && r.unit.indexOf('nghin') === 0, 'DANH_MUC co khop -> giu nguyen hanh vi cu');
// POS loi -> khong lam hong hoi gia
ctx._priceVariantsForPrompt_ = () => '';
ctx.getDTSS_ = () => { throw new Error('boom'); };
r = ctx.priceAsk_('trang sức lắc mảnh viên mãn mẫu số 10');
ok(r.ok && !r.found, 'POS doc loi -> tra found:false (khong vo)');
console.log('ALL PRICE-ASK-POS TESTS PASSED');

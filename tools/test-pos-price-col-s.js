#!/usr/bin/env node
// Test: don gia POS (tim gia o Hoi AI / Tao don) doc o COT S (index 18) — Duyen xac nhan 11/12/2026; don that 09/12 -> lac vien man = 5.550.000.
// Gia KHONG duoc doan: dong cot S trong / lech so SP thi bo (khong lay cot L sau giam). Chay: node tools/test-pos-price-col-s.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent,
  Logger: { log() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, putAll() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) }, Utilities: { getUuid: () => 'x' } };
vm.createContext(ctx);
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
const line = "1\t09/12/2026\t\tc liên\t364671991\t\t\tQuầy Hào Nam\tTRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10 ,COMBO TAM LỘC ,HƯƠNG TRẦM\tLMVM -10K ;CB-TL ;HUONG-TRAM\t1 ,1 ,2001\t5550000\t0\t\tĐã nhận\tLẮC TAY; NGUỒN ;QUÀ TẶNG ;TRANG TRÍ\tTT CK\tM50468\t5550000 ;0 ;0";
const real = line.split('\t'); while (real.length < 20) real.push('');
const out = ctx._posLastPricesFromRows_([real]);
ok(out.length === 1 && /VIÊN MÃN/.test(out[0].n) && out[0].p === 5550000 && out[0].c === 'LMVM -10K', 'don that 09/12: lac vien man = 5.550.000 (cot S), SP gia 0 bi bo');
ok(ctx.POS_COL_DONGIA_ === 18 && ctx.DON_COL_DONGIA === 18, 'cot don gia = S (index 18)');
const row = o => { const r = new Array(20).fill(''); r[1] = '10/12/2026'; r[8] = o.names; r[9] = o.codes || ''; r[10] = o.qty; r[11] = 5950000; r[14] = o.st || ''; r[18] = o.s == null ? '' : o.s; return r; };
ok(ctx._posLastPricesFromRows_([row({ names: 'LẮC VIÊN MÃN', qty: '1', s: '' })]).length === 0, 'cot S trong -> KHONG doan tu cot L (5.950.000)');
ok(ctx._posLastPricesFromRows_([row({ names: 'LẮC VIÊN MÃN, NHẪN', qty: '1,1', s: '5550000' })]).length === 0, 'lech so SP / so gia -> bo, khong doan');
ok(!/POS_FALLBACK_L_|fallbackL/.test(src), 'khong con duong gia cot L (code thua da go)');
console.log('ALL POS-PRICE-COL-S TESTS PASSED');

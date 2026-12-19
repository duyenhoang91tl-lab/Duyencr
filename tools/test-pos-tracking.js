#!/usr/bin/env node
// Test (2026-12-19): MA VAN DON (EMS...) tu POS → sheet pos cot U/V → ho so khach (donOrdersByPhone) + man Don POS.
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const SRC = fs.readFileSync(process.env.GAS_SRC || path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const WEB = fs.readFileSync(process.env.WEB_SRC || path.join(__dirname, '..', 'js', '99-d-crm-orders.js'), 'utf8');
function sheetOf(rows, maxCols) { const widths = []; return { widths, getLastRow: () => rows.length + 1, getMaxColumns: () => maxCols || 20, getRange: (r, c, nr, nc) => ({ getValues: () => { widths.push(nc); return rows.slice(r - 2, r - 2 + nr).map(x => { const o = []; for (let j = 0; j < nc; j++) o.push(x[c - 1 + j] == null ? '' : x[c - 1 + j]); return o; }); } }) }; }
function prow(o) { const r = new Array(20).fill(''); r[1] = o.ngay; r[2] = o.the || 'anhNP1999'; r[3] = o.ten || 'Khach'; r[4] = o.sdt || '0912345678'; r[7] = o.nguon || 'Facebook'; r[8] = o.sp || 'Nhan A'; r[9] = o.ma || 'N01'; r[10] = '1'; r[11] = o.tien || 2250000; r[12] = 0; r[14] = o.tt || 'Đã nhận'; r[16] = o.ghiChu || ''; r[17] = o.boDem || ''; r[18] = o.niemYet || 2540000; r[19] = o.id || ''; return r; }
function makeCtx(cfg) {
  cfg = cfg || {}; const props = Object.assign({}, cfg.props || {});
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, RegExp, Logger: { log() {} },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (props[k] == null ? null : props[k]), setProperty() {}, getProperties: () => ({}) }) },
    CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
    Utilities: { getUuid: () => 'x', formatDate: () => '261117120000' }, SpreadsheetApp: { openById: () => ({}) } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: 'gas_v13.js' });
  ctx.getDTSS_ = () => ({ getSheetByName: n => (cfg.sheets || {})[n] || null });
  ctx._sessUser_ = () => ({ role: 'admin', username: 'admin', name: 'Admin' });
  return ctx;
}
function prow2(o) { const r = new Array(22).fill(''); r[1] = o.ngay; r[2] = 'anhNP1999'; r[3] = 'Khach'; r[4] = o.sdt || '0912345678'; r[7] = 'Facebook'; r[8] = 'Nhan bac'; r[9] = 'NB1'; r[10] = '1'; r[11] = 500000; r[14] = o.tt || 'Đang giao hàng'; r[19] = o.id; r[20] = o.van || ''; r[21] = o.dv || ''; return r; }
// 1. doc sheet pos 22 cot: maVanDon/donViVC gan khi co; dong khong co thi khong gan
{ const sh = sheetOf([prow2({ ngay: '05/12/2026 10:00', id: 'M1', van: 'EE123VN', dv: 'EMS' }), prow2({ ngay: '06/12/2026 10:00', id: 'M2' })], 22);
  const c = makeCtx({ sheets: { pos: sh } }), items = c._donReadSheetItems_('pos', c.POS_ROW_OFFSET_);
  ok(items.length === 2 && items[0].maVanDon === 'EE123VN' && items[0].donViVC === 'EMS', 'doc sheet pos: maVanDon = cot U, donViVC = cot V');
  ok(items[1].maVanDon === undefined && items[1].donViVC === undefined, 'dong chua co van don → khong gan');
  ok(sh.widths[0] === 22, 'sheet pos 22 cot duoc doc du A:V: ' + sh.widths[0]);
  // 2. ho so khach: donOrdersByPhone tra tracking/carrier
  c.readDonChiTiet_ = () => items;
  const o = c.getDonOrdersByPhone_('0912345678'); const t = o.filter(x => x.tracking)[0];
  ok(o.length === 2 && t && t.tracking === 'EE123VN' && t.carrier === 'EMS' && o.filter(x => !x.tracking)[0].carrier === '', 'getDonOrdersByPhone_: don co van don tra tracking+carrier, don khac rong');
  // 3. man Don POS
  const v = c._posOrderToView_(items[0]); ok(v.tracking === 'EE123VN' && v.carrier === 'EMS', '_posOrderToView_ co tracking/carrier');
}
// 4. sheet pos CU (20 cot): van doc binh thuong, khong loi
{ const sh = sheetOf([prow2({ ngay: '05/12/2026 10:00', id: 'M1' }).slice(0, 20)], 20); const c = makeCtx({ sheets: { pos: sh } }); const items = c._donReadSheetItems_('pos', c.POS_ROW_OFFSET_);
  ok(items.length === 1 && items[0].posId === 'M1' && items[0].maVanDon === undefined, 'sheet pos chua co cot U/V (20 cot) → doc binh thuong, khong loi'); }
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL POS-TRACKING TESTS PASSED'); process.exit(fails ? 1 : 0);

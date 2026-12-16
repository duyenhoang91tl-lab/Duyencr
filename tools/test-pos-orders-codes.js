#!/usr/bin/env node
// Test (2026-12-14): man "Don POS" tra duoc MA DON POS (cot T sheet 'pos', vd M49578) + MA BO DEM (cot R), ke ca khi chua bat POS_SOURCE.
// Chay: node tools/test-pos-orders-codes.js -> "ALL POS-ORDERS-CODES TESTS PASSED".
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
const OLD = [{ posRow: 10, ngayTaoDon: '27/11/2026', khachHang: 'Cu', soDienThoai: '0911111111', theSale: 'anhNP1999', sanPham: 'X', maSanPham: 'X1', soLuong: '1', giaTriSauGiam: 100000, ghiChu: 'Don M44756', trangThai: 'Đã nhận' }];
// ── 1. Doc sheet 'pos': lay cot T = ma don POS, cot R = ma bo dem; sheet cu KHONG doc cot T ──
{ const sh = sheetOf([prow({ ngay: '05/12/2026 10:00', id: 'M49578', boDem: '1202T12/2026', tien: 2250000 }), prow({ ngay: '06/12/2026 11:00', id: '', ten: 'KhongMa' })]);
  const c = makeCtx({ sheets: { pos: sh } });
  const items = c._donReadSheetItems_('pos', c.POS_ROW_OFFSET_);
  ok(items.length === 2 && items[0].posId === 'M49578' && items[0].maBoDem === '1202T12/2026' && items[0].posRow === 1000002, 'doc sheet pos: posId=M49578 (cot T), maBoDem (cot R), posRow co offset: ' + JSON.stringify([items[0].posId, items[0].maBoDem, items[0].posRow]));
  ok(items[1].posId === undefined, 'dong chua co ma don POS → khong gan posId');
  ok(sh.widths[0] === 20, "sheet 'pos' doc du 20 cot (A:T): " + sh.widths[0]);
  const old = sheetOf([prow({ ngay: '05/12/2026', id: 'LEGACY-T' })]); const c2 = makeCtx({ sheets: { 'dữ liệu đơn': old } });
  const oi = c2._donReadSheetItems_('dữ liệu đơn', 0); ok(oi[0].posId === undefined && old.widths[0] === 19, 'sheet "du lieu don" cu KHONG doc cot T (T cu la du lieu khac): doc ' + old.widths[0] + ' cot'); }
// ── 2. View ──
{ const c = makeCtx();
  let v = c._posOrderToView_({ posRow: 1000002, posId: 'M49578', maBoDem: ' 1202T12/2026 ', ngayTaoDon: '05/12/2026', sanPham: 'A', maSanPham: 'a', soLuong: '1', ghiChu: 'Don M11111 ghep' });
  ok(v.orderCode === 'M49578' && v.posId === 'M49578' && v.maBoDem === '1202T12/2026', 'view: ma don POS that (cot T) UU TIEN hon ma trong ghi chu; maBoDem duoc cat khoang trang');
  v = c._posOrderToView_({ posRow: 5, ngayTaoDon: '05/11/2026', sanPham: 'A', ghiChu: 'Don M44756 ghep' }); ok(v.orderCode === 'M44756' && v.posId === '' && v.maBoDem === '', 'don cu khong co cot T → van lay ma tu ghi chu'); }
// ── 3. Nguon cua man Don POS ──
const POSROWS = [prow({ ngay: '05/12/2026 10:00', id: 'M49578', boDem: '1202T12/2026', ten: 'Lan' }), prow({ ngay: '20/11/2026 09:00', id: 'M40000', ten: 'TruocNgayBatDau' })];
const get = (c, p) => JSON.parse(c.posOrderDoGet_('posOrders', Object.assign({ token: 't' }, p || {})).getContent());
{ const c = makeCtx({ sheets: { pos: sheetOf(POSROWS) } }); c.readDonChiTiet_ = () => OLD.slice();
  const d = get(c); const ids = d.orders.map(o => o.orderCode);
  ok(d.ok && ids.indexOf('M49578') >= 0, 'POS_SOURCE TAT: don M49578 (chi co o sheet pos) VAN hien o man Don POS: ' + ids.join(','));
  ok(ids.indexOf('M40000') < 0 && ids.indexOf('M44756') >= 0, 'gop dung luat POS_FROM: don sheet pos truoc 01/12 bi bo, don cu truoc 01/12 giu: ' + ids.join(','));
  const m = d.orders.filter(o => o.orderCode === 'M49578')[0]; ok(m && m.maBoDem === '1202T12/2026' && m.custName === 'Lan' && m.total === 2250000, 'don M49578 co ma bo dem, ten khach, tien 2.250.000'); }
{ const c = makeCtx({ sheets: { pos: sheetOf([]) } }); c.readDonChiTiet_ = () => OLD.slice(); const d = get(c); ok(d.total === 1 && d.orders[0].orderCode === 'M44756', 'sheet pos RONG → chi don cu (khong mat don nao)'); }
{ const c = makeCtx({ sheets: {} }); c.readDonChiTiet_ = () => OLD.slice(); ok(get(c).total === 1, 'chua co sheet pos → chi don cu, khong loi'); }
{ const c = makeCtx({ props: { POS_SOURCE: '1' }, sheets: { pos: sheetOf(POSROWS) } }); c.readDonChiTiet_ = () => OLD.concat([{ posRow: 1000003, ngayTaoDon: '05/12/2026', khachHang: 'DaGop', posId: 'MDAGOP', theSale: 'anhNP1999' }]);
  const d = get(c), ids = d.orders.map(o => o.orderCode).sort().join(','); ok(d.total === 2 && ids === 'M44756,MDAGOP', 'POS_SOURCE BAT: dung DUNG nguon da gop (readDonChiTiet_), KHONG doc/gop lai sheet pos lan nua: ' + ids); }
{ const c = makeCtx({ sheets: { pos: { getLastRow: () => 5, getMaxColumns: () => 20, getRange: () => { throw new Error('hong'); } } } }); c.readDonChiTiet_ = () => OLD.slice(); ok(get(c).total === 1, 'doc sheet pos loi → van tra don cu (khong hong man hinh)'); }
// ── 4. O tim tren web ──
{ const fn = WEB.slice(WEB.indexOf('function _croFold'), WEB.indexOf('function _croTotals')); const w = {}; vm.runInNewContext(fn + ';this.f=_croFiltered;', w);
  const list = [{ orderId: 'POS-R1000002', orderCode: 'M49578', posId: 'M49578', maBoDem: '1202T12/2026', custName: 'Lan', phone: '0912345678', items: [] }, { orderId: 'POS-R9', orderCode: 'M44756', maBoDem: 'BH196T10/2026', custName: 'Mai', items: [] }];
  const names = q => w.f(list, q).map(o => o.orderCode).join(',');
  ok(names('M49578') === 'M49578' && names('m49578') === 'M49578' && names('49578') === 'M49578', 'tim ma don POS: M49578 / m49578 / 49578 → ra don');
  ok(names('1202T12') === 'M49578' && names('bh196t10/2026') === 'M44756', 'tim ma bo dem (khong phan biet hoa thuong)');
  ok(names('') === 'M49578,M44756' && names('M99999') === '', 'o tim rong → tat ca; ma khong co → khong ra gi');
  ok(/Tìm mã đơn POS \(M…\), mã bộ đếm/.test(WEB) && /_croKv\('Mã bộ đếm', o\.maBoDem\)/.test(WEB), 'o tim goi y + chi tiet don hien Ma bo dem');
  ok(/1000000\) \+ ' \(sheet pos\)'/.test(WEB), 'dong trong sheet bo offset 1.000.000 khi la sheet pos'); }
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL POS-ORDERS-CODES TESTS PASSED'); process.exit(fails ? 1 : 0);

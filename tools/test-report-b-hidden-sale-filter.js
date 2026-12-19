#!/usr/bin/env node
// Test BÁO CÁO B: LỌC THEO SALE / "TOÀN CÔNG TY" KHÔNG BỊ ẨN (Duyên 2026-12-17). Lỗi gốc: Báo cáo B ẩn Sale/Page theo cài đặt admin (hiddenSales/hiddenChannels) kể cả khi
// người dùng chủ động lọc đúng tên người đó (vd hoangkieu1997 → 0 đơn). Nay: lọc theo Sale hoặc bật công tắc showHidden ⇒ hiện đủ (doanh thu đã chia); báo cáo nội bộ khác không đổi.
// Chạy: node tools/test-report-b-hidden-sale-filter.js -> "ALL REPORT B HIDDEN SALE FILTER TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const sheets = {};
function mkSheet() { return { rows: [], getLastRow() { return this.rows.length; }, getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.length), 0); }, getMaxColumns() { return 30; }, appendRow(r) { this.rows.push(r.slice()); }, setFrozenRows() {}, insertColumnsAfter() {},
  getDataRange() { return this.getRange(1, 1, Math.max(1, this.rows.length), Math.max(1, this.getLastColumn())); },
  getRange(r, c, nr, nc) { const s = this; return { getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const x = s.rows[r - 1 + i] || [], row = []; for (let j = 0; j < nc; j++) row.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); o.push(row); } return o; }, setValues() {}, setNumberFormat() { return this; }, setFontWeight() { return this; }, setBackground() { return this; }, createTextFinder() { return { matchEntireCell() { return this; }, findNext: () => null }; } }; } }; }
const ss = { getSheetByName: n => sheets[n] || (sheets[n] = mkSheet()), insertSheet: n => (sheets[n] = mkSheet()) };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, RegExp, encodeURIComponent, Logger: { log() {} },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true }) }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) }, ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
  Utilities: { getUuid: () => 'x', formatDate: () => 'x', computeDigest: function (alg, str) { var h = 7, out = []; for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0; for (var j = 0; j < 8; j++) out.push((h >> (j * 3)) & 255); return out; }, DigestAlgorithm: { MD5: 1 }, Charset: { UTF_8: 1 } },
  SpreadsheetApp: { openById: () => ss, getActiveSpreadsheet: () => ss }, UrlFetchApp: { fetch() { throw new Error('no net'); } }, Session: { getActiveUser: () => ({ getEmail: () => '' }) } };
vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'gas_v13.js' }); ctx.SpreadsheetApp = { openById: () => ss, getActiveSpreadsheet: () => ss };
const run = c => vm.runInContext(c, ctx);
const row = (d, sale, v, nguon) => ({ posRow: Math.floor(Math.random() * 1e6), ngayTaoDon: d, khachHang: 'K', soDienThoai: '09' + Math.floor(Math.random() * 1e8), nguonDon: nguon || 'Page X', theSale: sale, giaTriSauGiam: v, giaTriPos: v, cod: 0, ghiChu: '', trangThai: '', sanPham: 'Nhẫn' });
ctx.__rows = [row('05/12/2026', 'hoangkieu1997', 1000000), row('06/12/2026', 'hoangkieu1997, ninhnga99', 2000000), row('07/12/2026', 'ninhnga99', 3000000), row('08/12/2026', 'hoalan01', 500000)];
run("readDonChiTiet_=function(){return __rows.map(function(r){return Object.assign({},r)});}; _hiddenPageSaleSets_=function(){return {sales:['hoangkieu1997'],channels:[]};}; _salePersonKeyFn_=function(){return function(n){return String(n||'').toLowerCase().trim();};};");
const F = o => Object.assign({ dateFrom: '2026-12-01', dateTo: '2026-12-31', sale: [], nguon: [], marketer: [], sanPham: '', careStatus: [], khStatus: [], zaloStatus: [], nickZalo: '' }, o || {});
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const J = x => JSON.stringify(x);
const build = o => run('buildSalesReportB_(' + J(F(o)) + ')');
const names = r => (r.bySale || []).map(x => x.name + ':' + x.giaTri).sort().join(' ');
let r = build(); ok(r.totalOrders === 3 && r.totalGiaTri === 5500000, 'mặc định: 3 đơn / 5,5tr (đơn solo của người bị ẩn không tính): ' + r.totalOrders + '/' + r.totalGiaTri);
r = build({ showHidden: true }); ok(r.totalOrders === 4 && r.totalGiaTri === 6500000, 'showHidden: đủ 4 đơn / 6,5tr: ' + r.totalOrders + '/' + r.totalGiaTri);
ok(/hoangkieu1997:2000000/.test(names(r)), 'showHidden: người bị ẩn = 1tr (solo) + 1tr (nửa đơn chung đã chia): ' + names(r));
const wf = run("_reportBFilters_({ dateFrom: '2026-12-01', dateTo: '2026-12-31', sale: 'hoangkieu1997' })"); ok(wf.showHidden === true, '_reportBFilters_: lọc Sale ⇒ showHidden');
ok(run("_reportBFilters_({ dateFrom: '2026-12-01', dateTo: '2026-12-31' })").showHidden === false, 'không lọc, không bật công tắc ⇒ vẫn ẩn theo cài đặt');
ok(run("_reportBFilters_({ showHidden: '1' })").showHidden === true && run("_reportBFilters_({ showHidden: 'true' })").showHidden === true, 'công tắc showHidden=1/true');
r = run('buildSalesReportB_(' + J(Object.assign({}, wf, { dateFrom: '2026-12-01', dateTo: '2026-12-31' })) + ')');
ok(r.totalOrders === 2 && r.saleFilterInfo && r.saleFilterInfo.matchedOrders === 2 && r.saleFilterInfo.showHidden === true, 'lọc hoangkieu1997: ra 2 đơn (solo + đơn chung): ' + r.totalOrders);
ok(/hoangkieu1997:2000000/.test(names(r)) && !/ninhnga99:/.test(names(r).replace(/ninhnga99:1000000/, '')) , 'lọc theo sale: doanh thu ĐÃ CHIA đúng 2tr (phần ninhnga99 của đơn chung tách riêng): ' + names(r));
r = build({ showHidden: true, sale: ['hoangkieu97'] }); ok(r.totalOrders === 0 && r.saleFilterInfo.matchedOrders === 0, 'sai chính tả: 0 đơn');
ok(r.saleFilterInfo.similar.indexOf('hoangkieu1997') >= 0 && r.saleFilterInfo.similar.indexOf('ninhnga99') < 0 && r.saleFilterInfo.similar.indexOf('hoalan01') < 0, 'gợi ý đúng tên gần giống: ' + J(r.saleFilterInfo.similar));
r = build({ showHidden: true, sale: ['khongcoai'] }); ok(r.totalOrders === 0 && r.saleFilterInfo.similar.length === 0 && r.saleFilterInfo.scanned >= 2, 'tên không có ở đâu: không gợi ý: ' + J(r.saleFilterInfo));
ok(build().saleFilterInfo === null, 'không lọc Sale: không có saleFilterInfo');
r = build({ showHidden: true, sale: ['hoalan01'] }); ok(r.totalOrders === 1 && r.totalGiaTri === 500000, 'lọc hoalan01: 1 đơn 500k');
run("_donKenhFromNguon_ = function () { return 'Page X'; }; readPancakePageMap_ = function () { return {}; }; readPancakePageMapByName_ = function () { return {}; };");
run("_hiddenPageSaleSets_ = function () { return { sales: [], channels: ['Page X'] }; };");
ok(build().totalOrders === 0, 'kênh bị ẩn: mặc định không còn đơn nào (cài đặt admin giữ nguyên)');
ok(build({ showHidden: true, sale: ['hoalan01'] }).totalOrders === 1 && build({ showHidden: true }).totalOrders === 4, 'lọc Sale / công tắc: hiện cả đơn của kênh bị ẩn');
run("_hiddenPageSaleSets_ = function () { return { sales: ['hoangkieu1997'], channels: [] }; };");
r = build({ sale: ['hoangkieu1997'] }); ok(r.totalOrders === 1, 'gọi nội bộ (không showHidden): đơn solo của người bị ẩn vẫn bị loại: ' + r.totalOrders);
const k1 = run('_reportBKey_(' + J(Object.assign({}, wf, { showHidden: false })) + ')'), k2 = run('_reportBKey_(' + J(wf) + ')');
ok(k1 !== k2 && /^salesB7_/.test(k1), 'khoá cache phân biệt showHidden, tiền tố salesB7_: ' + k1.slice(0, 20));
console.log('ALL REPORT B HIDDEN SALE FILTER TESTS PASSED');

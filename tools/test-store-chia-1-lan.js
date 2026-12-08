#!/usr/bin/env node
// Test "1 DON POS NAM O NHIEU DONG trang tinh cua hang" (Duyen 2026-12-01: "tinh de chia doanh thu bao cao B va sale qua cua hang cung chuan").
// NGUYEN NHAN GOC: moi dong tu chia 30% => cung 1 don Sale duoc cong 60% o Bao cao B/L, trong khi file ke toan chi ghi 30%.
// Chay HAM THAT: Bao cao L (gas_v13.js) -> gop vao "Theo Sale" cua B (js/63) -> ghi tab "QUAY T11". Co mutation. Chay: node tools/test-store-chia-1-lan.js
// Cố định giờ Việt Nam (như Apps Script của dự án): stub _vnYmd_ bên dưới đọc giờ MÁY, nên ở máy UTC (GitHub Actions/sandbox) đơn ngày 18 bị khoá thành ngày 17 và test đỏ oan.
process.env.TZ = 'Asia/Ho_Chi_Minh';
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC0 = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const WEB = fs.readFileSync(path.join(__dirname, '..', 'js', '63-fn-saleincome.js'), 'utf8');
let fails = 0, quiet = false; const ok = (c, m) => { if (!c) fails++; if (!quiet) console.log((c ? 'OK   ' : 'FAIL ') + m); };
const HDR = ['STT', 'Kênh bán', 'Sale bán', 'Giá trị cọc đơn hàng', 'Tổng giá trị đơn hàng (ko ship)', 'SDT', 'Mã bộ đếm'];
function makeSheet(name) {
  const vals = [new Array(7).fill(''), HDR.slice()]; for (let i = 0; i < 20; i++) vals.push(new Array(7).fill(''));
  return { vals, getName: () => name, getLastRow: () => vals.length, getDataRange: () => ({ getValues: () => vals.map(r => r.slice()) }),
    getRange: (r, c) => ({ setValues: a => a.forEach((x, i) => x.forEach((v, j) => vals[r - 1 + i][c - 1 + j] = v)), setNumberFormat() {}, copyTo() {}, getMergedRanges: () => [] }) };
}
const row = (n, saleRaw, phone, ngay, o) => Object.assign({ row: n, stt: '', thang: '11', ngayHen: String(ngay), kenh: 'HT3', saleRaw, tenKh: 'KH' + n, phone, thongTin: '', spOrder: '', capNhat: '', tinhTrang: '', ngayDen: '', spMua: '', doanhThuSheet: '', nvCh: 'NV', maDon: '' }, o || {});
const A = '0986921109', B = '0979698511';
const pos = (posRow, phone, day, code, o) => Object.assign({ posRow, soDienThoai: phone, ngayTaoDon: day + '/11/2026', nguonDon: 'Quầy Hào Nam', khachHang: 'K', sanPham: 'SP', trangThai: 'Thành công', theSale: '', ghiChu: '', maBoDem: code, giaTriSauGiam: 1000000 }, o || {});
function scenario(rows, posRows, transform) {
  const FIXED = new Date(2026, 11, 1);
  class FDate extends Date { constructor(...a) { if (a.length === 0) super(FIXED.getTime()); else super(...a); } static now() { return FIXED.getTime(); } }
  const handler = { get: (t, p) => (p === 'then' ? undefined : new Proxy(function () {}, handler)), apply: () => new Proxy(function () {}, handler) };
  const svc = () => new Proxy(function () {}, handler), tab = makeSheet('QUẦY T11'), pad = n => String(n).padStart(2, '0');
  const ctx = { Date: FDate, SpreadsheetApp: { openById: () => ({ getSheets: () => [tab] }), CopyPasteType: { PASTE_FORMAT: 'F' } },
    CacheService: { getScriptCache: () => ({ get: () => null, put() {}, putAll() {}, remove() {}, removeAll() {}, getAll: () => ({}) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: { formatDate: (d, z, f) => f === 'yyyy-MM-dd' ? d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) : '01/12/2026 12:00' },
    PropertiesService: svc(), UrlFetchApp: svc(), Session: svc(), DriveApp: svc(), DocumentApp: svc(), ContentService: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console, __rows: rows, __pos: posRows };
  vm.createContext(ctx); vm.runInContext(transform ? transform(SRC0) : SRC0, ctx, { filename: 'gas_v13.js' });
  vm.runInContext(`_storeCaseReadSheet_ = function () { return { sheetId: 'S', sheetName: 'T', maDonCol: 'R', rows: __rows.map(function (r) { return Object.assign({}, r); }) }; };
    readDonChiTiet_ = function () { return __pos.map(function (r) { return Object.assign({}, r); }); };
    getSetting_ = function () { return ''; }; _storeCaseShare_ = function () { return 0.3; }; _quaySaleRatio_ = function () { return 0.3; };
    _vnYmd_ = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    _storeCaseBuildCtx_ = function () { var f = function (x) { return String(x).trim().toLowerCase().replace(/^alias_/, ''); }; return { resolve: function (raw) { return { raw: raw, name: String(raw).trim(), how: 'x' }; }, same: function (a, b) { return f(a) === f(b); } }; };
    _makeTeamResolver_ = function () { return function () { return ''; }; };`, ctx);
  const call = code => JSON.parse(JSON.stringify(vm.runInContext(code, ctx)));
  const o = f => JSON.stringify(Object.assign({ dateFrom: '2026-11-01', dateTo: '2026-11-30', fresh: true, acctFresh: true }, f || {}));
  return { tab, report: f => call('buildStoreCaseReport_(' + o(f) + ')'), write: () => call("ghiDonChiaQuayKeToan_({ dryRun: false, dateFrom: '2026-11-01', dateTo: '2026-11-30' })"), call };
}
const web = {}; vm.createContext(web); vm.runInContext(WEB, web);
const webBySale = rep => { web.__d = rep; return JSON.parse(vm.runInContext('JSON.stringify(_srMergeStoreIntoBySale_([], __d))', web)); };
const per = rep => { const m = {}; rep.rows.forEach(r => r.orders.forEach(o => o.credits.forEach(c => { m[c.sale] = (m[c.sale] || 0) + c.amount; }))); return Object.keys(m).sort().map(k => k + ':' + m[k]).join(' '); };

function suite(transform) {
  // 1) moi dong 1 Sale, cung 1 don (dong "A / B" va dong "B")
  let S = scenario([row(92, 'saleX', A + ' / ' + B, 18), row(93, 'saleY', B, 18)], [pos(300, B, 18, 'M50111')], transform), r = S.report();
  ok(per(r) === 'saleX:150000 saleY:150000', '2 Sale o 2 dong: tong 30% chia deu -> ' + per(r));
  ok(r.totals.daTinh === 300000 && r.totals.soDon === 1, 'totals.daTinh = 300000 -> ' + r.totals.daTinh);
  ok(r.bySale.length === 2 && r.bySale.every(x => x.credited === 150000 && x.soDon === 1), 'bang theo Sale cua L: moi nguoi 150000 / 1 don');
  let w = webBySale(r); ok(w.storeTotal === 300000, 'Bao cao B (web gop quay) cong dung 300000 -> ' + w.storeTotal);
  ok(r.rows.every(x => /nằm ở các dòng 92, 93/.test(x.orders[0].note)), 'ghi chu don noi ro cac dong');
  ok(per(S.report({ dateFrom: '2026-11-18', dateTo: '2026-11-18', sale: ['saleY'] })) === 'saleY:150000', 'loc theo Sale: phan cua Sale khong doi');
  const wr = S.write(), d = S.tab.vals.filter((x, i) => i >= 2 && x[6] !== '');
  ok(wr.written === 1 && d.length === 2 && d[0][4] === 700000 && d[1][4] === 300000 && d[1][2].split(', ').sort().join() === 'saleX,saleY', 'file ke toan khop: 700000 + 300000 cho "saleX, saleY" ' + JSON.stringify(d.map(x => [x[2], x[4]])));
  // 2) cung 1 Sale ghi khach 2 lan (ngay 18 va 19), 1 don ngay 18
  S = scenario([row(92, 'saleX', A, 18), row(95, 'saleX', A, 19)], [pos(301, A, 18, 'M50112')], transform); r = S.report();
  ok(per(r) === 'saleX:300000' && r.totals.daTinh === 300000, 'cung Sale ghi 2 dong: chi tinh 1 lan -> ' + per(r));
  ok(r.bySale[0].soDon === 1 && r.bySale[0].credited === 300000 && r.bySale[0].khHen === 2, 'so don cua Sale = 1');
  w = webBySale(r); ok(w.storeTotal === 300000 && w.storeOrders === 1, 'web: 1 luot, 300000');
  ok(r.rows.filter(x => x.orders[0].credits[0].lap).length === 1, 'dong con lai danh dau "da tinh o dong ..."');
  ok(per(S.report({ dateFrom: '2026-11-19', dateTo: '2026-11-19' })) === 'saleX:300000', 'loc rieng ngay 19 (chi co dong 95) van thay phan chia');
  // 3) 2 Sale 2 dong, loc ngay chi 1 dong: moi nguoi van 15% (khong doi theo bo loc), ke toan ghi du 2 nguoi
  S = scenario([row(92, 'saleX', A, 18), row(96, 'saleY', A, 19)], [pos(302, A, 18, 'M50113')], transform);
  ok(per(S.report({ dateFrom: '2026-11-19', dateTo: '2026-11-19' })) === 'saleY:150000', 'loc 1 ngay: ty le khong doi');
  const m = S.report({ dateFrom: '2026-11-19', dateTo: '2026-11-19' }).acctCheck.missing[0];
  ok(m && m.sales.slice().sort().join() === 'saleX,saleY', 'danh sach ke toan con thieu gom ca 2 Sale -> ' + (m && m.sales));
  // 4) giu nguyen cach cu
  S = scenario([row(92, 'saleX, saleY', A, 18)], [pos(303, A, 18, 'M1')], transform); r = S.report();
  ok(per(r) === 'saleX:150000 saleY:150000' && !/nằm ở các dòng/.test(r.rows[0].orders[0].note), '1 dong 2 Sale: nhu cu');
  S = scenario([row(92, 'saleX', A, 18), row(93, 'saleY', B, 18)], [pos(304, A, 18, 'M1'), pos(305, B, 18, 'M2')], transform);
  ok(per(S.report()) === 'saleX:300000 saleY:300000', '2 don khac nhau, moi Sale 1 don: moi nguoi du 30%');
  S = scenario([row(92, 'saleX', A, 18), row(93, 'saleY', A, 18, { tinhTrang: 'Ko đến' })], [pos(306, A, 18, 'M1')], transform);
  ok(per(S.report()) === 'saleX:300000', 'dong "Ko den" khong tham gia chia');
  S = scenario([row(92, 'saleX', A, 18), row(93, 'saleY', A, 18)], [pos(307, A, 18, 'M1', { theSale: 'saleX' })], transform); r = S.report();
  ok(per(r) === 'saleX:0 saleY:150000' && r.totals.trungBoQua === 150000, 'Sale da co the tren Pos: bo phan do, nguoi con lai 15% -> ' + per(r));
  S = scenario([row(92, 'saleX, alias_saleX', A, 18)], [pos(308, A, 18, 'M1')], transform);
  ok(S.report().totals.daTinh === 300000, '1 nguoi ghi 2 ten trong 1 o: van 30%');
}
suite();
// 5) web: noi ro "da tinh o dong N" thay vi "+0"
{
  const rep = scenario([row(92, 'saleX', A, 18), row(95, 'saleX', A, 19)], [pos(301, A, 18, 'M50112')]).report();
  const o = rep.rows.map(x => x.orders[0]).filter(o => o.credits[0].lap)[0], n = o.credits[0].lap;
  const W = fs.readFileSync(path.join(__dirname, '..', 'js', '11-fn-srload.js'), 'utf8');
  const fn = name => { const i = W.indexOf('function ' + name + '('); let j = W.indexOf('{', i), d = 0; for (; j < W.length; j++) { if (W[j] === '{') d++; else if (W[j] === '}' && !--d) break; } return W.slice(i, j + 1); };
  const w2 = { esc: x => String(x == null ? '' : x), _srMoney: x => String(x), _srLAcctBadge_: () => '', _SR_L_STATUS_: {}, _srStPh_: r => r.phone, _srLDmy_: x => x, __o: o, __d: rep };
  vm.createContext(w2); vm.runInContext(fn('_srLOrderHtml_') + '\n' + fn('_srLBuildRows_'), w2);
  ok(vm.runInContext('_srLOrderHtml_(__o)', w2).indexOf('đã tính ở dòng ' + n) >= 0, 'bang L: nhan "da tinh o dong ' + n + '"');
  ok(JSON.stringify(vm.runInContext("_srLBuildRows_(__d, 'detail')", w2)).indexOf('Đã tính ở dòng ' + n) >= 0, 'Excel L: cot trung ghi "Da tinh o dong"');
  ok(vm.runInContext("_srChiaQuayTraSdt_(__d, '" + A + "')", Object.assign(web, { __d: rep })).toString().length > 0 && JSON.stringify(vm.runInContext("_srChiaQuayTraSdt_(__d, '" + A + "')", web)).indexOf('đã tính ở dòng ' + n) >= 0, 'o Do SDT: ghi "da tinh o dong"');
}
for (const [name, a, b] of [['moi dong tu chia 30%', 'per = pool / (grp.sales.length || sales.length)', 'per = pool / sales.length'],
  ['khong danh dau lap', 'var lap = (creditedAt[ck] && creditedAt[ck] !== r.row) ? creditedAt[ck] : 0;', 'var lap = 0;'],
  ['ke toan chi lay Sale trong khoang loc', '.concat(o.chiaCho || [])', '']]) {
  const before = fails; quiet = true; let caught = false;
  try { if (SRC0.split(a).length !== 2) throw new Error('khong thay doan can pha'); suite(s => s.replace(a, b)); caught = fails > before; } catch (e) { caught = !/khong thay/.test(e.message); }
  quiet = false; fails = before; ok(caught, 'mutation bi bat: ' + name);
}
console.log(fails ? '\n' + fails + ' LOI' : '\nTAT CA OK'); process.exit(fails ? 1 : 0);

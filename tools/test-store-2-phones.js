#!/usr/bin/env node
// Test O SDT CO 2 SO ("0986921109 / 0979698511") o trang tinh "Khach Sale qua cua hang" (Duyen 2026-12-01).
// NGUYEN NHAN GOC: normPhone_ dinh 2 so thanh 1 chuoi 20 chu so -> khong khop don Pos -> trigger ghi quay bo qua ca khach.
// Chay HAM THAT: Bao cao L -> ke hoach -> ghi vao tab "QUAY T11" (file Google gia). Co mutation. Chay: node tools/test-store-2-phones.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC0 = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
let fails = 0, quiet = false; const ok = (c, m) => { if (!c) fails++; if (!quiet) console.log((c ? 'OK   ' : 'FAIL ') + m); };
const BOTH = '0986921109 / 0979698511', A = '0986921109', B = '0979698511';
const HDR = ['STT', 'Kênh bán', 'Sale bán', 'Giá trị cọc đơn hàng', 'Tổng giá trị đơn hàng (ko ship)', 'SDT', 'Mã bộ đếm'];
function makeSheet(name, data) {
  const vals = [new Array(7).fill(''), HDR.slice()]; data.forEach(d => vals.push(d.slice()));
  for (let i = 0; i < 20; i++) vals.push(new Array(7).fill(''));
  return { vals, getName: () => name, getLastRow: () => vals.length, getDataRange: () => ({ getValues: () => vals.map(r => r.slice()) }),
    getRange: (r, c, nr, nc) => ({ setValues: a => a.forEach((x, i) => x.forEach((v, j) => vals[r - 1 + i][c - 1 + j] = v)), setNumberFormat() {}, copyTo() {}, getMergedRanges: () => [] }) };
}
const sheetRow = o => Object.assign({ row: 92, stt: '', thang: '11', ngayHen: '18', kenh: 'HT3', saleRaw: 'thuydinh1995', tenKh: 'Ngọc vũ', phone: BOTH, thongTin: '', spOrder: '', capNhat: '', tinhTrang: '', ngayDen: '', spMua: '', doanhThuSheet: '', nvCh: 'Kim Thuy', maDon: '' }, o);
const pos = (posRow, phone, code, o) => Object.assign({ posRow, soDienThoai: phone, ngayTaoDon: '18/11/2026', nguonDon: 'Quầy Hào Nam', khachHang: 'K' + posRow, sanPham: 'SP', trangThai: 'Thành công', theSale: '', ghiChu: '', maBoDem: code, giaTriSauGiam: 1000000 }, o || {});
function scenario(rows, posRows, acctRows, transform) {
  const FIXED = new Date(2026, 11, 1);
  class FDate extends Date { constructor(...a) { if (a.length === 0) super(FIXED.getTime()); else super(...a); } static now() { return FIXED.getTime(); } }
  const handler = { get: (t, p) => (p === 'then' ? undefined : new Proxy(function () {}, handler)), apply: () => new Proxy(function () {}, handler) };
  const svc = () => new Proxy(function () {}, handler);
  const tab = makeSheet('QUẦY T11', acctRows || []);
  const pad = n => String(n).padStart(2, '0');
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
    _storeCaseBuildCtx_ = function () { return { resolve: function (raw) { return { raw: raw, name: String(raw).trim(), how: 'x' }; }, same: function (a, b) { return a === b; } }; };
    _makeTeamResolver_ = function () { return function () { return ''; }; };`, ctx);
  const call = code => JSON.parse(JSON.stringify(vm.runInContext(code, ctx)));
  const OPT = "dateFrom: '2026-11-01', dateTo: '2026-11-30'";
  return { ctx, tab, call, report: () => call('buildStoreCaseReport_({ ' + OPT + ', fresh: true, acctFresh: true })'), write: () => call('ghiDonChiaQuayKeToan_({ dryRun: false, ' + OPT + ' })'),
    data: () => tab.vals.filter((r, i) => i >= 2 && r[6] !== '') };
}

// 1) tach SDT
const S0 = scenario([], []), P = s => S0.call('_storePhones_(' + JSON.stringify(s) + ')').join(',');
for (const [inp, want] of [[BOTH, A + ',' + B], ["'" + BOTH, A + ',' + B], [A + '/' + B, A + ',' + B], [A + '\n' + B, A + ',' + B], [A + ' - ' + B, A + ',' + B], [A + '-' + B, A + ',' + B],
  [A + ' ' + B, A + ',' + B], [A + ', ' + B, A + ',' + B], [A + ' và ' + B, A + ',' + B], [A + ' (sđt 2: ' + B + ')', A + ',' + B], ['0986.921.109 / 0979 698 511', A + ',' + B], [A + ' / ' + A, A],
  ['0979 698 511', B], ['84986921109', A], ['+84 986921109', A], ['396116789', '0396116789'], ['986921109 / 979698511', A + ',' + B], [A + ' / zalo', A], [A + ' / 2', A], ['', ''], ['chưa có', '']]) ok(P(inp) === want, 'tach ' + JSON.stringify(inp) + ' -> ' + P(inp));

function checkWrite(name, posRows, codes, transform) {
  const S = scenario([sheetRow({})], posRows, [], transform);
  const rep = S.report(), row = rep.rows[0];
  ok(row.orders.length === codes.length && !row.flags.some(f => /Chưa có đơn Pos|Thiếu SĐT/.test(f)), name + ': Bao cao L ghep duoc ' + row.orders.length + ' don Pos');
  const r = S.write(), d = S.data();
  ok(r.ok && r.written === codes.length && d.length === codes.length * 2, name + ': ghi ' + r.written + ' don vao QUAY T11 ' + JSON.stringify(r.skipped || []));
  ok(d.length > 0 && d.every(x => x[5] === BOTH) && [...new Set(d.map(x => x[6]))].sort().join() === codes.slice().sort().join(), name + ': cot SDT ghi CA 2 so, dung ma ' + JSON.stringify(d.map(x => [x[5], x[6]])));
  const again = S.write(); ok(again.written === 0 && S.data().length === d.length, name + ': chay lai khong ghi trung');
}
checkWrite('don Pos o SDT THU 2', [pos(300, B, 'M50111')], ['M50111']);
checkWrite('don Pos o SDT thu 1', [pos(301, A, 'M50112')], ['M50112']);
checkWrite('moi SDT 1 don Pos', [pos(302, A, 'M50113'), pos(303, B, 'M50114')], ['M50113', 'M50114']);
checkWrite('SDT 2 len don lech 1 ngay', [pos(304, B, 'M50115', { ngayTaoDon: '19/11/2026' })], ['M50115']);

// 2) 1 SDT: giu nhu cu
let S = scenario([sheetRow({ row: 91, phone: '0328296370', tenKh: 'Khắc độ' })], [pos(310, '0328296370', 'M50120')]);
ok(S.write().written === 1 && S.data().every(x => x[5] === '0328296370'), 'khach 1 SDT: ghi dung 1 so nhu cu');
// 3) file ke toan da co o 2 SDT (don chua co ma) -> nhan ra bang BAT KY so nao
for (const ph of [A, B]) {
  S = scenario([sheetRow({ phone: ph })], [pos(320, ph, '')], [['', 'HT3', 'x', '', 1, BOTH, 'M1']]);
  const o = S.report().rows[0].orders[0]; ok(o && o.acct && o.acct.status === 'co-sdt', 'file ke toan co o 2 SDT, khach ghi ' + ph + ' -> co-sdt (' + (o && o.acct && o.acct.status) + ')');
}
S = scenario([sheetRow({})], [pos(321, B, '')], [['', 'HT3', 'x', '', 1, B, 'M1']]);
ok(S.report().rows[0].orders[0].acct.status === 'co-sdt', 'trang tinh 2 SDT, file ke toan chi co so thu 2 -> co-sdt');

// 4) mutation: pha source -> test PHAI do
for (const [name, a, b] of [['chi khop so dau', 'r.phones = _storePhones_(r.phone); r.phoneNorm', 'r.phones = _storePhones_(r.phone).slice(0, 1); r.phoneNorm'],
  ['ghi 1 so vao file ke toan', "blocks.sdt.push([_storePhones_(it.phone).join(' / ')])", 'blocks.sdt.push([_storePhones_(it.phone)[0]])'],
  ['dinh 2 so nhu cu', 'r.phones = _storePhones_(r.phone); r.phoneNorm', 'r.phones = [normPhone_(r.phone)]; r.phoneNorm']]) {
  const before = fails; quiet = true; let caught = false;
  try { if (SRC0.split(a).length !== 2) throw new Error('khong thay doan can pha'); checkWrite('m', [pos(300, B, 'M50111')], ['M50111'], s => s.replace(a, b)); caught = fails > before; } catch (e) { caught = !/khong thay/.test(e.message); }
  quiet = false; fails = before; ok(caught, 'mutation bi bat: ' + name);
}
console.log(fails ? '\n' + fails + ' LOI' : '\nTAT CA OK'); process.exit(fails ? 1 : 0);

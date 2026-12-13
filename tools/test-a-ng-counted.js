#!/usr/bin/env node
// Duyen 2026-12-10: Bao cao A CUNG phai tinh doanh thu don KENH NGUON (ma NG...). A doc Base ma Base khong chua ma NG nen thieu -> lay don NG tu Pos them vao A.
// Chong dem trung: ma NG da co tren Base thi KHONG them; don ghep "thuong + NG" chi them PHAN CON LAI. Chay buildSalesReportA_ THAT voi du lieu gia.
// Chay: node tools/test-a-ng-counted.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const J = x => JSON.parse(JSON.stringify(x));
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), DocumentApp: svc(), ContentService: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console };
vm.createContext(ctx); vm.runInContext(R('gas_v13.js'), ctx, { filename: 'gas_v13.js' });
vm.runInContext(`
  var __rows = [], __don = [];
  readDTTong_ = function() { return __rows; }; readDonChiTiet_ = function() { return __don; }; _mergeTachDon_ = function(r) { return r; };
  getSetting_ = function() { return null; };
  readPancakePageMap_ = function() { return {}; }; readPancakePageMapByName_ = function() { return {}; }; readPancakeMap_ = function() { return {}; };
  _pkStatsRowsMemo_ = function() { return []; }; _pkTrackedDatesByPageAndSale_ = function() { return { datesByPage: {}, datesBySale: {} }; };
  buildPancakeReport_ = function() { return { byCS: [], byPage: [] }; }; _pancakeKnownSaleNameSet_ = function() { return {}; };
  _expandSaleFilterWithPancakeAliases_ = function(a) { return a; };
  readTeams_ = function() { return []; }; readMktTeams_ = function() { return []; }; readUsers_ = function() { return []; };
  _mktKenhWeights_ = function() { return {}; }; readKPITargets_ = function() { return {}; }; readSaleDirectory_ = function() { return { list: [] }; };
  _loadAcctSplit_ = function() { return { rows: [], byCode: {}, byCodeNoYear: {}, err: '' }; };
`, ctx);
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('OK   ' + m); };
const pos = (ghi, sale, val, nguon, phone, st, ngay) => ({ ngayTaoDon: ngay || '02/10/2026', trangThai: st || 'Hoàn thành', theSale: sale, soDienThoai: phone, nguonDon: nguon, giaTri: val, giaTriSauGiam: val, sanPham: 'Nhẫn', maSanPham: 'N1', soLuong: '1', khachHang: 'K', cod: 0, marketer: '', ghiChu: ghi, tienTraTruoc: 0 });
const base = (code, sale, val, kenh, st) => ({ ngayTao: '02/10/2026', nguoiTao: sale, giaoCho: '', giaiDoan: '', trangThai: st || 'Hoàn thành', thoiGianHT: '', kenhBan: kenh || 'Facebook', saleBan: sale, sanPham: 'Nhẫn', phanLoai: '', giaTriCoc: 0, giaTriDon: val, giaTriChenh: 0, id: 'ID-' + code, maBoDem: code, soDienThoai: '0900000001', bhZero: false });
const run = (rows, dons, f, setting) => { ctx.__rows = rows; ctx.__don = dons; ctx.__set = setting === undefined ? null : setting;
  vm.runInContext('getSetting_ = function(k) { return k === "aIncludeNG" ? __set : null; };', ctx);
  return J(vm.runInContext('buildSalesReportA_(Object.assign({ dateFrom: "2026-10-01", dateTo: "2026-10-31" }, ' + JSON.stringify(f || {}) + '))', ctx)); };
const g = (A, n) => Math.round((A.bySale.find(r => r.name === n) || {}).giaTri || 0);
const kenh = (A, n) => (A.byKenh.find(r => r.name === n) || {});

// 1) Base khong co NG; Pos co 2 don NG + Base co 1 don thuong 3tr -> A = 3 + 5 + 2 = 10tr
let A = run([base('681T10/2026', 'saleB', 3000000)], [pos('NG139T10/2026', 'saleA', 5000000, 'Nguồn', '0900000011'), pos('NG2T10/2026', 'saleA', 2000000, 'Nguồn', '0900000013')]);
ok(A.totalGiaTri === 10000000 && A.totalOrders === 3, 'A GOM don NG tu Pos: 3tr Base + 5tr + 2tr = 10tr / 3 don: ' + A.totalGiaTri + '/' + A.totalOrders);
ok(g(A, 'saleA') === 7000000 && g(A, 'saleB') === 3000000, 'doanh thu theo Sale: saleA (2 don NG) = 7tr, saleB = 3tr');
ok(kenh(A, 'Nguồn').giaTri === 7000000 && kenh(A, 'Nguồn').orders === 2, 'theo Kenh ban: "Nguon" = 7tr / 2 don');
ok(A.ngPos.count === 2 && A.ngPos.total === 7000000 && !A.ngPos.err, 'ngPos bao dung so don/tien NG lay tu Pos');

// 2) Chong dem trung: ma NG da co tren Base (ke ca khac duoi nam) -> khong them
A = run([base('NG139T10/2026', 'saleX', 5000000, 'Nguồn')], [pos('NG139T10/2026', 'saleA', 5000000, 'Nguồn', '0900000011')]);
ok(A.totalGiaTri === 5000000 && A.totalOrders === 1 && A.ngPos.count === 0, 'ma NG da co tren Base -> KHONG cong lan 2: ' + A.totalGiaTri);
A = run([base('NG139T10', 'saleX', 5000000, 'Nguồn')], [pos('NG139T10/2026', 'saleA', 5000000, 'Nguồn', '0900000011')]);
ok(A.totalGiaTri === 5000000 && A.ngPos.count === 0, 'Base ghi NG139T10 (khong nam) van khop Pos NG139T10/2026 -> khong cong trung');
A = run([base('NG139T10/2026', 'saleX', 5000000, 'Nguồn', 'Thất bại')], [pos('NG139T10/2026', 'saleA', 5000000, 'Nguồn', '0900000011')]);
ok(A.totalGiaTri === 0 && A.ngPos.count === 0, 'ma NG co tren Base nhung Base da That bai -> Base la goc, khong lay Pos thay (giong B xu ly goc bi loai)');

// 3) Don ghep thuong + NG: Base co ma thuong 8tr, Pos 11,3tr -> chi them phan con lai 3,3tr (tong 11,3tr)
A = run([base('1326T10/2026', 'saleA', 8000000, 'Facebook')], [pos('1326T10/2026 + NG139T10/2026', 'saleA', 11300000, 'Nguồn', '0900000031')]);
ok(A.totalGiaTri === 11300000 && A.ngPos.total === 3300000, 'ghep thuong + NG: chi them phan con lai 3,3tr (khong dem lai 8tr): ' + A.totalGiaTri + ' / them ' + A.ngPos.total);

// 4) Don Pos khong phai NG khong bao gio duoc them; don NG Da hoan bi loai
A = run([], [pos('681T10/2026', 'saleA', 4000000, 'Facebook', '0900000041'), pos('NG5T10/2026', 'saleA', 4000000, 'Nguồn', '0900000042', 'Đã hoàn'), pos('NG6T10/2026', 'saleA', 1000000, 'Nguồn', '0900000043')]);
ok(A.totalGiaTri === 1000000 && A.ngPos.count === 1, 'chi them don NG con hieu luc (don thuong + NG Da hoan khong them): ' + A.totalGiaTri);

// 5) Bo loc ngay / Sale van ap len don NG
A = run([], [pos('NG7T10/2026', 'saleA', 1000000, 'Nguồn', '0900000051', '', '02/11/2026'), pos('NG8T10/2026', 'saleA', 2000000, 'Nguồn', '0900000052'), pos('NG9T10/2026', 'saleB', 4000000, 'Nguồn', '0900000053')]);
ok(A.totalGiaTri === 6000000, 'don NG ngoai khoang ngay bi loc nhu moi don: ' + A.totalGiaTri);
A = run([], [pos('NG8T10/2026', 'saleA', 2000000, 'Nguồn', '0900000052'), pos('NG9T10/2026', 'saleB', 4000000, 'Nguồn', '0900000053')], { sale: ['saleA'] });
ok(A.totalGiaTri === 2000000 && A.totalOrders === 1, 'loc Sale = saleA chi giu don NG cua saleA: ' + A.totalGiaTri);

// 6) Cong tac tat khan + loi doc Pos khong lam hong A
A = run([base('681T10/2026', 'saleB', 3000000)], [pos('NG139T10/2026', 'saleA', 5000000, 'Nguồn', '0900000011')], {}, '0');
ok(A.totalGiaTri === 3000000 && A.ngPos.off === true, 'Settings aIncludeNG=0 -> A chay nhu cu (khong them NG)');
vm.runInContext('readDonChiTiet_ = function() { throw new Error("pos loi"); };', ctx);
ctx.__rows = [base('681T10/2026', 'saleB', 3000000)]; vm.runInContext('getSetting_ = function() { return null; };', ctx);
A = J(vm.runInContext('buildSalesReportA_({ dateFrom: "2026-10-01", dateTo: "2026-10-31" })', ctx));
ok(A.totalGiaTri === 3000000 && /pos loi/.test(A.ngPos.err), 'doc Pos loi -> A van ra so Base, bao loi o ngPos.err: ' + A.ngPos.err);

// 7) Giao dien A: ghi chu "Tong don da gom N don kenh nguon" chi hien khi co don NG lay tu Pos; bao loi khi doc Pos loi
{
  const js = R('js/11-fn-srload.js'), m = /function _srNgPosNoteA_\(d\) \{[\s\S]*?\n\}\n/.exec(js);
  ok(!!m, 'js/11 co _srNgPosNoteA_');
  const note = new Function('esc', 'fmt', '_srMoney', m[0] + '; return _srNgPosNoteA_;')(s => String(s), n => String(n), n => n + 'đ');
  ok(/2<\/b> đơn kênh nguồn/.test(note({ ngPos: { count: 2, total: 7000000, err: '' } })) && /7000000đ/.test(note({ ngPos: { count: 2, total: 7000000 } })), 'co don NG tu Pos -> hien ghi chu so don + tien');
  ok(note({ ngPos: { count: 0, total: 0, err: '' } }) === '' && note({}) === '', 'khong co don NG -> khong hien gi');
  ok(/Không đọc được/.test(note({ ngPos: { count: 0, err: 'x' } })), 'doc Pos loi -> canh bao');
  ok(/_srNgPosNoteA_\(d\) \+/.test(js), '_srRenderA goi ghi chu NG');
}

console.log(fails ? '\nFAILED ' + fails : '\nALL A-NG-COUNTED TESTS PASSED'); process.exit(fails ? 1 : 0);

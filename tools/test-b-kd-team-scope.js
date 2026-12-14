#!/usr/bin/env node
// Duyên 2026-12-10: MỤC 2 Báo cáo B (Phòng KD chung Duyên + Tâm) chỉ tính nhân viên thuộc team KD 1 + KD 2; doanh thu gồm cả đơn mã NG (kênh nguồn).
// Phần 1: hàm web THUẦN _srKdTeamScopeRows_/_srKdTeamScopeData_. Phần 2: chạy buildSalesReportB_ THẬT với đơn NG (Base chưa có mã NG → tính theo Thẻ Pos).
// Chạy: node tools/test-b-kd-team-scope.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const read = f => fs.readFileSync(__dirname + '/../' + f, 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('OK   ' + m); };
// ── Phần 1: web ──
const src = read('js/11-fn-srload.js');
function fnSrc(n) { const i = src.indexOf('function ' + n + '('); assert(i >= 0, 'thieu ' + n); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] == '{') d++; else if (src[k] == '}') { d--; if (!d) return src.slice(i, k + 1); } } }
const defs = src.slice(src.indexOf('var _SR_TEAMVIEW_DEFS_'), src.indexOf('function _srTeamFold_'));
const names = ['_srTeamFold_', '_srTeamFind_', '_srTeamNameSet_', '_srTeamPick_', '_srRealClosed_','_srTeamViewData_', '_srKdInScope_', '_srKdScopeRows_', '_srKdScopeData_', '_srKdTeamScopeRows_', '_srKdTeamScopeData_'];
const ctx = vm.createContext({ _srState: {}, _personAliases: () => [] });
vm.runInContext(defs + names.map(fnSrc).join('\n'), ctx);
ctx.teams = [{ name: 'Phòng KD 1', leader: 'Duyên', members: ['saleA', 'saleB'] }, { name: 'Phòng KD 2', leader: 'Tâm', members: ['saleB', 'saleC'] }, { name: 'Team khác', leader: '', members: ['saleZ'] }];
const rows = [{ name: 'saleA', giaTri: 5e6, orders: 1, kd: true }, { name: 'saleB', giaTri: 3e6, orders: 1, kd: true }, { name: 'saleC', giaTri: 1e6, orders: 1, kd: true },
  { name: 'saleOnline', giaTri: 9e6, orders: 2, kd: true }, { name: 'saleZ', giaTri: 7e6, orders: 1, kd: true }];
let out = vm.runInContext('_srKdTeamScopeRows_', ctx)(rows);
ok(out.map(r => r.name).sort().join() === 'saleA,saleB,saleC', 'mục 2 chỉ gồm thành viên KD 1 + KD 2 (saleOnline kd:true nhưng ngoài 2 team → loại; team khác → loại)');
ok(out.filter(r => r.name === 'saleB').length === 1, 'người ở cả 2 team chỉ 1 dòng');
ok(out.reduce((a, r) => a + r.giaTri, 0) === 9e6, 'tổng doanh thu mục 2 = 5+3+1 triệu');
ctx.teams = [{ name: 'Team khác', leader: '', members: ['saleZ'] }];
out = vm.runInContext('_srKdTeamScopeRows_', ctx)(rows);
ok(out.length === 5, 'chưa có team KD 1/KD 2 → rơi về phạm vi cũ, không ra trống');
ctx.teams = [{ name: 'Phòng KD 1', leader: 'Duyên', members: ['saleA'] }];
const dd = vm.runInContext('_srKdTeamScopeData_', ctx)({ saleCloseRate: [{ name: 'saleA', closed: 1, held: 10 }, { name: 'saleOnline', closed: 2, held: 5 }] });
ok(dd.saleCloseRate.map(r => r.name).join() === 'saleA' && dd.kdHidden.join() === 'saleOnline', 'tỷ lệ chốt mục 2 cũng chỉ người trong team KD; người ngoài ghi vào kdHidden');
ok(/var dKd_ = _srKdTeamScopeData_\(d\);/.test(src) && /var kdRows_ = _srKdTeamScopeRows_\(/.test(src) && /var saleRows = _srApplyColFilters_\(_srKdTeamScopeRows_\(/.test(src), 'Báo cáo B dùng phạm vi team ở KPI, tỷ lệ chốt và bảng Theo Sale mục 2');
// ── Phần 2: GAS thật — đơn NG tính vào doanh thu của sale ──
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const g = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), DocumentApp: svc(), ContentService: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console };
vm.createContext(g); vm.runInContext(read('gas_v13.js'), g, { filename: 'gas_v13.js' });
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
`, g);
const don = (ghi, sale, val, nguon, phone) => ({ ngayTaoDon: '02/10/2026', trangThai: 'Hoàn thành', theSale: sale, soDienThoai: phone, nguonDon: nguon, giaTri: val, giaTriSauGiam: val, sanPham: 'Nhẫn', maSanPham: 'N1', soLuong: '1', khachHang: 'K', cod: 0, marketer: '', ghiChu: ghi, tienTraTruoc: 0 });
g.__don = [don('NG139T10/2026', 'saleA', 5000000, 'Nguồn', '0900000011'), don('', 'saleB', 3000000, 'Facebook', '0900000012'), don('NG2T10/2026', 'saleA', 2000000, 'Nguồn', '0900000013')];
const B = JSON.parse(JSON.stringify(vm.runInContext('buildSalesReportB_({ dateFrom: "2026-10-01", dateTo: "2026-10-31" })', g)));
const sv = n => Math.round((B.bySale.find(r => r.name === n) || {}).giaTri || 0);
ok(sv('saleA') === 7000000 && sv('saleB') === 3000000 && B.totalGiaTri === 10000000, 'đơn mã NG (chưa có trên Base) vẫn nằm trong doanh thu sale: saleA 7tr (gồm 2 đơn NG), tổng 10tr');
console.log(fails ? '\nFAILED ' + fails : '\nALL B-KD-TEAM-SCOPE TESTS PASSED'); process.exit(fails ? 1 : 0);

#!/usr/bin/env node
// Test: Bao cao B tra them truong perf (moc TICH LUY ms) va xemThoiGianBaoCaoB ghi log. NGUYEN NHAN GOC viec them: Bao cao B - Pos bi huy sau 55 s (log 02:07 30/11)
// ma chua co so do tung buoc nen khong biet cham o doc don, doc Base de ghep, vong ghep hay ty le chot.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const B = src.slice(src.indexOf('function buildSalesReportB_('));
const Bbody = B.slice(0, B.indexOf('\n}\n') + 3);
['docGopDon', 'docBaseGhep', 'vongLocGhep', 'gopBang', 'tyLeChot', 'tong'].forEach(k => ok(Bbody.indexOf('_pf.' + k + ' =') !== -1, 'B ghi moc perf.' + k));
ok(/\n  return \{\n    perf: _pf,/.test(Bbody), 'B tra perf trong ket qua');
['truocOrders', 'dungOrders'].forEach(k => ok(Bbody.indexOf('_pf.' + k + ' =') !== -1, 'B ghi moc perf.' + k + ' (do ~5,5 s sau moc tong, 01/12)'));
ok(/orders: \(function\(\)\{ var _o0 = Date\.now\(\);/.test(Bbody) && /_pf\.dungOrders = Date\.now\(\) - _o0; return _ordersOut; \}\)\(\)/.test(Bbody), 'mang orders van la 1 gia tri (IIFE tra _ordersOut) — ket qua B khong doi');
const logs = [];
const ctx = { Logger: { log: m => logs.push(m) }, console, CacheService: { getScriptCache: () => ({ remove() {} }) } };
vm.createContext(ctx);
vm.runInContext(src.slice(src.indexOf('function xemThoiGianBaoCaoB()'), src.indexOf('function xemThoiGianKpiPancake()')), ctx);   // moc cuoi = ham ngay SAU xemThoiGianBaoCaoBLoc (khong dung xemThoiGianOrgOverview: ham do nam o cho khac trong file nen cat bi rong)
const gfn = n => { const i = src.indexOf('\nfunction ' + n + '('); ok(i >= 0, 'co ham ' + n); return src.slice(i + 1, src.indexOf('\n}\n', i) + 3); };
vm.runInContext('var _RPT_MEMO_ = null;\n' + gfn('_rptMemoRun_'), ctx);   // ham that: xemThoiGian do trong bo nho tam nhu duong web
vm.runInContext(`var __f, __fs = [], __store = {}; _vnYmd_ = function() { return '2026-11-30'; }; buildSalesReportB_ = function(f) { __f = __f || f; __fs.push(f); return { totalOrders: 3, perf: { tong: 12 } }; };
  readDeptList_ = function() { return [{ key: 'kd', label: 'Phòng kinh doanh' }, { key: 'x', label: 'Phòng khác' }]; };
  readSaleDepts_ = function() { return { raw: { An: 'kd', Binh: 'kd', Cuong: 'x' } }; };
  _cachePutBig_ = function(k, v) { __store[k] = v; }; _cacheGetBig_ = function(k) { return __store[k] || null; };`, ctx);
const perf = vm.runInContext('xemThoiGianBaoCaoB()', ctx);
ok(perf && perf.tong === 12, 'tra perf');
ok(vm.runInContext("__f.dateFrom === '2026-11-01' && __f.dateTo === '2026-11-30' && __f.withBaseProduct === true", ctx), 'dung ky thang nay + withBaseProduct giong man Bao cao B');
ok(logs.length === 1 && /perf\(ms tich luy\)=\{"tong":12\}/.test(logs[0]), 'xemThoiGianBaoCaoB: 1 lan B + 1 dong log (khong con lan 2 trong cung execution)');
ok(vm.runInContext('__fs.length === 1', ctx), 'chi goi B 1 lan');
vm.runInContext("__fs = []; readSaleDepts_ = function() { var r = {}; for (var i = 0; i < 40; i++) r['S' + i] = 'kd'; return { raw: r }; };", ctx);
const p2 = vm.runInContext('xemThoiGianBaoCaoBLoc()', ctx);
ok(p2 && p2.tong === 12, 'Loc: tra perf');
ok(vm.runInContext('__fs.length === 1 && __fs[0].sale.length === 26 && __fs[0].sale[0] === "S0"', ctx), 'Loc: toi da 26 ten sale (giong man that), 1 lan B');
ok(logs.length === 2 && /CO LOC sale=26 .*stringifyMs=\d+ cachePutMs=\d+ cacheGetMs=\d+ parseMs=\d+/.test(logs[1]), 'Loc: log do buoc dong goi tra ve');
console.log('ALL B-PERF TESTS PASSED');

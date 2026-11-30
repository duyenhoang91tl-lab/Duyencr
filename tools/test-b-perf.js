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
const logs = [];
const ctx = { Logger: { log: m => logs.push(m) }, console };
vm.createContext(ctx);
vm.runInContext(src.slice(src.indexOf('function xemThoiGianBaoCaoB()'), src.indexOf('function xemThoiGianOrgOverview()')), ctx);
const gfn = n => { const i = src.indexOf('\nfunction ' + n + '('); ok(i >= 0, 'co ham ' + n); return src.slice(i + 1, src.indexOf('\n}\n', i) + 3); };
vm.runInContext('var _RPT_MEMO_ = null;\n' + gfn('_rptMemoRun_'), ctx);   // ham that: xemThoiGian do trong bo nho tam nhu duong web
vm.runInContext(`var __f; _vnYmd_ = function() { return '2026-11-30'; }; buildSalesReportB_ = function(f) { __f = f; return { totalOrders: 3, perf: { tong: 12 } }; };`, ctx);
const perf = vm.runInContext('xemThoiGianBaoCaoB()', ctx);
ok(perf && perf.tong === 12, 'tra perf');
ok(vm.runInContext("__f.dateFrom === '2026-11-01' && __f.dateTo === '2026-11-30' && __f.withBaseProduct === true", ctx), 'dung ky thang nay + withBaseProduct giong man Bao cao B');
ok(logs.length === 1 && /perf\(ms tich luy\)=\{"tong":12\}/.test(logs[0]), 'ghi 1 dong log co perf');
console.log('ALL B-PERF TESTS PASSED');

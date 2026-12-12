#!/usr/bin/env node
// Test: Chot ky hoa hong co moc perf (ms tich luy) trong phan hoi + dong log. NGUYEN NHAN GOC them: chua co so do buoc nao cham
// (nghi: _commExcludedByCode_ doc ca sheet "du lieu don" ~46k dong + cho khoa _khoWithLock_), nen chi do, KHONG doi cach tinh chot ky.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok   ' + m); };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const logs = [];
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), Logger: { log: m => logs.push(String(m)) }, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
vm.runInContext(`
  _khoAuth_ = function () { return { user: { role: 'admin', name: 'Admin' } }; };
  _khoWithLock_ = function (fn) { return fn(); };
  _kpiMyNames_ = function () { return ['Admin']; };
  jsonOut_ = function (o) { return o; };
  _vnYmd_ = function () { return '2026-12-03'; };
  _commLedgerReadAll_ = function () { return [{ orderId: 'OLD', sale: 'An', period: '2026-10', type: 'pay', amount: 100000 }]; };
  _commClosedReadAll_ = function () { return [{ period: '2026-10', carryOut: {} }]; };
  _commExcludedByCode_ = function () { return { OLD: true }; };
`, ctx);
const D = { period: '2026-11', lines: [{ orderId: 'N1', sale: 'An', date: '2026-11-05', commission: 300000 }, { orderId: 'N2', sale: 'Binh', date: '2026-11-06', commission: 100000 }] };
const r = vm.runInContext('commCloseDoPost_("commClosePreview", ' + JSON.stringify(D) + ')', ctx);
ok(r.ok && r.saved === false, 'xem truoc chot ky van chay');
ok(r.settle.sales.An.commission === 300000 && r.settle.sales.An.clawback === -100000 && r.settle.sales.Binh.payable === 100000, 'ket qua chot ky khong doi (tra 300k, tru lai don hoan 100k)');
const P = r.perf;
['khoa', 'docSo', 'docDonHuyHoan', 'tinh', 'tong'].forEach(k => ok(typeof P[k] === 'number' && P[k] >= 0, 'perf.' + k));
ok(P.soDong === 2 && P.soSo === 1, 'perf: so dong gui len, so dong so');
ok(P.khoa <= P.docSo && P.docSo <= P.docDonHuyHoan && P.docDonHuyHoan <= P.tinh && P.tinh <= P.tong, 'perf la moc TICH LUY, tang dan');
ok(logs.filter(l => /^commClose commClosePreview period=2026-11 perf\(ms tich luy\)=\{"t0":/.test(l)).length === 1, 'ghi dung 1 dong log: ' + logs.join('|'));
// moc dung doan: lam cham doc don huy/hoan thi ms roi vao do
vm.runInContext('var __e = _commExcludedByCode_; _commExcludedByCode_ = function () { var t = Date.now(); while (Date.now() - t < 80) {} return __e.apply(this, arguments); };', ctx);
const r2 = vm.runInContext('commCloseDoPost_("commClosePreview", ' + JSON.stringify(D) + ')', ctx);
ok(r2.perf.docDonHuyHoan - r2.perf.docSo >= 70 && r2.perf.docSo - r2.perf.khoa < 70, 'cham o _commExcludedByCode_ thi hien dung o docDonHuyHoan (' + (r2.perf.docDonHuyHoan - r2.perf.docSo) + ' ms)');
// ky chua ket thuc van tra loi loi ro rang, khong vo perf
const r3 = vm.runInContext('commCloseDoPost_("commClosePreview", ' + JSON.stringify(Object.assign({}, D, { period: '2026-12' })) + ')', ctx);
ok(r3.ok === false && r3.code === 'OPEN', 'ky chua ket thuc van bao OPEN');
console.log('ALL COMM-CLOSE-PERF TESTS PASSED');

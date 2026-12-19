#!/usr/bin/env node
// Test (2026-12-19): don Base gan day de hien canh don Pos (GAS _baseOrdersForDisplay_ + action donOrdersByPhone). Chay: node tools/test-base-orders-display.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const fn = (name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('thieu ' + name); let d = 0, k = src.indexOf('{', i), e = k; for (; e < src.length; e++) { if (src[e] === '{') d++; else if (src[e] === '}' && --d === 0) break; } return src.slice(i, e + 1); };
const ctx = { Logger: { log() {} } };
vm.createContext(ctx);
vm.runInContext('var VN_OFFSET_MS = 7 * 3600 * 1000;', ctx);
['_vnMidnight_', '_vnYmd_', 'parseVNDate_', '_dateStrToVnYmd_', '_baseOrdersForDisplay_', 'getBaseOrdersByPhone_'].forEach(n => vm.runInContext(fn(n), ctx));
const NOW = Date.UTC(2026, 11, 19, 3, 0, 0);   // 19/12/2026 10:00 gio VN
const O = (o) => Object.assign({ id: '3711011', orderDate: '18/12/2026 16:11', date: '', cs: 'ninhnga99', creator: 'ninhnga99', source: 'Fb Phạm Thu Hiền', revenue: 10000000, product: 'Nhẫn vàng', productDetail: 'Cọc trước', status: 'Đang chạy', note: 'Phân loại đơn' }, o);
ctx.NOW = NOW; ctx.A = [O({}), O({ id: '2', orderDate: '19/12/2026 09:00', status: 'Hoàn thành', note: 'Done' }), O({ id: '3', orderDate: '01/10/2026' }), O({ id: '4', orderDate: '', date: '' }), null];
const r = vm.runInContext('_baseOrdersForDisplay_(A, 30, NOW)', ctx);
ok(r.length === 2 && r[0].baseId === '2' && r[1].baseId === '3711011', 'chi lay don trong 30 ngay, moi nhat truoc; bo don cu (01/10), don khong co ngay, phan tu null');
ok(r[1].date === '2026-12-18' && r[1].revenue === 10000000 && r[1].sale === 'ninhnga99' && r[1].source === 'Fb Phạm Thu Hiền' && r[1].stage === 'Phân loại đơn' && r[1].phanLoai === 'Cọc trước' && r[1].status === 'Đang chạy' && r[1].product === 'Nhẫn vàng', 'map du truong giong don Pos + giai doan / phan loai / id Base');
ok(vm.runInContext('_baseOrdersForDisplay_(A, 90, NOW)', ctx).length === 3 && vm.runInContext('_baseOrdersForDisplay_(A, 400, NOW)', ctx).length === 3, 'days 90 → them don 01/10; days > 120 bi kep ve 120');
ok(vm.runInContext('_baseOrdersForDisplay_(A, "abc", NOW)', ctx).length === 2 && vm.runInContext('_baseOrdersForDisplay_(null, 30, NOW)', ctx).length === 0, 'days khong hop le → 30; orders null → []');
ctx.B = Array.from({ length: 40 }, (_, i) => O({ id: 'x' + i })); ok(vm.runInContext('_baseOrdersForDisplay_(B, 30, NOW)', ctx).length === 30, 'toi da 30 don');
ctx.E1 = [O({ orderDate: '19/12/2026 00:30' }), O({ id: 'edge', orderDate: '19/11/2026 08:00' }), O({ id: 'old', orderDate: '18/11/2026 23:00' })];
ok(vm.runInContext('_baseOrdersForDisplay_(E1, 30, NOW)', ctx).map(x => x.baseId).join() === '3711011,edge', 'moc 30 ngay tinh theo NGAY gio VN (bao gom ngay moc): 19/11 con, 18/11 bi loai');
ctx.readOrdersByPhone_ = () => { throw new Error('doc sheet loi'); };
ok(vm.runInContext('getBaseOrdersByPhone_("0912345678", 30)', ctx).length === 0, 'doc don Base loi → tra [] (khong lam hong ket qua Pos)');
ok(/baseDo = getBaseOrdersByPhone_\(phDo/.test(src) && /_linkBaseToPos_\(baseDo, posDo\)/.test(src) && /orders: posDo, baseOrders: baseDo/.test(src), 'action donOrdersByPhone van tra orders (Pos) + baseOrders (da noi voi don Pos)');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL BASE-ORDERS-DISPLAY TESTS PASSED'); process.exit(fails ? 1 : 0);

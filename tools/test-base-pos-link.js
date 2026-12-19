#!/usr/bin/env node
// Test (2026-12-19): noi don Base ↔ don Pos de lay MA VAN DON (GAS _linkBaseToPos_ + doc ma bo dem cot U). Chay: node tools/test-base-pos-link.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const fn = (name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('thieu ' + name); let d = 0, k = src.indexOf('{', i), e = k; for (; e < src.length; e++) { if (src[e] === '{') d++; else if (src[e] === '}' && --d === 0) break; } return src.slice(i, e + 1); };
const ctx = { Logger: { log() {} }, DT_TONG_SHEET: 'DT TỔNG ', DT_COL_BODEM: 20 };
vm.createContext(ctx);
vm.runInContext('var VN_OFFSET_MS = 7 * 3600 * 1000;', ctx);
['_vnMidnight_', '_vnYmd_', 'parseVNDate_', '_dateStrToVnYmd_', '_baseOrdersForDisplay_', 'getBaseOrdersByPhone_', '_baseCodeParts_', '_noteHasBaseCode_', '_ymdDiffDays_', '_linkBaseToPos_'].forEach(n => vm.runInContext(fn(n), ctx));
const B = (o) => Object.assign({ date: '2026-12-18', revenue: 10000000, code: '987T12/2026', baseId: '3711011' }, o);
const P = (o) => Object.assign({ date: '2026-12-19', revenue: 9000000, note: '987T12', tracking: 'EE123456789VN', carrier: 'EMS', posId: 'M49578', status: 'Đang giao hàng' }, o);
const link = (b, p) => { ctx.b = b; ctx.p = p; return vm.runInContext('_linkBaseToPos_(b, p)', ctx); };
// ── theo ma bo dem ──
let r = link([B({})], [P({})]);
ok(r[0].pos && r[0].pos.by === 'ma' && r[0].pos.tracking === 'EE123456789VN' && r[0].pos.carrier === 'EMS' && r[0].pos.posId === 'M49578' && r[0].pos.status === 'Đang giao hàng', 'noi theo ma bo dem trong ghi chu Pos (khac tien) → lay ma van don + don vi + ma Pos + trang thai');
r = link([B({ code: '987T12/2026' })], [P({ note: 'Ghép cùng đơn 987T12/2026 + 16QT09/2026' })]); ok(r[0].pos && r[0].pos.by === 'ma', 'ghi chu co ma day du kem nam + ma khac → van khop');
r = link([B({ code: '987T12/2026' })], [P({ note: '1987T12' })]); ok(!r[0].pos || r[0].pos.by !== 'ma', 'KHONG khop "1987T12" voi ma 987T12 (so dai hon)');
r = link([B({ code: '987T12/2026' })], [P({ note: '987T12/2025' })]); ok(!r[0].pos || r[0].pos.by !== 'ma', 'khac nam (2025 vs 2026) → khong khop theo ma');
r = link([B({ code: 'BH196T10/2026' })], [P({ note: 'bh196 t 10', revenue: 5 })]); ok(r[0].pos && r[0].pos.by === 'ma', 'ma co chu dau (BH196T10), ghi chu viet thuong / co dau cach → khop');
r = link([B({ code: '987T12/2026' })], [P({ note: '987T11' })]); ok(!r[0].pos || r[0].pos.by !== 'ma', 'khac thang (T11) → khong khop');
r = link([B({ code: '' })], [P({ note: '987T12' })]); ok(!r[0].pos || r[0].pos.by !== 'ma', 'don Base chua co ma bo dem → khong khop theo ma');
r = link([B({ code: '987T12/2026' })], [P({ note: '987T125', revenue: 1 })]); ok(!r[0].pos, 'KHONG khop "987T125" (sau thang con so) voi ma 987T12');
r = link([B({ code: '987T12/2026', baseId: 'A' }), B({ code: '987T12/2026', baseId: 'B', revenue: 77 })], [P({ note: '987T12', revenue: 1 })]); ok(r[0].pos && !r[1].pos, 'hai don Base trung ma → don Pos chi noi voi 1 don (khong dung lai)');
// ── theo tien + ngay ──
r = link([B({ code: '' })], [P({ note: '', revenue: 10000000 })]); ok(r[0].pos && r[0].pos.by === 'tien' && r[0].pos.tracking === 'EE123456789VN', 'du phong: cung tien, Pos tao sau Base 1 ngay → noi theo tien');
r = link([B({ code: '' })], [P({ note: '', revenue: 10000000, date: '2026-12-18' })]); ok(r[0].pos && r[0].pos.by === 'tien', 'cung ngay van noi');
r = link([B({ code: '' })], [P({ note: '', revenue: 10000000, date: '2026-12-17' })]); ok(!r[0].pos, 'Pos tao TRUOC don Base → khong noi');
r = link([B({ code: '' })], [P({ note: '', revenue: 10000000, date: '2027-01-05' })]); ok(!r[0].pos, 'Pos tao sau > 14 ngay → khong noi');
r = link([B({ code: '' })], [P({ note: '', revenue: 10000001 })]); ok(!r[0].pos, 'khac tien → khong noi');
r = link([B({ code: '', revenue: 0 })], [P({ note: '', revenue: 0 })]); ok(!r[0].pos, 'don Base chua co gia (0) → khong noi theo tien');
r = link([B({ code: '' })], [P({ note: '', revenue: 10000000, date: '2026-12-25', posId: 'FAR' }), P({ note: '', revenue: 10000000, date: '2026-12-19', posId: 'NEAR' })]); ok(r[0].pos.posId === 'NEAR', 'nhieu Pos cung tien → chon don gan ngay nhat');
r = link([B({ code: '', baseId: '1' }), B({ code: '', baseId: '2' })], [P({ note: '', revenue: 10000000 })]); ok(r.filter(x => x.pos).length === 1, 'moi don Pos chi noi voi 1 don Base');
r = link([B({ code: '987T12/2026', baseId: 'A' }), B({ code: '', baseId: 'B' })], [P({ note: '987T12', revenue: 10000000, posId: 'ONLY' })]); ok(r[0].pos && r[0].pos.by === 'ma' && !r[1].pos, 'khop theo ma duoc uu tien truoc khi du phong theo tien (don Pos khong bi chiem boi don khac)');
r = link([B({ code: '', revenue: 10000000 })], [P({ note: '', revenue: 10000000, tracking: '', carrier: '' })]); ok(r[0].pos && r[0].pos.tracking === '' && r[0].pos.carrier === '', 'Pos chua co ma van don → van noi, tracking rong (client hien "chua co ma van don")');
ok(link(null, null).length === 0 && link([B({})], null)[0].pos === undefined && link([B({})], [])[0].pos === undefined, 'null / khong co don Pos → khong loi, khong noi');
// ── doc ma bo dem (cot U) ──
const reads = []; const sheet = { getLastColumn: () => 21, getRange: (r, c, nr, nc) => { reads.push([r, c, nr, nc]); return { getValues: () => [[r === 7 ? ' 987T12/2026 ' : '']] }; } };
ctx.getDTSS_ = () => ({ getSheetByName: (n) => (n === 'DT TỔNG ' ? sheet : null) });
ctx.readOrdersByPhone_ = () => [{ orderDate: '18/12/2026 16:11', rowIndex: 7, revenue: 5, id: 'a' }, { orderDate: '17/12/2026 10:00', rowIndex: 9, revenue: 6, id: 'b' }];
ctx.NOW_PATCH = 1; const realNow = Date.now; Date.now = () => Date.UTC(2026, 11, 19, 3);
let out = vm.runInContext('getBaseOrdersByPhone_("0912345678", 30)', ctx);
ok(out.length === 2 && out[0].code === '987T12/2026' && out[1].code === '' && reads.length === 2 && reads.every(x => x[1] === 21 && x[2] === 1 && x[3] === 1) && reads.map(x => x[0]).sort().join() === '7,9', 'doc ma bo dem cot U (cot 21) dung cac dong dang hien thi; cat khoang trang');
ctx.getDTSS_ = () => { throw new Error('sheet loi'); }; out = vm.runInContext('getBaseOrdersByPhone_("0912345678", 30)', ctx);
ok(out.length === 2 && out[0].code === '', 'doc cot U loi → van tra don Base (code rong), khong mat danh sach');
Date.now = realNow;
ok(/function getDonOrdersByPhone_[\s\S]*?posId: r\.posId \|\| ''/.test(src), 'don Pos tra them posId (ma don Pos)');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL BASE-POS-LINK TESTS PASSED'); process.exit(fails ? 1 : 0);

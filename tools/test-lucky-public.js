#!/usr/bin/env node
// Test MA BOC THAM B8a: luckyPublic (tra cứu công khai: che dữ liệu, khớp đúng SĐT, giới hạn tần suất, không ghi sheet, route doGet không token).
// Chạy: node tools/test-lucky-public.js -> "ALL LUCKY-PUBLIC TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const store = {}; let reads = 0, inserts = 0, writes = 0, sheetExists = true, cacheBroken = false;
const H = ['code', 'phone', 'name', 'saleName', 'orderDate', 'batchId', 'idx', 'createdAt', 'createdBy', 'status', 'posOrderId', 'activatedAt', 'month', 'note'];
const mk = (code, phone, name, status) => [code, phone, name, 'Hoa', '2026-12-15', 'LB1', 1, '', '', status, '', '', '2026-12', ''];
let data = [
  mk('T12-K7M2QX', '0966238929', 'Nguyễn Thu Hà', 'active'),
  mk('T12-AB3DEF', '0966238929', 'Nguyễn Thu Hà', 'active'),
  mk('T12-CHOXYZ', '0966238929', 'Nguyễn Thu Hà', 'cho'),
  mk('T12-HUYQRS', '0966238929', 'Nguyễn Thu Hà', 'huy'),
  mk('T12-LAN234', '0911222333', 'Lan', 'active'),
  mk('T12-ONLYCH', '0977888999', 'Trần Văn Bình', 'cho'),
  mk('T12-PREFIX', '09662389', 'Prefix', 'active'),
];
const sheet = { getLastRow() { return data.length + 1; }, getRange(r, c, nr, nc) { return { getValues() { reads++; return data.slice(r - 2, r - 2 + nr).map(x => x.slice(c - 1, c - 1 + nc)); }, setValues() { writes++; } }; } };
const ss = { getSheetByName: n => (n === 'Mã bốc thăm' && sheetExists ? sheet : null), insertSheet() { inserts++; return sheet; } };
const cache = { get: k => { if (cacheBroken) throw new Error('x'); return store[k] == null ? null : store[k]; }, put(k, v) { if (cacheBroken) throw new Error('x'); store[k] = v; }, remove(k) { delete store[k]; }, removeAll() {} };
let NOW = 1765800000000; const RD = Date; class FD extends RD { static now() { return NOW; } }
const ctx = { console, Date: FD, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, RegExp, Error, Logger: { log() {} },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => cache },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
  Utilities: { getUuid: () => 'x', formatDate: () => '261215120000' }, SpreadsheetApp: { openById: () => ss } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(process.env.GAS_FILE || path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
ctx.getCrmSS_ = () => ss;
const J = o => JSON.parse(o.getContent());
const pub = p => J(ctx.luckyPublic_(p));
const reset = () => { Object.keys(store).forEach(k => delete store[k]); NOW += 3600000; };   // sang cửa sổ 10 phút mới

// che dữ liệu
ok(ctx._luckyMaskPhone_('0966238929') === '0966238***', 'che SĐT: 0966238929 → 0966238***');
ok(ctx._luckyMaskCode_('T12-K7M2QX') === 'T12-K*****', 'che mã: T12-K7M2QX → T12-K*****');
ok(ctx._luckyMaskName_('Nguyễn Thu Hà') === 'N. T. Hà' && ctx._luckyMaskName_('Lan') === 'L***' && ctx._luckyMaskName_('  ') === 'Khách', 'che tên: N. T. Hà / L*** / Khách');

// tra theo SĐT
reset();
let r = pub({ phone: '0966 238 929' });
ok(r.ok && r.n === 4 && r.active === 2 && r.codes.length === 4, 'tra đúng SĐT: 4 mã (2 active)');
ok(r.codes.some(c => c.code === 'T12-K7M2QX' && c.status === 'active') && r.codes.some(c => c.code === 'T12-CHOXYZ' && c.status === 'cho') && r.codes.some(c => c.status === 'huy'), 'trả mã đầy đủ + trạng thái cho/active/huy cho chính khách');
ok(!JSON.stringify(r).includes('Nguyễn') && !JSON.stringify(r).includes('0966238929') && !JSON.stringify(r).includes('Hoa'), 'kết quả tra SĐT không lộ tên/SĐT/sale');
ok(pub({ phone: '84966238929' }).n === 4, 'SĐT dạng 84… khớp');
ok(pub({ phone: '0911222333' }).n === 1 && pub({ phone: '0900000000' }).n === 0, 'SĐT khác chỉ thấy mã của mình; SĐT không có → n=0');
ok(pub({ phone: '09662389' }).code === 'BAD' && pub({ phone: '' }).code === 'BAD' && pub({}).code === 'BAD', 'SĐT <9 số / trống / thiếu → BAD');
r = pub({ phone: '096623892' }); ok(r.ok && r.n === 0, 'đủ 9 số nhưng khớp một phần với SĐT khác (096623892 vs 0966238929) → KHÔNG trả mã của SĐT dài hơn');
r = pub({ phone: '0977888999' }); ok(r.n === 1 && r.active === 0, 'khách chỉ có mã chờ vẫn tra được (active=0)');
ok(JSON.stringify(pub({ phone: 'abc' })).indexOf('stack') < 0 && pub({ phone: 'abc' }).error === 'Yeu cau khong hop le.', 'lỗi chỉ trả câu chung');

// danh sách
reset(); reads = 0;
r = pub({ list: '1' });
const txt = JSON.stringify(r);
ok(r.ok && r.total === 3 && r.totalCodes === 4, 'danh sách: 3 khách, 4 mã active');
ok(!/T12-CHOXYZ|T12-HUYQRS|T12-ONLYCH|T12-C|T12-H|T12-O/.test(txt) && !txt.includes('Trần'), 'danh sách KHÔNG có mã cho/huy, khách chỉ có mã chờ không xuất hiện');
const a = r.items.find(i => i.phone === '0966238***');
ok(a && a.name === 'N. T. Hà' && a.codes.join() === 'T12-K*****,T12-A*****', 'khách chính: tên rút gọn, SĐT che, mã che');
ok(!txt.includes('0966238929') && !txt.includes('Nguyễn') && !txt.includes('K7M2QX') && !txt.includes('AB3DEF') && !txt.includes('LAN234') && !txt.includes('0911222333'), 'không lộ SĐT/tên/mã đầy đủ ở bất kỳ chỗ nào');
ok(reads === 1, 'lần 1 đọc sheet 1 lần'); pub({ list: '1' }); pub({ list: '1' }); ok(reads === 1, 'lần sau lấy từ cache, không đọc sheet');
let big = []; for (let i = 0; i < 1005; i++) big.push(mk('T12-' + String(100000 + i), '09' + String(10000000 + i), 'K' + i, 'active'));
const keep = data; data = big; reset(); r = pub({ list: '1' }); ok(r.items.length === 1000 && r.truncated === true && r.total === 1005, 'cắt tối đa 1000 khách, báo truncated'); data = keep;

// giới hạn tần suất
reset(); let res = [];
for (let i = 0; i < 25; i++) res.push(pub({ phone: '0966238929' }));
ok(res.slice(0, 20).every(x => x.ok) && res.slice(20).every(x => x.code === 'LIMIT'), '20 lượt đầu OK, từ lượt 21 → LIMIT');
ok(pub({ phone: '0911222333' }).code === 'LIMIT', 'khoá chung: đổi SĐT khác vẫn bị LIMIT');
ok(pub({ list: '1' }).ok, 'danh sách (đọc cache) không bị tính vào giới hạn');
NOW += 600000; ok(pub({ phone: '0966238929' }).ok, 'sang cửa sổ 10 phút mới → tra lại được');
reset(); const bad = []; for (let i = 0; i < 30; i++) bad.push(pub({ phone: '123' }).code); ok(bad.every(c => c === 'BAD') && pub({ phone: '0966238929' }).ok, 'yêu cầu sai định dạng không tiêu hao hạn mức');
reset(); cacheBroken = true; ok(pub({ phone: '0966238929' }).code === 'LIMIT', 'cache lỗi → từ chối (an toàn)'); cacheBroken = false;

// không ghi, không tạo sheet
reset(); sheetExists = false; r = pub({ phone: '0966238929' }); ok(r.ok && r.n === 0, 'chưa có sheet → n=0, không lỗi'); r = pub({ list: '1' }); ok(r.ok && r.total === 0, 'chưa có sheet → danh sách rỗng');
ok(inserts === 0 && writes === 0, 'không tạo sheet, không ghi gì'); sheetExists = true;

// route doGet không token, và không dính cổng quyền
reset(); const g = J(ctx.doGet({ parameter: { action: 'luckyPublic', phone: '0911222333' } }));
ok(g.ok && g.n === 1, 'doGet?action=luckyPublic chạy KHÔNG cần token');
ok(J(ctx.doGet({ parameter: { action: 'luckyPublic', list: '1' } })).ok, 'doGet list=1 không cần token');
ok(ctx.LUCKY_PUBLIC_GET_ACTIONS_.luckyPublic === 1 && !ctx.LUCKY_POST_ACTIONS_.luckyPublic, 'luckyPublic là action GET, không lọt vào POST tạo mã');

// ── B7c: mã đã bốc TRÚNG (`trung`) — khách phải thấy mã của mình, danh sách khách vẫn giữ mã (đã che)
{ const keep = data.slice();
  data = keep.concat([mk('T12-WINAAA', '0966238929', 'Nguyễn Thu Hà', 'trung'), mk('T12-WINBBB', '0955000111', 'Phạm Mai', 'trung'), mk('T12-ACTBBB', '0955000111', 'Phạm Mai', 'active')]);
  reset();
  let t = pub({ phone: '0966238929' });
  ok(t.ok && t.n === 5 && t.active === 2 && t.won === 1, 'tra SĐT: mã trúng CÓ trong kết quả (n=5, active=2, won=1): ' + JSON.stringify({ n: t.n, a: t.active, w: t.won }));
  ok(t.codes.some(c => c.code === 'T12-WINAAA' && c.status === 'trung'), 'mã trúng trả kèm status trung');
  ok(!JSON.stringify(t).includes('Nguyễn') && !JSON.stringify(t).includes('Hoa'), 'có mã trúng vẫn không lộ tên/sale');
  t = pub({ phone: '0955000111' }); ok(t.n === 2 && t.active === 1 && t.won === 1, 'khách có 1 active + 1 trúng: n=2, won=1');
  t = pub({ phone: '0911222333' }); ok(t.won === 0, 'khách không trúng → won=0');
  reset(); const L = pub({ list: '1' }), lt = JSON.stringify(L);
  ok(L.total === 4 && L.totalCodes === 7, 'danh sách: 4 khách / 7 mã (mã trúng vẫn nằm trong danh sách): ' + L.total + '/' + L.totalCodes);
  ok(lt.includes('T12-W*****') && !lt.includes('T12-WINAAA') && !lt.includes('trung'), 'mã trúng trong danh sách đã che + KHÔNG đánh dấu trúng công khai');
  data = keep; reset();
}

console.log(fails ? '\n' + fails + ' FAILED' : '\nALL LUCKY-PUBLIC TESTS PASSED'); process.exit(fails ? 1 : 0);

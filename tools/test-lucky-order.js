#!/usr/bin/env node
// Test (Duyên 2026-12-19): ghép lô mã ↔ đơn POS theo THỨ TỰ: lô base 1 ↔ POS 1, lô Quản lý duyệt thêm ↔ POS kế tiếp; POS gộp đơn đủ hạn mức thì dùng chung; không có thêm POS thì giữ cho. luckyMatch_ (hàm thuần).
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(),
  DocumentApp: svc(), ContentService: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', process.env.GAS_SRC || 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
vm.runInContext("getSetting_ = function(k){ return null; }; _BIZ_RULES_MEMO_ = null;", ctx);
const J = o => JSON.parse(JSON.stringify(o));
const match = (b, o, opts) => J(vm.runInContext('luckyMatch_', ctx)(J(b), J(o), opts || {}));
const addWd = (d, n) => vm.runInContext('_luckyAddWorkDays_', ctx)(d, n);
const L = (name, qty) => ({ name, qty: qty == null ? 1 : qty, code: '' });
const C5 = [L('Vòng tay chuỗi 5')];      // 3 ma
const NHAN = [L('Nhẫn bạc')];            // 1 ma
const PH = '0912345678';
const batch = (id, date, n, o) => Object.assign({ batchId: id, phone: PH, orderDate: date, codes: Array.from({ length: n }, (_, i) => ({ code: id + '-' + (i + 1), idx: i + 1, status: 'cho', posOrderId: '' })) }, o || {});
const order = (id, date, lines, o) => Object.assign({ id, phone: PH, date, status: 'Đã giao', lines }, o || {});
const by = ch => { const m = {}; ch.forEach(c => { m[c.code] = c; }); return m; };
// ap dung thay doi len lo (mo phong ghi sheet) de thu idempotent
const apply = (bs, ch) => { const m = by(ch); return J(bs).map(b => { b.codes.forEach(c => { if (m[c.code]) { c.status = m[c.code].status; c.posOrderId = m[c.code].posOrderId; } }); return b; }); };const eq2 = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : '  → ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)));

const cmp = (a, b) => vm.runInContext('_luckyIdCmp_', ctx)(a, b);
const sum = ch => ch.map(c => c.code + '→' + (c.status === 'active' ? c.posOrderId : c.status)).join(' ');
const D = '2026-12-16';   // T4; hạn = T5 17/12
// 0) so sánh mã đơn
ok(cmp('POS-R9', 'POS-R10') < 0 && cmp('POS-R10', 'POS-R9') > 0 && cmp('M999', 'M1000') < 0 && cmp('M1001', 'M1001') === 0 && cmp('A5', 'B1') < 0 && cmp('abc', 'abd') < 0, '_luckyIdCmp_: so theo SỐ ở cuối (R9 < R10, M999 < M1000), khác tiền tố/không số → so chuỗi');
// A) 2 lô cùng SĐT+ngày, 2 đơn POS riêng → lô 1 ↔ POS 1, lô 2 ↔ POS 2 (dù POS 1 còn hạn mức dư)
let bs = [batch('LB1', D, 1), batch('LB2', D, 1)], os = [order('M1001', D, C5), order('M1002', D, NHAN)];
let ch = match(bs, os, { todayYmd: D }); eq2(ch.map(c => c.code + '>' + c.posOrderId), ['LB1-1>M1001', 'LB2-1>M1002'], 'A) lô 1 → POS 1, lô duyệt thêm → POS kế tiếp (không chiếm hạn mức dư của POS 1)');
ok(match(apply(bs, ch), os, { todayYmd: D }).length === 0, 'A) chạy lại → không đổi (idempotent)');
// B) chỉ có đúng 1 đơn POS (hạn mức 1) → lô duyệt thêm KHÔNG kích hoạt; hết hạn thì huy
os = [order('M1001', D, NHAN)]; ch = match(bs, os, { todayYmd: D });
eq2(ch.map(c => c.code + '>' + c.posOrderId), ['LB1-1>M1001'], 'B) 1 đơn POS hạn mức 1: lô 1 active, lô duyệt thêm vẫn `cho` (chưa có đơn POS khác)');
const after = apply(bs, ch); ch = match(after, os, { todayYmd: '2026-12-18' }); eq2(ch.map(c => c.code + ':' + c.status), ['LB2-1:huy'], 'B) hết hạn mà vẫn không có đơn POS khác → lô duyệt thêm huy (quá hạn)');
// C) POS gộp đơn: 1 đơn POS có hạn mức đủ cho cả 2 lô base → cả 2 lô cùng active trên đơn gộp
bs = [batch('LB1', D, 1), batch('LB2', D, 3)]; os = [order('M2001', D, NHAN.concat(C5))];
ch = match(bs, os, { todayYmd: D }); ok(ch.length === 4 && ch.every(c => c.status === 'active' && c.posOrderId === 'M2001'), 'C) POS gộp (nhẫn + vòng chuỗi 5 = 4 mã) có đủ mã của 2 đơn base → cả 4 mã active trên đơn gộp: ' + sum(ch));
// C2) POS gộp nhưng hạn mức chỉ đủ một phần
os = [order('M2001', D, NHAN.concat(NHAN))]; ch = match([batch('LB1', D, 1), batch('LB2', D, 2)], os, { todayYmd: D });
eq2(ch.map(c => c.code + '>' + c.posOrderId), ['LB1-1>M2001', 'LB2-1>M2001'], 'C2) POS gộp hạn mức 2: lô 1 (1 mã) + 1 mã của lô 2 active, mã còn lại `cho`');
// D) thứ tự đơn POS theo số thật: R9 trước R10
bs = [batch('LB1', D, 1), batch('LB2', D, 1)]; os = [order('POS-R10', D, NHAN), order('POS-R9', D, NHAN)];
ch = match(bs, os, { todayYmd: D }); eq2(ch.map(c => c.code + '>' + c.posOrderId), ['LB1-1>POS-R9', 'LB2-1>POS-R10'], 'D) POS-R9 là đơn thứ 1, POS-R10 là đơn thứ 2 (không sắp theo chuỗi)');
// E) 3 lô, chỉ 2 đơn POS (đều hạn mức 1) → lô 3 ở lại cho
bs = [batch('LB1', D, 1), batch('LB2', D, 1), batch('LB3', D, 1)]; os = [order('M1', D, NHAN), order('M2', D, NHAN)];
ch = match(bs, os, { todayYmd: D }); eq2(ch.map(c => c.code + '>' + c.posOrderId), ['LB1-1>M1', 'LB2-1>M2'], 'E) 3 lô / 2 đơn POS: lô 3 chờ đơn POS thứ 3');
os.push(order('M3', D, NHAN)); ch = match(apply(bs, ch), os, { todayYmd: D }); eq2(ch.map(c => c.code + '>' + c.posOrderId), ['LB3-1>M3'], 'E) đơn POS thứ 3 lên → lô 3 active vào M3');
// F) lô khác ngày / khác SĐT không tính thứ tự chung
bs = [batch('LB1', D, 1), batch('LB2', '2026-12-17', 1), batch('LB3', D, 1, { phone: '0988111222' })]; os = [order('M1', D, NHAN), order('M2', '2026-12-17', NHAN), order('M3', D, NHAN, { phone: '0988111222' })];
ch = match(bs, os, { todayYmd: '2026-12-17' }); eq2(ch.map(c => c.code + '>' + c.posOrderId).sort(), ['LB1-1>M1', 'LB2-1>M2', 'LB3-1>M3'], 'F) lô khác ngày / khác SĐT đều là "lô đầu" của mình → đơn đầu tiên của mình');
// F2) thứ hạng tính riêng theo (SĐT, ngày): lô ngày 17 là lô ĐẦU của ngày 17 → đơn POS đầu tiên của ngày 17
ch = match([batch('LB1', D, 1), batch('LB2', '2026-12-17', 1)], [order('M1', D, NHAN), order('M2', '2026-12-17', NHAN), order('M3', '2026-12-17', NHAN)], { todayYmd: '2026-12-17' });
eq2(ch.map(c => c.code + '>' + c.posOrderId), ['LB1-1>M1', 'LB2-1>M2'], 'F2) lô khác ngày không đẩy thứ hạng: lô đầu của ngày 17 → M2 (không phải M3)');
ch = match([batch('LB1', D, 1), batch('LB3', D, 1, { phone: '0988111222' })], [order('M1', D, NHAN), order('M3', D, NHAN, { phone: '0988111222' }), order('M4', D, NHAN, { phone: '0988111222' })], { todayYmd: D });
eq2(ch.map(c => c.code + '>' + c.posOrderId), ['LB1-1>M1', 'LB3-1>M3'], 'F2) lô khác SĐT không đẩy thứ hạng: lô đầu của khách B → đơn đầu của khách B (M3, không phải M4)');
// G) đơn POS thứ 2 bị hủy → lô 2 không chiếm đơn hủy
bs = [batch('LB1', D, 1), batch('LB2', D, 1)]; os = [order('M1', D, C5), order('M2', D, NHAN, { status: 'Hủy đơn' })];
ch = match(bs, os, { todayYmd: D }); eq2(ch.map(c => c.code + '>' + c.posOrderId), ['LB1-1>M1', 'LB2-1>M1'], 'G) POS 2 bị hủy → lô 2 dùng hạn mức dư của POS gộp 1 (không gắn vào đơn hủy)');
os = [order('M1', D, NHAN), order('M2', D, NHAN, { status: 'Hủy đơn' })]; ch = match(bs, os, { todayYmd: D }); eq2(ch.map(c => c.code + '>' + c.posOrderId), ['LB1-1>M1'], 'G) POS 2 bị hủy, POS 1 hết hạn mức → lô 2 giữ `cho`');
// H) lô 1 đã huy/hết, lô 2 vẫn tính là lô thứ 2 (thứ hạng không đổi theo trạng thái)
bs = [batch('LB1', D, 1), batch('LB2', D, 1)]; bs[0].codes[0].status = 'huy'; os = [order('M1', D, C5), order('M2', D, NHAN)];
ch = match(bs, os, { todayYmd: D }); eq2(ch.map(c => c.code + '>' + c.posOrderId), ['LB2-1>M2'], 'H) lô 1 đã huy: lô 2 vẫn là lô thứ 2 → POS thứ 2 (thứ hạng không đổi theo trạng thái mã)');
// I) 1 lô duy nhất: hành vi cũ không đổi (đơn sớm nhất còn hạn mức, tràn sang đơn sau)
ch = match([batch('LB1', D, 4)], [order('M1', D, C5), order('M2', D, NHAN)], { todayYmd: D }); eq2(ch.map(c => c.code + '>' + c.posOrderId), ['LB1-1>M1', 'LB1-2>M1', 'LB1-3>M1', 'LB1-4>M2'], 'I) 1 lô 4 mã: 3 mã vào POS 1, mã thứ 4 tràn sang POS 2 (như cũ)');
// J) không sửa đầu vào
const b0 = J([batch('LB1', D, 1), batch('LB2', D, 1)]), o0 = J([order('M1', D, C5), order('M2', D, NHAN)]), s0 = JSON.stringify([b0, o0]); vm.runInContext('luckyMatch_', ctx)(b0, o0, { todayYmd: D }); ok(JSON.stringify([b0, o0]) === s0, 'J) không sửa dữ liệu đầu vào');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL LUCKY-ORDER TESTS PASSED'); process.exit(fails ? 1 : 0);

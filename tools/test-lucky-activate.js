#!/usr/bin/env node
// Test MA BOC THAM B3b: luckyActivateRun_ (đọc "Mã bốc thăm" + sheet pos → luckyMatch_ → ghi lại), gắn vào tick POS, action luckyList / luckyActivateNow.
// Chạy: node tools/test-lucky-activate.js -> "ALL LUCKY-ACTIVATE TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
function mkSheet(maxCols) {
  return { rows: [], writes: 0, getLastRow() { return this.rows.length; }, getMaxColumns() { return maxCols || 30; }, getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.length), 0); },
    appendRow(r) { this.rows.push(r.slice()); },
    getRange(r, c, nr, nc) { const s = this; return {
      getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const x = s.rows[r - 1 + i] || [], row = []; for (let j = 0; j < nc; j++) row.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); o.push(row); } return o; },
      setValues: v => { s.writes++; for (let i = 0; i < v.length; i++) { s.rows[r - 1 + i] = s.rows[r - 1 + i] || []; for (let j = 0; j < v[i].length; j++) s.rows[r - 1 + i][c - 1 + j] = v[i][j]; } },
      setNumberFormat() { return this; } }; } };
}
const crm = {}, dt = {};
const crmSS = { getSheetByName: n => crm[n] || null, insertSheet: n => (crm[n] = mkSheet()) }, dtSS = { getSheetByName: n => dt[n] || null };
const USERS = { s1: { role: 'sale', username: 'hoa', name: 'Hoa' }, ad: { role: 'admin', username: 'duyen', name: 'Duyên' } };
let lockOk = true, held = 0; const settings = {}; const props = {};
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, RegExp, Error, Logger: { log() {} },
  LockService: { getScriptLock: () => ({ waitLock() { if (!lockOk) throw new Error('timeout'); held++; }, releaseLock() { held--; }, tryLock: () => true }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty(k, v) { props[k] = v; }, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
  Utilities: { getUuid: () => 'x', formatDate: () => '261215120000' }, SpreadsheetApp: { openById: () => crmSS } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
ctx._sessUser_ = t => USERS[t] || null; ctx.getCrmSS_ = () => crmSS; ctx.getDTSS_ = () => dtSS; ctx._extKeyWho_ = () => '';
ctx.getSetting_ = k => (k in settings ? settings[k] : null);
const J = o => JSON.parse(o.getContent()), H = ctx.LUCKY_HEADERS_, LS = 'Mã bốc thăm';
// ---- dữ liệu mẫu ----
function resetLucky() { crm[LS] = mkSheet(); crm[LS].rows.push(H.slice()); }
function addCode(code, phone, date, batch, idx, status, pos) { crm[LS].rows.push([code, phone, '', 'Hoa', date, batch, idx, '2026-12-15T01:00:00.000Z', 'Hoa', status || 'cho', pos || '', '', date.slice(0, 7), '']); }
function resetPos(rows) { dt.pos = mkSheet(); dt.pos.rows.push(new Array(20).fill('h')); (rows || []).forEach(r => dt.pos.rows.push(r)); }
// dòng pos: A STT, B ngày 'dd/MM/yyyy HH:mm', E SĐT, I tên SP, J mã SP, K SL, O trạng thái, T mã đơn
function posRow(id, phone, ddmmyyyy, names, codes, qtys, status) { const r = new Array(20).fill(''); r[1] = ddmmyyyy + ' 10:00'; r[4] = phone; r[8] = names; r[9] = codes; r[10] = qtys; r[14] = status || 'Đã xác nhận'; r[19] = id; return r; }
const cell = (batch, code, col) => crm[LS].rows.find(r => r[0] === code)[col];
const NOW = new Date('2026-12-15T03:00:00Z');   // 15/12 10:00 giờ VN → hôm qua = 14/12

// ---- 1) hàm thuần: đọc dòng ----
let pv = ctx._luckyPosOrdersFromRows_([posRow('M1', '84966238929', '15/12/2026', 'Nhẫn bạc, Lắc tay', 'NB1; LT1', '2, 1'), posRow('', '0966238929', '15/12/2026', 'x', 'x', '1'), posRow('M3', '', '15/12/2026', 'x', 'x', '1'), posRow('M4', '0966238929', 'abc', 'x', 'x', '1')]);
ok(pv.length === 1 && pv[0].id === 'M1' && pv[0].phone === '0966238929' && pv[0].date === '2026-12-15', 'đọc dòng pos: chuẩn hoá SĐT 84→0, ngày dd/MM/yyyy→yyyy-MM-dd; bỏ dòng thiếu mã đơn/SĐT/ngày');
ok(pv[0].lines.length === 2 && pv[0].lines[0].qty === 2 && pv[0].lines[0].name === 'Nhẫn bạc' && pv[0].lines[0].code === 'NB1' && pv[0].lines[1].code === 'LT1', 'tách dòng sản phẩm: tên (,), mã (;), số lượng (,)');
pv = ctx._luckyPosOrdersFromRows_([Object.assign(posRow('M2', '0911111111', '15/12/2026', 'Nhẫn', 'N', '1'), { 1: new Date(Date.UTC(2026, 11, 14, 17, 30)) })]);
ok(pv[0].date === '2026-12-15', 'ô ngày kiểu Date (00:30 VN) → đúng ngày VN');
let bv = ctx._luckyBatchesFromRows_([['A1', '0966238929', '', '', '2026-12-15', 'LB1', 1, '', '', 'cho', '', '', '', ''], ['A2', '0966238929', '', '', '2026-12-15', 'LB1', 2, '', '', 'huy', '', '', '', ''], ['A3', '0966238929', '', '', '2026-12-15', 'LB1', 3, '', '', 'active', 'M1', '', '', '']]);
ok(bv.batches.length === 1 && bv.batches[0].codes.length === 2 && bv.rowOf.A3 === 2 && bv.rowOf.A2 === undefined, 'đọc lô: chỉ lấy mã cho/active, gom theo batchId, nhớ chỉ số dòng');

// ---- 2) chạy thật: kích hoạt ----
resetLucky(); addCode('T12-AAA111', '0966238929', '2026-12-15', 'LB1', 1); addCode('T12-AAA222', '0966238929', '2026-12-15', 'LB1', 2); addCode('T12-AAA333', '0966238929', '2026-12-15', 'LB1', 3);
resetPos([posRow('M100', '0966238929', '15/12/2026', 'Nhẫn bạc', 'NB1', '2'), posRow('M101', '0911111111', '15/12/2026', 'Nhẫn bạc', 'NB1', '5')]);
let r = ctx.luckyActivateRun_({ now: NOW });
ok(r.ok && r.changed === 2 && r.active === 2 && r.huy === 0, 'đơn 2 nhẫn → 2 mã active, mã còn lại giữ cho: ' + JSON.stringify(r));
ok(cell(0, 'T12-AAA111', 9) === 'active' && cell(0, 'T12-AAA111', 10) === 'M100' && cell(0, 'T12-AAA222', 9) === 'active' && cell(0, 'T12-AAA333', 9) === 'cho' && cell(0, 'T12-AAA333', 10) === '', 'ghi đúng cột status/posOrderId, mã dư vẫn cho');
ok(cell(0, 'T12-AAA111', 11) === NOW.toISOString() && /M100/.test(cell(0, 'T12-AAA111', 13)) && cell(0, 'T12-AAA333', 11) === '', 'activatedAt ghi cho mã active, note ghi đơn khớp, mã cho không đụng');
ok(held === 0, 'nhả khoá sau khi chạy');
const snap = JSON.stringify(crm[LS].rows), w0 = crm[LS].writes;
r = ctx.luckyActivateRun_({ now: NOW }); ok(r.ok && r.changed === 0 && JSON.stringify(crm[LS].rows) === snap && crm[LS].writes === w0, 'chạy lại: 0 thay đổi, không ghi gì (idempotent)');
// thêm đơn thứ 2 cùng khách ngày hôm sau → mã dư được kích hoạt
dt.pos.rows.push(posRow('M102', '0966238929', '16/12/2026', 'Lắc tay', 'LT1', '1'));
r = ctx.luckyActivateRun_({ now: NOW }); ok(r.changed === 1 && cell(0, 'T12-AAA333', 9) === 'active' && cell(0, 'T12-AAA333', 10) === 'M102', 'đơn hôm sau (trong hạn) kích hoạt nốt mã dư');

// ---- 3) an toàn: pos trống / thiếu → không huy ----
resetLucky(); addCode('T12-OLD111', '0966238929', '2026-12-01', 'LB9', 1);
dt.pos = undefined; r = ctx.luckyActivateRun_({ now: NOW }); ok(r.ok && r.skipped === 'no-pos' && cell(0, 'T12-OLD111', 9) === 'cho', 'chưa có sheet pos → bỏ qua, KHÔNG huy mã quá hạn');
resetPos([]); r = ctx.luckyActivateRun_({ now: NOW }); ok(r.skipped === 'no-pos' && cell(0, 'T12-OLD111', 9) === 'cho', 'sheet pos rỗng → bỏ qua, không huy');
dt.pos = mkSheet(10); dt.pos.rows.push(new Array(10).fill('h'), new Array(10).fill('x')); r = ctx.luckyActivateRun_({ now: NOW }); ok(r.skipped === 'no-pos' && cell(0, 'T12-OLD111', 9) === 'cho', 'sheet pos thiếu cột T → bỏ qua, không huy');
resetLucky(); resetPos([posRow('M1', '0911111111', '15/12/2026', 'Nhẫn', 'N', '1')]); r = ctx.luckyActivateRun_({ now: NOW }); ok(r.skipped === 'no-codes', 'sheet mã chỉ có tiêu đề → no-codes');
resetLucky(); addCode('T12-HUY111', '0966238929', '2026-12-01', 'LB8', 1, 'huy'); r = ctx.luckyActivateRun_({ now: NOW }); ok(r.skipped === 'no-open-codes', 'chỉ có mã huy → không đọc pos');

// ---- 4) hết hạn: đệm 1 ngày ----
resetLucky(); addCode('T12-EXP111', '0966238929', '2026-12-10', 'LB2', 1);   // T5 10/12, grace 1 → hạn 11/12
resetPos([posRow('M5', '0911111111', '11/12/2026', 'Nhẫn', 'N', '1')]);
r = ctx.luckyActivateRun_({ now: new Date('2026-12-11T17:30:00Z') });   // 12/12 00:30 VN → hôm qua = 11/12, chưa quá hạn
ok(cell(0, 'T12-EXP111', 9) === 'cho', 'vừa qua nửa đêm sau ngày cuối hạn: CHƯA huy (đơn tối cuối hạn có thể chưa về pos)');
r = ctx.luckyActivateRun_({ now: new Date('2026-12-12T03:00:00Z') });   // 12/12 10:00 VN → hôm qua = 11/12... vẫn chưa
ok(cell(0, 'T12-EXP111', 9) === 'cho', 'sáng ngày hôm sau hạn vẫn chưa huy');
r = ctx.luckyActivateRun_({ now: new Date('2026-12-13T03:00:00Z') });
ok(r.huy === 1 && cell(0, 'T12-EXP111', 9) === 'huy' && /qua han/.test(cell(0, 'T12-EXP111', 13)) && cell(0, 'T12-EXP111', 10) === '', 'qua hạn 1 ngày đệm và không có đơn khớp → huy kèm lý do');
r = ctx.luckyActivateRun_({ now: new Date('2026-12-14T03:00:00Z') }); ok(r.skipped === 'no-open-codes', 'mã huy không bị đổi lại');

// ---- 5) đơn bị hủy sau khi đã active ----
resetLucky(); addCode('T12-CAN111', '0966238929', '2026-12-15', 'LB3', 1, 'active', 'M200'); crm[LS].rows[1][11] = '2026-12-15T02:00:00.000Z'; crm[LS].rows[1][13] = 'khop don POS M200';
resetPos([posRow('M200', '0966238929', '15/12/2026', 'Nhẫn', 'N', '1', 'Hủy đơn')]);
r = ctx.luckyActivateRun_({ now: NOW }); ok(r.huy === 1 && cell(0, 'T12-CAN111', 9) === 'huy' && cell(0, 'T12-CAN111', 10) === 'M200' && cell(0, 'T12-CAN111', 11) === '2026-12-15T02:00:00.000Z', 'đơn bị hủy → mã active chuyển huy, giữ posOrderId + activatedAt cũ');
ok(cell(0, 'T12-CAN111', 13) === 'khop don POS M200 | don POS M200 bi huy/hoan', 'note nối thêm lý do, không mất note cũ');
resetPos([]); crm[LS].rows[1][9] = 'active'; resetPos([posRow('M999', '0911111111', '15/12/2026', 'Nhẫn', 'N', '1')]);
r = ctx.luckyActivateRun_({ now: NOW }); ok(r.changed === 0 && cell(0, 'T12-CAN111', 9) === 'active', 'đơn gắn mã không còn trong vùng đọc → KHÔNG đụng mã');

// ---- 6) chỉ đọc đuôi sheet pos ----
resetLucky(); addCode('T12-TAIL01', '0966238929', '2026-12-05', 'LB4', 1); addCode('T12-NEW001', '0966238929', '2026-12-15', 'LB5', 1);
resetPos([posRow('M1', '0911111111', '05/12/2026', 'Nhẫn', 'N', '1'), posRow('M2', '0911111111', '10/12/2026', 'Nhẫn', 'N', '1'), posRow('M3', '0911111111', '14/12/2026', 'Nhẫn', 'N', '1'), posRow('M4', '0966238929', '15/12/2026', 'Nhẫn', 'N', '1')]);
const tail0 = ctx.LUCKY_POS_TAIL_; ctx.LUCKY_POS_TAIL_ = 2;
r = ctx.luckyActivateRun_({ now: NOW });
ok(cell(0, 'T12-TAIL01', 9) === 'cho', 'lô cũ hơn vùng đọc đuôi pos → bỏ qua (không huy oan dù đã quá hạn)');
ok(cell(0, 'T12-NEW001', 9) === 'active' && cell(0, 'T12-NEW001', 10) === 'M4', 'lô mới nằm trong vùng đọc vẫn được xử lý');
ctx.LUCKY_POS_TAIL_ = tail0;
r = ctx.luckyActivateRun_({ now: NOW }); ok(cell(0, 'T12-TAIL01', 9) === 'huy', 'đọc đủ sheet pos → lô cũ quá hạn bị huy');

// ---- 7) khoá ----
resetLucky(); addCode('T12-LCK001', '0966238929', '2026-12-15', 'LB6', 1); resetPos([posRow('M1', '0966238929', '15/12/2026', 'Nhẫn', 'N', '1')]);
lockOk = false; r = ctx.luckyActivateRun_({ now: NOW }); ok(r.ok === false && r.busy === true && cell(0, 'T12-LCK001', 9) === 'cho', 'không lấy được khoá → busy, không ghi'); lockOk = true;
const gd = ctx.getDTSS_; ctx.getDTSS_ = () => { throw new Error('boom'); }; let thrown = false; try { ctx.luckyActivateRun_({ now: NOW }); } catch (e) { thrown = true; } ok(thrown && held === 0, 'lỗi giữa chừng → vẫn nhả khoá'); ctx.getDTSS_ = gd;
// settings: luckyGraceDays, luckyRules
resetLucky(); addCode('T12-GRC001', '0966238929', '2026-12-11', 'LB7', 1);   // T6 11/12
resetPos([posRow('M1', '0966238929', '15/12/2026', 'Nhẫn', 'N', '1')]);   // T2 15/12
r = ctx.luckyActivateRun_({ now: NOW }); ok(cell(0, 'T12-GRC001', 9) !== 'active', 'grace mặc định 1: T6 11/12 → hạn T2 14/12, đơn T3 15/12 KHÔNG khớp');
settings.luckyGraceDays = '2'; r = ctx.luckyActivateRun_({ now: NOW }); ok(cell(0, 'T12-GRC001', 9) === 'active', 'Settings luckyGraceDays=2 → hạn T3 15/12, đơn khớp'); delete settings.luckyGraceDays;
resetLucky(); addCode('T12-RUL001', '0966238929', '2026-12-15', 'LB7', 1); addCode('T12-RUL002', '0966238929', '2026-12-15', 'LB7', 2); resetPos([posRow('M1', '0966238929', '15/12/2026', 'Nhẫn', 'N', '2')]);
settings.luckyRules = JSON.stringify({ maxPerOrder: 1 }); r = ctx.luckyActivateRun_({ now: NOW }); ok(r.active === 1, 'Settings luckyRules maxPerOrder=1 → chỉ 1 mã/đơn'); delete settings.luckyRules;

// ---- 8) gắn vào tick POS ----
function tickEnv(sync, lucky) {
  Object.keys(props).forEach(k => delete props[k]); props.POS_BACKFILL_NGUON = 'done'; props.POS_SYNC_LAST = '1';
  ctx._posSyncCore_ = () => sync; ctx._posSourceCfg_ = () => ({ on: false, from: '2026-12-01' }); let calls = 0;
  ctx.luckyActivateRun_ = real => { calls++; return lucky(real); }; return () => calls;
}
const realRun = ctx.luckyActivateRun_;
let calls = tickEnv({ ok: true, mode: 'inc', fetched: 3, partial: false, written: { appended: 1, updated: 0 } }, () => ({ ok: true, changed: 2 }));
let lg = ctx._posDongBoTickRun_({}); ok(calls() === 1 && lg.ok && lg.lucky.ok && lg.lucky.changed === 2 && JSON.parse(props.POS_SYNC_TICK).lucky.changed === 2, 'đồng bộ POS ok → chạy kích hoạt mã, ghi kết quả vào log tick');
calls = tickEnv({ ok: true, mode: 'inc', fetched: 3, partial: false, written: { appended: 1, updated: 0 } }, () => { throw new Error('lucky boom'); });
lg = ctx._posDongBoTickRun_({}); ok(lg.ok === true && lg.lucky.ok === false && /lucky boom/.test(lg.lucky.error) && JSON.parse(props.POS_SYNC_TICK).ok === true, 'lỗi mã bốc thăm KHÔNG làm hỏng tick POS (log.ok vẫn true, tick vẫn lưu)');
calls = tickEnv({ ok: false, error: 'POS loi' }, () => ({ ok: true })); lg = ctx._posDongBoTickRun_({}); ok(calls() === 0 && lg.ok === false && !lg.lucky, 'đồng bộ POS lỗi → KHÔNG chạy kích hoạt (tránh huy oan khi chưa có đơn mới)');
calls = tickEnv({ ok: true, mode: 'inc', fetched: 3, partial: true, written: { appended: 1, updated: 0 } }, () => ({ ok: true })); lg = ctx._posDongBoTickRun_({}); ok(calls() === 0, 'đồng bộ POS dở dang (partial) → không chạy kích hoạt');
calls = tickEnv({ ok: true, mode: 'inc', fetched: 0, partial: false, written: { appended: 0, updated: 0 } }, () => ({ ok: true, changed: 0, skipped: 'no-pos' })); lg = ctx._posDongBoTickRun_({}); ok(lg.lucky.skipped === 'no-pos', 'log tick ghi lý do bỏ qua');
ctx.luckyActivateRun_ = realRun;

// ---- 9) luckyList ----
resetLucky(); addCode('T12-L00001', '0966238929', '2026-12-15', 'LB1', 1, 'active', 'M1'); addCode('T12-L00002', '0966238929', '2026-12-15', 'LB1', 2); addCode('T11-L00003', '0911111111', '2026-11-30', 'LB0', 1, 'huy');
const L = q => J(ctx.luckyList_(q));
ok(L({}).code === 'AUTH' && L({ token: 'zzz' }).code === 'AUTH', 'luckyList cần đăng nhập');
r = L({ token: 's1' }); ok(r.ok && r.total === 3 && r.rows[0].code === 'T11-L00003' && r.counts.active === 1 && r.counts.cho === 1 && r.counts.huy === 1 && r.isAdmin === false, 'sale xem được tất cả, đếm theo trạng thái (dòng mới nhất trước), isAdmin=false');
ok(L({ token: 'ad' }).isAdmin === true, 'admin: isAdmin=true');
ok(L({ token: 's1', month: '2026-12' }).total === 2 && L({ token: 's1', month: '2026-11' }).total === 1 && L({ token: 's1', month: 'abc' }).total === 3, 'lọc theo tháng (tháng sai định dạng → bỏ lọc)');
ok(L({ token: 's1', phone: '84911111111' }).total === 1 && L({ token: 's1', status: 'ACTIVE' }).total === 1, 'lọc theo SĐT (chuẩn hoá 84→0) và trạng thái (không phân biệt hoa/thường)');
r = L({ token: 's1' }); ok(r.graceDays === 1 && r.rules.maxPerOrder === 5, 'trả graceDays mặc định 1 + rules mặc định');
settings.luckyGraceDays = '3'; settings.luckyRules = JSON.stringify({ maxPerOrder: 4 }); r = L({ token: 's1' }); ok(r.graceDays === 3 && r.rules.maxPerOrder === 4, 'trả graceDays/rules theo Settings'); settings.luckyGraceDays = '9'; ok(L({ token: 's1' }).graceDays === 1, 'graceDays ngoài 1–5 → 1'); delete settings.luckyGraceDays; delete settings.luckyRules;
ok(r.rows.every(x => x.phone && x.orderDate && x.code), 'mỗi dòng đủ code/phone/orderDate');

// ---- 10) luckyActivateNow + đăng ký ----
resetLucky(); addCode('T12-N0001', '0966238929', '2026-12-15', 'LB1', 1); resetPos([posRow('M1', '0966238929', '15/12/2026', 'Nhẫn', 'N', '1')]);
const A = d => J(ctx.luckyActivateAction_(d));
ok(A({}).code === 'AUTH' && A({ token: 's1' }).code === 'FORBIDDEN' && cell(0, 'T12-N0001', 9) === 'cho', 'luckyActivateNow: chưa đăng nhập → AUTH, sale → FORBIDDEN, không ghi gì');
r = A({ token: 'ad' }); ok(r.ok && r.active === 1 && cell(0, 'T12-N0001', 9) === 'active', 'admin kích hoạt ngay → mã active');
ok(ctx.LUCKY_POST_ACTIONS_.luckyActivateNow === 1 && ctx.LUCKY_GET_ACTIONS_.luckyList === 1 && ctx.NTL_ACTIONS_.luckyList === 1 && ctx.NTL_ACTIONS_.luckyActivateNow === 1, 'đã đăng ký LUCKY_*_ACTIONS_ và NTL_ACTIONS_');
ok(!ctx.EXT_ALLOWED_.zalo.luckyList && !ctx.EXT_ALLOWED_.pancake.luckyActivateNow, 'extension KHÔNG được xem danh sách / kích hoạt (chỉ tạo mã)');
resetLucky(); addCode('T12-N0002', '0966238929', '2026-12-15', 'LB1', 1);
const viaPost = J(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'luckyActivateNow', token: 'ad' }) } })); ok(viaPost.ok === true && viaPost.active === 1, 'doPost định tuyến luckyActivateNow');
let viaGet = null; try { viaGet = J(ctx.doGet({ parameter: { action: 'luckyList', token: 's1' } })); } catch (e) { viaGet = { err: String(e) }; }
ok(viaGet && viaGet.ok === true && viaGet.total === 1, 'doGet định tuyến luckyList' + (viaGet && viaGet.err ? ' ' + viaGet.err : ''));
ok(!(ctx.DEMO_SESSION_GET_ && ctx.DEMO_SESSION_GET_.luckyList), 'tài khoản demo KHÔNG gọi được luckyList (có SĐT thật)');
if (fails) { console.log(fails + ' FAIL'); process.exit(1); } console.log('ALL LUCKY-ACTIVATE TESTS PASSED');

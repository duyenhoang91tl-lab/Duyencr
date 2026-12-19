#!/usr/bin/env node
// Test (Duyên 2026-12-19): lô đã tồn tại → sale gửi yêu cầu kèm lý do → thông báo MỌI admin → admin duyệt thì mới sinh mã mới / từ chối thì không. luckyRequest_ + luckyReqList_ + luckyDecide_.
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const sheets = {};
function mkSheet() { return { rows: [], fmt: 0, getLastRow() { return this.rows.length; }, getMaxColumns() { return 30; }, getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.length), 0); }, appendRow(r) { this.rows.push(r.slice()); }, setFrozenRows() {}, insertColumnsAfter() {},
  getRange(r, c, nr, nc) { const s = this; return { getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const x = s.rows[r - 1 + i] || [], row = []; for (let j = 0; j < nc; j++) row.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); o.push(row); } return o; },
    setValues: v => { for (let i = 0; i < v.length; i++) { s.rows[r - 1 + i] = s.rows[r - 1 + i] || []; for (let j = 0; j < v[i].length; j++) s.rows[r - 1 + i][c - 1 + j] = v[i][j]; } }, setNumberFormat() { s.fmt++; return this; }, setFontWeight() { return this; }, setBackground() { return this; } }; } }; }
const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet()) };
const USERS = { s1: { role: 'sale', username: 'hoa', name: 'Hoa Nguyễn' }, s2: { role: 'sale', username: 'lan', name: 'Lan Trần' }, ad: { role: 'admin', username: 'duyen', name: 'Duyên' } };
let lockOk = true, held = 0, maxHeld = 0;
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, RegExp, Error, Logger: { log() {} },
  LockService: { getScriptLock: () => ({ waitLock() { if (!lockOk) throw new Error('timeout'); held++; maxHeld = Math.max(maxHeld, held); }, releaseLock() { held--; }, tryLock: () => true }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
  Utilities: { getUuid: () => 'x', formatDate: () => '261215120000' }, SpreadsheetApp: { openById: () => ss } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
ctx.SpreadsheetApp = { openById: () => ss }; ctx._sessUser_ = t => USERS[t] || null;
ctx.getCrmSS_ = () => ss; ctx._extKeyWho_ = ek => (ek === 'ZK' ? 'zalo' : ek === 'PK' ? 'pancake' : ek ? 'sai' : '');
const J = o => JSON.parse(o.getContent());
const call = d => J(ctx.luckyCreate_(d));
const H = ctx.LUCKY_HEADERS_;
const base = { token: 's1', phone: '0966 238 929', date: '2026-12-15', n: 3, name: 'Chị Lan' };
const rowsOf = () => (sheets['Mã bốc thăm'] ? sheets['Mã bốc thăm'].rows.slice(1) : []);
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : '  → ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)));
let USERLIST = [{ username: 'duyen', name: 'Duyên', role: 'admin', active: true, names: [] }, { username: 'boss', name: 'Boss', role: 'admin', active: true, names: [] }, { username: 'oldad', name: 'Cũ', role: 'admin', active: false, names: [] }, { username: 'hoa', name: 'Hoa Nguyễn', role: 'sale', active: true, names: ['Hoa N'] }, { username: 'lan', name: 'Lan Trần', role: 'sale', active: true, names: [] }];
ctx.readUsers_ = () => USERLIST; ctx._khoAuth_ = p => (USERS[p && p.token] ? { user: USERS[p.token] } : { err: ctx.jsonOut_({ ok: false, code: 'AUTH' }) });
const REQ = () => (sheets['Duyệt mã bốc thăm'] ? sheets['Duyệt mã bốc thăm'].rows.slice(1) : []), LK = () => (sheets['Mã bốc thăm'] ? sheets['Mã bốc thăm'].rows.slice(1) : []), NT = () => (sheets['Notifications'] ? sheets['Notifications'].rows.slice(1) : []);
const rq = d => J(ctx.luckyRequest_(d)), dc = d => J(ctx.luckyDecide_(d)), rl = p => J(ctx.luckyReqList_(p));
const P = '0966238929', B = { token: 's1', phone: P, date: '2026-12-16', n: 1, name: 'Chị Lan', reason: 'mua thêm 1 nhẫn' };
// 0) chưa có sheet → danh sách rỗng, không tạo sheet
let l = rl({ token: 'ad' }); ok(l.ok && l.rows.length === 0 && !sheets['Duyệt mã bốc thăm'], 'chưa có yêu cầu: danh sách rỗng, KHÔNG tạo sheet');
ok(rl({}).code === 'AUTH', 'luckyReqList không token → AUTH');
// 1) chưa có lô → không cần duyệt
let r = rq(B); ok(r.code === 'NODUP' && REQ().length === 0 && NT().length === 0, 'chưa có lô mã ngày đó → NODUP (tạo bình thường), không ghi gì, không thông báo');
// 2) lô đã tồn tại → gửi duyệt
ok(call({ token: 's1', phone: P, date: '2026-12-16', n: 1, name: 'Chị Lan' }).ok, 'tạo lô đầu 1 mã');
ok(call({ token: 's1', phone: P, date: '2026-12-16', n: 1, name: 'Chị Lan' }).code === 'DUP', 'tạo lần 2 cùng SĐT+ngày → DUP (vẫn chặn)');
r = rq(B); ok(r.ok && /^LQ/.test(r.reqId) && r.status === 'cho_duyet' && r.existing.length === 1, 'lô đã tồn tại → gửi duyệt OK, kèm mã đã có');
ok(LK().length === 1, 'CHƯA duyệt → KHÔNG sinh mã mới (sheet mã vẫn 1 dòng)');
let q = REQ()[0]; ok(q[1] === P && q[2] === 'Chị Lan' && q[3] === 'Hoa Nguyễn' && q[4] === '2026-12-16' && q[5] === 1 && q[6] === 'mua thêm 1 nhẫn' && q[7] === 'cho_duyet' && q[9] === 'Hoa Nguyễn' && q[10] === '', 'dòng yêu cầu ghi đúng: SĐT, tên khách đầu, sale, ngày, n, lý do, cho_duyet, người gửi');
// 3) thông báo cho MỌI admin đang hoạt động
const nt = NT(); eq(nt.map(x => x[1]).sort(), ['boss', 'duyen'], 'thông báo gửi cho mọi tài khoản admin ĐANG HOẠT ĐỘNG (không gửi admin đã khoá, không gửi sale)');
ok(nt.every(x => x[3] === 'luckyreq' && x[4] === 'lucky' && x[5] === r.reqId && x[2] === 'Hoa Nguyễn' && /mua thêm 1 nhẫn/.test(x[7]) && /0966238929/.test(x[7]) && x[9] === ''), 'thông báo: kind luckyreq, refType lucky, refId = reqId, từ người gửi, có lý do + SĐT, chưa đọc');
// 4) lý do / đầu vào
const n0 = REQ().length;
for (const bad of ['', '   ', 'abc', null, undefined]) ok(rq(Object.assign({}, B, { reason: bad, date: '2026-12-16' })).code === 'REASON', 'lý do ' + JSON.stringify(bad) + ' → REASON');
ok(rq(Object.assign({}, B, { phone: '12' })).code === 'PHONE' && rq(Object.assign({}, B, { date: 'x' })).code === 'DATE' && rq(Object.assign({}, B, { n: 0 })).code === 'N' && rq(Object.assign({}, B, { n: 11 })).code === 'N', 'SĐT/ngày/n sai → PHONE/DATE/N');
ok(rq(Object.assign({}, B, { token: '' })).code === 'AUTH', 'không token/khoá → AUTH');
ok(REQ().length === n0 && NT().length === 2, 'đầu vào sai không ghi gì, không thêm thông báo');
r = rq(B); ok(r.code === 'PENDING' && r.reqId === REQ()[0][0], 'đang có yêu cầu chờ cùng SĐT+ngày → PENDING (không spam admin)'); ok(NT().length === 2, 'PENDING không gửi thêm thông báo');
// 5) extension gửi duyệt cũng được
call({ token: 's1', phone: '0911000222', date: '2026-12-16', n: 2, name: 'Anh Nam' });
r = rq({ ek: 'PK', userName: 'Lan Trần', phone: '0911000222', date: '2026-12-16', n: 1, name: 'Anh Nam', reason: 'khách mua thêm vòng' }); ok(r.ok, 'extension (khoá PK) gửi duyệt được'); const reqExt = r.reqId;
// 6) danh sách theo quyền
l = rl({ token: 'ad' }); ok(l.ok && l.isAdmin && l.rows.length === 2 && l.counts.cho_duyet === 2, 'admin thấy tất cả yêu cầu + đếm theo trạng thái');
eq(rl({ token: 's1' }).rows.map(x => x.phone), [P], 'sale chỉ thấy yêu cầu của chính mình (s1)'); eq(rl({ token: 's2' }).rows.map(x => x.phone), ['0911000222'], 'sale khác (Lan Trần) thấy yêu cầu mình gửi qua extension');
eq(rl({ token: 'ad', phone: '+84 911 000 222' }).rows.length, 1, 'lọc SĐT (chuẩn hoá +84)'); eq(rl({ token: 'ad', status: 'duyet' }).rows.length, 0, 'lọc trạng thái');
// 7) duyệt: quyền + đầu vào
ok(dc({ reqId: r.reqId, decision: 'approve' }).code === 'AUTH' && dc({ ek: 'PK', reqId: reqExt, decision: 'approve' }).code === 'AUTH', 'duyệt: không token / chỉ khoá extension → AUTH');
ok(dc({ token: 's1', reqId: reqExt, decision: 'approve' }).code === 'PERM', 'duyệt: sale bị từ chối PERM');
ok(dc({ token: 'ad', reqId: reqExt, decision: 'ok' }).code === 'DECISION' && dc({ token: 'ad', decision: 'approve' }).code === 'REQID' && dc({ token: 'ad', reqId: 'LQ0', decision: 'approve' }).code === 'NOTFOUND', 'decision sai / thiếu reqId / không thấy → DECISION/REQID/NOTFOUND');
ok(LK().length === 1 + 2 && REQ().every(x => x[7] === 'cho_duyet'), 'các lỗi trên KHÔNG sinh mã, KHÔNG đổi trạng thái');
// 8) DUYỆT → mới sinh mã
const reqP = REQ()[0][0], before = NT().length;
r = dc({ token: 'ad', reqId: reqP, decision: 'approve', note: 'OK mua thêm nhẫn' });
ok(r.ok && r.status === 'duyet' && r.codes.length === 1 && /^T12-/.test(r.codes[0]) && r.name === 'Chị Lan' && /^LB/.test(r.batchId) && /1\. T12-/.test(r.text), 'admin duyệt → sinh 1 lô mã mới (tên khách đầu) + câu gửi khách');
let rows = LK().filter(x => x[1] === P); ok(rows.length === 2 && rows[1][9] === 'cho' && rows[1][4] === '2026-12-16' && rows[1][5] === r.batchId && rows[1][5] !== rows[0][5] && /duyet them: mua thêm 1 nhẫn/.test(rows[1][13]), 'lô mới status cho, cùng SĐT+ngày, batchId khác lô đầu, ghi chú lý do duyệt');
q = REQ().find(x => x[0] === reqP); ok(q[7] === 'duyet' && q[10] === 'Duyên' && /^2026|^\d{4}-/.test(q[11]) && q[12] === 'OK mua thêm nhẫn' && q[13] === r.batchId && q[14] === r.codes.join(','), 'yêu cầu: duyet + người duyệt + ngày + ghi chú + batchId + mã');
const nd = NT().slice(before); ok(nd.length === 1 && nd[0][1] === 'hoa' && nd[0][3] === 'luckydec' && nd[0][5] === reqP && /DUYỆT/.test(nd[0][7]) && nd[0][7].indexOf(r.codes[0]) >= 0 && nd[0][2] === 'Duyên', 'người gửi (hoa) nhận thông báo đã duyệt kèm mã, từ Duyên');
// 9) chỉ xử lý 1 lần
const lk0 = LK().length; r = dc({ token: 'ad', reqId: reqP, decision: 'approve' }); ok(r.code === 'DONE' && r.status === 'duyet' && LK().length === lk0, 'duyệt lại yêu cầu đã duyệt → DONE, không sinh thêm mã');
r = dc({ token: 'ad', reqId: reqP, decision: 'reject' }); ok(r.code === 'DONE' && REQ().find(x => x[0] === reqP)[7] === 'duyet', 'từ chối yêu cầu đã duyệt → DONE, trạng thái không đổi');
// 10) TỪ CHỐI → không sinh mã
const nb = NT().length; r = dc({ token: 'ad', reqId: reqExt, decision: 'reject', note: 'Đơn gộp rồi' });
ok(r.ok && r.status === 'tu_choi' && !r.codes && LK().filter(x => x[1] === '0911000222').length === 2, 'từ chối → không sinh mã (vẫn 2 mã của lô đầu)');
q = REQ().find(x => x[0] === reqExt); ok(q[7] === 'tu_choi' && q[10] === 'Duyên' && q[12] === 'Đơn gộp rồi' && q[13] === '', 'yêu cầu: tu_choi + ghi chú, không có batchId');
const nr = NT().slice(nb); ok(nr.length === 1 && nr[0][1] === 'lan' && /TỪ CHỐI/.test(nr[0][7]) && /Đơn gộp rồi/.test(nr[0][7]), 'người gửi (Lan Trần, qua extension) nhận thông báo từ chối kèm lý do');
ok(dc({ token: 'ad', reqId: reqExt, decision: 'approve' }).code === 'DONE', 'đã từ chối rồi không duyệt lại được');
// 11) admin điều chỉnh số mã; sau duyệt có thể xin tiếp
r = rq(B); ok(r.ok, 'sau khi duyệt xong, có thể gửi yêu cầu mới cho cùng SĐT+ngày (đơn thứ 3)');
r = dc({ token: 'ad', reqId: r.reqId, decision: 'approve', n: 2 }); ok(r.ok && r.codes.length === 2 && REQ().find(x => x[0] === r.reqId)[5] === 2, 'admin sửa số mã khi duyệt (1 → 2): sinh 2 mã, ghi lại n=2');
ok(dc({ token: 'ad', reqId: rq(B).reqId, decision: 'approve', n: 11 }).code === 'N', 'n duyệt ngoài 1–10 → N');
eq(rl({ token: 's1' }).counts, { cho_duyet: 1, duyet: 2, tu_choi: 0 }, 'đếm theo trạng thái của sale s1');
const all = LK().map(x => x[0]); ok(new Set(all).size === all.length, 'mọi mã trong sheet không trùng nhau (' + all.length + ')');
// 12) các đường cũ không đổi
ok(call({ token: 's1', phone: P, date: '2026-12-16', n: 1 }).code === 'DUP', 'sale thường tạo trực tiếp cùng SĐT+ngày vẫn bị DUP (phải xin duyệt)');
ok(call({ token: 'ad', force: true, phone: P, date: '2026-12-16', n: 1 }).ok, 'admin force trực tiếp vẫn dùng được');
// 13) khoá bận / lỗi thông báo
lockOk = false; const rc = REQ().length, lc = LK().length; ok(rq(Object.assign({}, B, { phone: '0911000222' })).code === 'BUSY' && dc({ token: 'ad', reqId: reqP, decision: 'approve' }).code === 'BUSY' && REQ().length === rc && LK().length === lc, 'khoá bận → BUSY, không ghi'); lockOk = true;
ok(held === 0, 'luôn nhả khoá');
ctx.readUsers_ = () => { throw new Error('boom'); }; call({ token: 's1', phone: '0933444555', date: '2026-12-16', n: 1 }); r = rq({ token: 's1', phone: '0933444555', date: '2026-12-16', n: 1, reason: 'mua thêm nhẫn' }); ok(r.ok && r.notified === 0, 'lỗi gửi thông báo KHÔNG làm hỏng yêu cầu (notified 0)');
ctx.readUsers_ = () => USERLIST;
// 14) đăng ký action
ok(ctx.LUCKY_POST_ACTIONS_.luckyRequest === 1 && ctx.LUCKY_POST_ACTIONS_.luckyDecide === 1 && ctx.LUCKY_GET_ACTIONS_.luckyReqList === 1, 'đăng ký POST luckyRequest/luckyDecide + GET luckyReqList');
ok(ctx.EXT_ALLOWED_.pancake.luckyRequest === 1 && ctx.EXT_ALLOWED_.zalo.luckyRequest === 1 && !ctx.EXT_ALLOWED_.pancake.luckyDecide && !ctx.EXT_ALLOWED_.zalo.luckyDecide && !ctx.EXT_ALLOWED_.pancake.luckyReqList, 'extension được gửi yêu cầu nhưng KHÔNG được duyệt / xem danh sách duyệt');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'); ok(/if \(action === 'luckyReqList'\) return luckyReqList_\(p\)/.test(SRC) && /if \(action === 'luckyDecide'\) return luckyDecide_\(d\)/.test(SRC) && /if \(action === 'luckyRequest'\) return luckyRequest_\(d\)/.test(SRC), 'route doGet/luckyDoPost_ có đủ');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL LUCKY-APPROVE TESTS PASSED'); process.exit(fails ? 1 : 0);

#!/usr/bin/env node
// Test MA BOC THAM B2b: luckyCreate_ (sheet "Mã bốc thăm", chống trùng lô, force chỉ admin, 2 lượt cùng lúc, route doPost/ext key).
// Chạy: node tools/test-lucky-create.js -> "ALL LUCKY-CREATE TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const sheets = {};
function mkSheet() { return { rows: [], fmt: 0, getLastRow() { return this.rows.length; }, getMaxColumns() { return 30; }, getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.length), 0); }, appendRow(r) { this.rows.push(r.slice()); }, setFrozenRows() {}, insertColumnsAfter() {},
  getRange(r, c, nr, nc) { const s = this; return { getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const x = s.rows[r - 1 + i] || [], row = []; for (let j = 0; j < nc; j++) row.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); o.push(row); } return o; },
    setValues: v => { for (let i = 0; i < v.length; i++) { s.rows[r - 1 + i] = s.rows[r - 1 + i] || []; for (let j = 0; j < v[i].length; j++) s.rows[r - 1 + i][c - 1 + j] = v[i][j]; } }, setNumberFormat() { s.fmt++; return this; }, setFontWeight() { return this; }, setBackground() { return this; } }; } }; }
const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet()) };
const USERS = { s1: { role: 'sale', username: 'hoa', name: 'Hoa Nguyễn' }, ad: { role: 'admin', username: 'duyen', name: 'Duyên' } };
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

let r = call(base);
ok(r.ok && r.codes.length === 3 && /^LB/.test(r.batchId), 'tạo lô 3 mã thành công');
ok(r.codes.every(c => /^T12-[A-Z2-9]{6}$/.test(c)), 'mã đúng định dạng T12-xxxxxx: ' + r.codes);
ok(r.text === 'Em gửi chị 3 mã bốc thăm trúng thưởng sau nhé:\n1. ' + r.codes[0] + '\n2. ' + r.codes[1] + '\n3. ' + r.codes[2] + '\nChúc chị may mắn và mang về giải thưởng cao nhất.', 'text đúng câu mẫu');
ok(sheets['Mã bốc thăm'].rows[0].join('|') === H.join('|'), 'sheet có đủ 14 cột tiêu đề đúng thứ tự');
let rows = rowsOf(), o = rows[0];
ok(rows.length === 3 && rows.every((x, i) => x[6] === i + 1 && x[9] === 'cho' && x[5] === r.batchId), '3 dòng, idx 1..3, status cho, cùng batchId');
ok(o[1] === '0966238929' && o[2] === 'Chị Lan' && o[3] === 'Hoa Nguyễn' && o[4] === '2026-12-15' && o[8] === 'Hoa Nguyễn' && o[12] === '2026-12' && o[10] === '' && o[11] === '', 'ghi đúng cột: SĐT chuẩn hoá, tên, sale (mặc định người gọi), ngày, createdBy, month, posOrderId/activatedAt trống');
ok(!isNaN(Date.parse(o[7])), 'createdAt là ISO');
ok(sheets['Mã bốc thăm'].fmt > 0, 'đặt định dạng text cho vùng ghi');

// SĐT / ngày / n sai
ok(call(Object.assign({}, base, { phone: '123' })).code === 'PHONE' && call(Object.assign({}, base, { phone: '' })).code === 'PHONE', 'SĐT sai → PHONE');
ok(call(Object.assign({}, base, { phone: '84966238929', date: '2026-12-16' })).ok, 'SĐT dạng 84... được chuẩn hoá');
ok(['2026-02-31', '15/12/2026', '', 'abc'].every(x => call(Object.assign({}, base, { date: x })).code === 'DATE'), 'ngày sai/không có thật → DATE');
ok([0, 11, 2.5, 'x', -1, null].every(x => call(Object.assign({}, base, { n: x, phone: '0911111111' })).code === 'N'), 'n ngoài 1..10 hoặc không nguyên → N');
const before = rowsOf().length; call(Object.assign({}, base, { phone: '0911111111', n: 0 })); ok(rowsOf().length === before, 'lỗi đầu vào không ghi gì vào sheet');
ok(call(Object.assign({}, base, { phone: '0922222222', n: 10 })).codes.length === 10, 'n = 10 OK');

// trùng lô
r = call(base); ok(!r.ok && r.code === 'DUP' && r.existing.length === 3, 'cùng SĐT + ngày đã có mã cho → DUP kèm mã đã có');
r = call(Object.assign({}, base, { force: true })); ok(r.code === 'DUP', 'sale thường gửi force → vẫn DUP');
r = call(Object.assign({}, base, { force: true, token: 'ad' })); ok(r.ok && r.codes.length === 3, 'admin force → tạo thêm lô');
ok(rowsOf().filter(x => x[1] === '0966238929' && x[4] === '2026-12-15').length === 6 && /force/.test(rowsOf().slice(-1)[0][13]), 'sau force có 6 dòng, dòng mới ghi note force');
ok(call(Object.assign({}, base, { date: '2026-12-17' })).ok, 'cùng SĐT, ngày khác → không coi là trùng');
rowsOf().filter(x => x[1] === '0955555555'); call(Object.assign({}, base, { phone: '0955555555', n: 1 }));
sheets['Mã bốc thăm'].rows.forEach(x => { if (x[1] === '0955555555') x[9] = 'huy'; });
ok(call(Object.assign({}, base, { phone: '0955555555', n: 1 })).ok, 'lô cũ đã huy → được tạo lô mới');
sheets['Mã bốc thăm'].rows.forEach(x => { if (x[1] === '0955555555') x[9] = 'active'; });
ok(call(Object.assign({}, base, { phone: '0955555555', n: 1 })).code === 'DUP', 'lô cũ active → DUP');
sheets['Mã bốc thăm'].rows.forEach(x => { if (x[1] === '0955555555') x[4] = new Date(Date.UTC(2026, 11, 14, 17, 30)); });   // 15/12 00:30 giờ VN: ô ngày bị Sheets đổi sang Date
ok(call(Object.assign({}, base, { phone: '0955555555', n: 1 })).code === 'DUP', 'ô ngày kiểu Date vẫn nhận ra trùng');

// không trùng mã toàn sheet, kể cả khi sheet có mã cũ
const all = rowsOf().map(x => x[0]); ok(new Set(all).size === all.length, 'mọi mã trong sheet không trùng nhau (' + all.length + ' mã)');
const realGen = ctx.luckyGenCodes_, nBefore = rowsOf().length;
ctx.luckyGenCodes_ = (ex, n, m) => { ctx.__seen = Array.from(ex); return realGen(ex, n, m); };   // do xem hàm sinh nhận những mã nào
call(Object.assign({}, base, { phone: '0933333333', n: 1 })); ok(ctx.__seen.length === nBefore && all.every(c => ctx.__seen.includes(c)), 'luckyGenCodes_ nhận ĐỦ ' + nBefore + ' mã đang có trong sheet'); ctx.luckyGenCodes_ = realGen;

// 2 lượt cùng lúc: khoá phải bao quanh đọc+ghi → mã không trùng
r = call(Object.assign({}, base, { phone: '0944444444', n: 5 })); const r2 = call(Object.assign({}, base, { phone: '0955555556', n: 5 }));
ok(r.ok && r2.ok && new Set(r.codes.concat(r2.codes)).size === 10, '2 lượt liên tiếp: 10 mã khác nhau');
ok(maxHeld === 1 && held === 0, 'khoá được giữ 1 lần/lượt và luôn nhả (held=' + held + ')');
// khoá nhả cả khi lỗi bên trong
const gen0 = ctx.luckyGenCodes_; ctx.luckyGenCodes_ = () => { throw new Error('boom'); };
r = call(Object.assign({}, base, { phone: '0966666666' })); ok(r.ok === false && r.code === 'ERR' && held === 0 && !/boom/.test(JSON.stringify(r)), 'lỗi nội bộ → nhả khoá, không lộ chi tiết lỗi'); ctx.luckyGenCodes_ = gen0;
lockOk = false; r = call(Object.assign({}, base, { phone: '0977777777' })); ok(r.code === 'BUSY' && !rowsOf().some(x => x[1] === '0977777777'), 'không lấy được khoá → BUSY, không ghi'); lockOk = true;

// người gọi
ok(call(Object.assign({}, base, { token: 'zzz', phone: '0988888881' })).code === 'AUTH', 'token sai, không có khoá → AUTH');
ok(call(Object.assign({}, base, { token: '', ek: 'sai-key', phone: '0988888882' })).code === 'AUTH', 'khoá extension sai → AUTH');
r = call({ ek: 'PK', userName: 'Sale Pancake', phone: '0988888883', date: '2026-12-15', n: 2 }); ok(r.ok, 'khoá Pancake hợp lệ tạo được');
ok(rowsOf().filter(x => x[1] === '0988888883').every(x => x[8] === 'Sale Pancake' && x[3] === 'Sale Pancake'), 'extension: createdBy/saleName lấy từ tên tự khai');
r = call({ ek: 'ZK', userName: 'Sale Zalo', phone: '0988888884', date: '2026-12-15', n: 1, force: true }); ok(r.ok, 'khoá Zalo hợp lệ tạo được');
r = call({ ek: 'ZK', userName: 'Sale Zalo', phone: '0988888884', date: '2026-12-15', n: 1, force: true }); ok(r.code === 'DUP', 'extension gửi force → không được (không phải admin)');
r = call(Object.assign({}, base, { phone: '0988888885', saleName: 'Lan Phạm' })); ok(rowsOf().filter(x => x[1] === '0988888885').every(x => x[3] === 'Lan Phạm' && x[8] === 'Hoa Nguyễn'), 'saleName truyền vào ghi vào cột sale, createdBy vẫn là người gọi');
ok(rowsOf().filter(x => x[1] === '0988888885').every(x => x[2] === 'Chị Lan'), 'tên khách ghi đúng');

// route doPost + bảng quyền extension
ok(ctx.LUCKY_POST_ACTIONS_.luckyCreate === 1 && ctx.NTL_ACTIONS_.luckyCreate === 1 && ctx.EXT_ALLOWED_.zalo.luckyCreate === 1 && ctx.EXT_ALLOWED_.pancake.luckyCreate === 1, 'đã đăng ký NTL_ACTIONS_, EXT_ALLOWED_ (zalo + pancake), LUCKY_POST_ACTIONS_');
const viaPost = J(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'luckyCreate', token: 'ad', phone: '0912345678', date: '2026-12-15', n: 2 }) } }));
ok(viaPost.ok && viaPost.codes.length === 2, 'doPost định tuyến luckyCreate');

// ── Pancake AI / Zalo AI KHÔNG cần khoá extension (Duyên 17/12): src=pancake|zalo + tên CS là tài khoản ĐANG HOẠT ĐỘNG ──
{
  const usersSh = mkSheet(); usersSh.getDataRange = () => ({ getValues: () => usersSh.rows.map(r => r.slice()) });
  const U = (username, name, active, names) => [username, '', 'cs', name, 'Team A', active, names ? JSON.stringify(names) : '', '', 'online', '', '', ''];
  usersSh.rows = [['username', 'passHash', 'role', 'name', 'team', 'active', 'names', 'perms', 'saleType', 'startDate', 'joinDate', 'viewMonths'], U('duyenht', 'Duyên HT', true, ['Duyên', 'dht']), U('hoa', 'Hoa Nguyễn', true, null), U('nghi', 'Nghi', false, null)];
  sheets[ctx.SH_USER] = usersSh;
  let strict = null; const realGet = ctx.getSetting_; ctx.getSetting_ = k => (k === 'luckyRequireKey' ? strict : realGet(k));
  const nk = (o, i) => call(Object.assign({ src: 'pancake', phone: '09777000' + String(10 + (i || 0)), date: '2026-12-17', n: 2 }, o));
  let x = nk({ userName: 'duyenht', saleName: 'duyenht' }, 1);
  ok(x.ok && x.codes.length === 2, 'KHÔNG khoá: src=pancake + tên là username đang hoạt động → tạo được');
  ok(rowsOf().filter(y => y[1] === '0977700011').every(y => y[8] === 'Duyên HT' && y[3] === 'duyenht'), 'createdBy = tên chuẩn trong CRM (Duyên HT); cột sale = tên CS panel gửi');
  ok(nk({ userName: 'DUYÊN' }, 2).ok && nk({ userName: 'dht' }, 3).ok && nk({ userName: 'Duyên HT' }, 4).ok && nk({ userName: '  hoa   nguyễn ' }, 5).ok, 'khớp bí danh / họ tên / hoa-thường / dư khoảng trắng');
  ok(call({ src: 'zalo', userName: 'hoa', phone: '0977700020', date: '2026-12-17', n: 1 }).ok, 'src=zalo cũng được');
  ok(nk({ userName: 'Người lạ' }, 6).code === 'AUTH' && nk({ userName: '' }, 7).code === 'AUTH' && nk({}, 8).code === 'AUTH', 'tên không có trong CRM / rỗng / thiếu → AUTH');
  ok(nk({ userName: 'nghi' }, 9).code === 'AUTH' && nk({ userName: 'Nghi' }, 9).code === 'AUTH', 'tài khoản ĐÃ KHOÁ (active=false) → AUTH');
  ok(nk({ userName: 'duyenht', src: '' }, 10).code === 'AUTH' && nk({ userName: 'duyenht', src: 'web' }, 10).code === 'AUTH' && nk({ userName: 'duyenht', src: 'other' }, 10).code === 'AUTH', 'không phải extension (src rỗng/web/other) → vẫn AUTH: web chỉ vào bằng token');
  x = nk({ userName: 'duyenht', ek: 'khoa-sai-cu' }, 11); ok(x.ok, 'khoá cũ/SAI trong máy bị BỎ QUA (không cần khoá nên không phạt người đã lỡ nhập sai)');
  x = nk({ userName: 'duyenht' }, 1); ok(x.code === 'DUP' && x.existing.length === 2, 'chống trùng lô vẫn chạy với đường không khoá');
  x = nk({ userName: 'duyenht', force: true }, 1); ok(x.code === 'DUP', 'KHÔNG khoá + force:true → vẫn DUP (priv=false, chỉ admin ghi đè)');
  const nUsers = rowsOf().length; nk({ userName: 'Người lạ' }, 12); ok(rowsOf().length === nUsers, 'bị từ chối thì KHÔNG ghi dòng nào');
  // công tắc chặt: Settings luckyRequireKey
  ['1', 'true', 'YES', ' on '].forEach(v => { strict = v; ok(nk({ userName: 'duyenht' }, 13).code === 'AUTH', 'luckyRequireKey=' + JSON.stringify(v) + ' → bắt buộc token/khoá, đường không khoá đóng lại'); });
  strict = '1'; ok(call({ ek: 'PK', userName: 'Sale Pancake', phone: '0977700030', date: '2026-12-17', n: 1 }).ok && call({ token: 's1', phone: '0977700031', date: '2026-12-17', n: 1 }).ok, 'chế độ chặt: khoá hợp lệ và token vẫn dùng được');
  ['0', 'false', '', null].forEach(v => { strict = v; ok(nk({ userName: 'duyenht' }, 14 + (v === '0' ? 0 : v === 'false' ? 1 : v === '' ? 2 : 3)).ok, 'luckyRequireKey=' + JSON.stringify(v) + ' → không chặt, vào bình thường'); });
  strict = null;
  // đường doPost thật (cổng nguồn mặc định TẮT): không token, không ek
  const viaPostNk = J(ctx.doPost({ postData: { contents: JSON.stringify({ src: 'pancake', action: 'luckyCreate', saleName: 'duyenht', userName: 'duyenht', phone: '0977700040', date: '2026-12-17', n: 1 }) } }));
  ok(viaPostNk.ok && viaPostNk.codes.length === 1, 'doPost: src=pancake, KHÔNG ek, KHÔNG token → tạo được');
  const viaPostBad = J(ctx.doPost({ postData: { contents: JSON.stringify({ src: 'pancake', action: 'luckyCreate', saleName: 'khong-ai', phone: '0977700041', date: '2026-12-17', n: 1 }) } }));
  ok(!viaPostBad.ok && viaPostBad.code === 'AUTH', 'doPost: tên không có trong CRM → AUTH');
  ctx.getSetting_ = realGet; delete sheets[ctx.SH_USER];
}
if (fails) { console.log(fails + ' FAIL'); process.exit(1); } console.log('ALL LUCKY-CREATE TESTS PASSED');

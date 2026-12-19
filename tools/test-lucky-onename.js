#!/usr/bin/env node
// Test (Duyên 2026-12-18): 1 SĐT = 1 khách = 1 tên. Sale nhập cùng SĐT với tên khác vẫn chỉ tính cho KHÁCH ĐẦU (tên đầu tiên có tên); luckyCreate_ + luckyList_ + web.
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
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : '  → ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)));
const SH = () => sheets['Mã bốc thăm'];
const names = ph => rowsOf().filter(x => x[1] === ph).map(x => x[2]);
const P = '0966238929';
// 1) khách đầu
let r = call(Object.assign({}, base, { name: 'Chị Lan' })); ok(r.ok && r.name === 'Chị Lan' && r.nameNote === null, 'khách đầu: lưu tên Chị Lan, không có nameNote');
// 2) cùng SĐT + cùng ngày + tên KHÁC → vẫn bị chặn (DUP), không ghi thêm
const n0 = rowsOf().length; r = call(Object.assign({}, base, { name: 'Chị Hoa', token: 'ad' })); ok(r.code === 'DUP' && rowsOf().length === n0, 'cùng SĐT, cùng ngày, tên khác → DUP, không ghi thêm dòng nào');
// 3) cùng SĐT + ngày khác + tên khác → tạo được nhưng TÍNH CHO KHÁCH ĐẦU
r = call(Object.assign({}, base, { date: '2026-12-17', name: 'Chị Hoa' }));
ok(r.ok && r.name === 'Chị Lan', 'tên khác ở ngày khác: vẫn tạo, trả về tên khách đầu');
eq(r.nameNote, { kept: 'Chị Lan', ignored: 'Chị Hoa' }, 'trả nameNote {kept, ignored} để web báo sale');
ok(names(P).every(x => x === 'Chị Lan') && !rowsOf().some(x => x[2] === 'Chị Hoa'), 'mọi dòng của SĐT đều tên Chị Lan; KHÔNG có dòng nào mang tên "Chị Hoa"');
ok(/khach dau/.test(rowsOf().slice(-1)[0][13]) && /Chị Hoa/.test(rowsOf().slice(-1)[0][13]), 'ghi chú dòng mới nêu tên nhập sai/khác để truy vết');
// 4) cùng tên khác hoa/dấu/khoảng trắng → không báo
for (const [i, nm] of ['chi lan', 'CHỊ  LAN', ' Chị Lan '].entries()) { r = call(Object.assign({}, base, { date: '2026-12-2' + i, name: nm })); ok(r.ok && r.nameNote === null && r.name === 'Chị Lan', 'tên "' + nm + '" = cùng khách (bỏ hoa/dấu/khoảng trắng) → không báo, vẫn tên đầu'); }
// 5) bỏ trống tên → dùng tên khách đầu
r = call(Object.assign({}, base, { date: '2026-12-25', name: '' })); ok(r.ok && r.name === 'Chị Lan' && r.nameNote === null && names(P).every(x => x === 'Chị Lan'), 'bỏ trống tên → lấy tên khách đầu, không báo');
// 6) lô đầu KHÔNG tên → tên đầu tiên có tên mới là khách đầu
call(Object.assign({}, base, { phone: '0911000111', name: '', n: 1 })); r = call(Object.assign({}, base, { phone: '0911000111', name: 'Chị Mai', date: '2026-12-16', n: 1 }));
ok(r.ok && r.name === 'Chị Mai' && r.nameNote === null, 'lô đầu không tên, lô sau có tên → tên đó thành khách đầu');
r = call(Object.assign({}, base, { phone: '0911000111', name: 'Chị Khác', date: '2026-12-18', n: 1 })); ok(r.ok && r.name === 'Chị Mai' && r.nameNote && r.nameNote.kept === 'Chị Mai', 'lô thứ 3 tên khác → giữ Chị Mai');
// 7) admin force cũng không đổi tên khách
r = call(Object.assign({}, base, { token: 'ad', force: true, name: 'Chị Xuân', date: '2026-12-17' })); ok(r.ok && r.name === 'Chị Lan' && r.nameNote && r.nameNote.ignored === 'Chị Xuân', 'admin force với tên khác → vẫn tính cho khách đầu');
// 8) SĐT khác nhau là khách khác nhau; SĐT viết khác (84...) vẫn cùng khách
r = call(Object.assign({}, base, { phone: '0944000222', name: 'Chị Hoa', n: 1 })); ok(r.ok && r.name === 'Chị Hoa' && r.nameNote === null, 'SĐT khác → khách khác, tên Chị Hoa dùng bình thường');
r = call(Object.assign({}, base, { phone: '+84 966 238 929', date: '2026-12-26', name: 'Chị Hoa' })); ok(r.ok && r.name === 'Chị Lan' && r.nameNote, 'SĐT +84… = cùng khách với 0966… → tên đầu');
// 9) hàm thuần
eq(ctx.luckyFirstNameMap_([['a', '84966238929', ' Lan  A '], ['b', '0966238929', 'Hoa'], ['c', '0977', ''], ['d', '0977111222', ''], ['e', '0977111222', 'Mai'], ['f', '', 'X'], null].filter(Boolean)), { '0966238929': 'Lan A', '0977111222': 'Mai' }, 'luckyFirstNameMap_: tên đầu khác rỗng theo SĐT chuẩn hoá (84→0, gộp khoảng trắng), bỏ dòng không SĐT');
eq(ctx.luckyFirstNameMap_([]), {}, 'luckyFirstNameMap_ rỗng');
// 10) danh sách: dữ liệu cũ có nhiều tên cho 1 SĐT → hiện tên khách đầu
sheets['Mã bốc thăm'] = mkSheet(); SH().rows.push(H.slice());
const mkr = (code, ph, nm, date, st) => [code, ph, nm, 'Hoa Nguyễn', date, 'LB' + date, 1, '2026-12-15T01:00:00Z', 'hoa', st || 'cho', '', '', date.slice(0, 7), ''];
SH().rows.push(mkr('T12-AAAAA2', '0966238929', '', '2026-12-15', 'huy'), mkr('T12-AAAAA3', '0966238929', 'Chị Lan', '2026-12-16'), mkr('T12-AAAAA4', '0966238929', 'Chị Hoa', '2026-12-17'), mkr('T12-AAAAA5', '0912345678', 'Anh Nam', '2026-12-17'));
ctx._khoAuth_ = p => ({ user: USERS[p.token] }); ctx.getSetting_ = () => null;
const L = J(ctx.luckyList_({ token: 'ad', month: '2026-12' }));
eq(L.rows.filter(x => x.phone === '0966238929').map(x => x.name), ['Chị Lan', 'Chị Lan', 'Chị Lan'], 'luckyList: mọi dòng cùng SĐT hiện 1 tên (khách đầu = Chị Lan, bỏ qua dòng đầu trống)');
ok(L.rows.find(x => x.phone === '0912345678').name === 'Anh Nam', 'luckyList: SĐT khác giữ tên riêng');
// 11) web: hiện cảnh báo
const web = fs.readFileSync(path.join(__dirname, '..', 'js', '111-lucky.js'), 'utf8'), a = web.indexOf('function _lkResHtml() {'), b = web.indexOf('\nvar _LK_CSS', a);
const resHtml = new Function('_lk', '_lkEsc', '_lkIsAdmin', web.slice(a, b) + '\nreturn _lkResHtml();');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
let h = resHtml({ res: { codes: ['T12-AAAAA2'], text: 'x', name: 'Chị Lan', nameNote: { kept: 'Chị Lan', ignored: 'Chị <Hoa>' } } }, esc, () => false);
ok(/Chị Lan<\/b>/.test(h) && /tính cho khách đầu/.test(h) && /Chị &lt;Hoa>/.test(h) && !/Chị <Hoa>/.test(h), 'web: hiện "mã tính cho khách đầu" + tên bị bỏ (đã escape HTML)');
h = resHtml({ res: { codes: ['T12-AAAAA2'], text: 'x', nameNote: null } }, esc, () => false); ok(!/khách đầu/.test(h) && /Đã tạo 1 mã/.test(h), 'web: không có nameNote → không hiện cảnh báo');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL LUCKY-ONENAME TESTS PASSED'); process.exit(fails ? 1 : 0);

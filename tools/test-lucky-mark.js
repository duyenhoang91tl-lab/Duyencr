#!/usr/bin/env node
// Test MA BOC THAM B7d: luckyMarkWon_ (admin dán mã trúng sau khi bốc GIẤY → đổi sang `trung` + ghi lịch sử). Chạy: node tools/test-lucky-mark.js -> "ALL LUCKY-MARK TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const SRC = fs.readFileSync(path.join(__dirname, '..', process.env.GAS_SRC || 'gas_v13.js'), 'utf8');
function makeSheet(header) {
  const sh = { rows: [header], fmts: [] };
  sh.getLastRow = () => sh.rows.length;
  sh.getRange = (r, c, nr, nc) => { nr = nr || 1; nc = nc || 1; return {
    getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (sh.rows[r - 1 + i] || [])[c - 1 + j]; row.push(v == null ? '' : v); } o.push(row); } return o; },
    setValue: v => { while (sh.rows.length < r) sh.rows.push([]); sh.rows[r - 1][c - 1] = v; },
    setValues: vv => vv.forEach((row, i) => { while (sh.rows.length < r + i) sh.rows.push([]); row.forEach((v, j) => { sh.rows[r - 1 + i][c - 1 + j] = v; }); }),
    setNumberFormat: f => sh.fmts.push(f) }; };
  return sh;
}
function mk(opt) {
  opt = opt || {};
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, Error, Logger: { log() {} } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: 'gas_v13.js' });
  const env = { ctx, ma: makeSheet(JSON.parse(JSON.stringify(vm.runInContext('LUCKY_HEADERS_', ctx)))), ls: makeSheet(JSON.parse(JSON.stringify(vm.runInContext('LUCKY_DRAW_HEADERS_', ctx)))), lockOk: opt.lockOk !== false };
  ctx.CacheService = { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) }; ctx.PropertiesService = { getScriptProperties: () => ({ getProperty: () => null, setProperty() {} }) };
  ctx.ContentService = { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; }, getContent() { return t; } }) };
  ctx.Utilities = { formatDate: (d, tz, f) => f === 'yyMMddHHmmss' ? '261231235959' : '2026-12-31 23:59:59' };
  ctx.getSheet_ = n => n === 'Mã bốc thăm' ? env.ma : env.ls;
  ctx.LockService = { getScriptLock: () => ({ waitLock() { if (!env.lockOk) throw new Error('busy'); }, releaseLock() {} }) };
  ctx._sessUser_ = t => t === 'AD' ? { role: 'admin', name: 'Admin A', username: 'ad' } : t === 'SALE' ? { role: 'cs', name: 'Sale A', username: 's1' } : null;
  env.J = o => JSON.parse(o.getContent());
  env.mark = d => env.J(ctx.luckyMarkWon_(d)); env.hist = p => env.J(ctx.luckyDrawHistory_(p));
  return env;
}
const row = (code, st, o) => { o = o || {}; const r = [code, o.phone || '0966238929', o.name || 'Chị Lan', o.sale || 'Hoa', o.date || '2026-12-15', 'LB1', 1, 'iso', 'Hoa', st, o.pos == null ? 'P1' : o.pos, '', o.month == null ? '2026-12' : o.month, o.note || '']; return r; };
function seeded(rows) { const e = mk(); rows.forEach(r => e.ma.rows.push(r)); return e; }
const st = (e, code) => (e.ma.rows.find(r => r[0] === code) || [])[9];

// ---- luckyMarkParse_: tách mã
const P = mk().ctx.luckyMarkParse_;
ok(JSON.stringify(P('t12-aaaaaa\n T12-BBBBBB, t12-aaaaaa;T12-CCCCCC  ')) === JSON.stringify(['T12-AAAAAA', 'T12-BBBBBB', 'T12-CCCCCC']), 'tách theo dòng/phẩy/chấm phẩy/khoảng trắng, IN HOA, bỏ trùng, giữ thứ tự');
ok(JSON.stringify(P(['T12-AAAAAA', ' t12-bbbbbb '])) === JSON.stringify(['T12-AAAAAA', 'T12-BBBBBB']) && P('').length === 0 && P(null).length === 0 && P(undefined).length === 0, 'nhận mảng; rỗng/null → []');

// ---- thành công
let e = seeded([row('T12-AAAAAA', 'active', { pos: 'P7' }), row('T12-BBBBBB', 'active', { phone: '0911111111', name: 'Mai' }), row('T12-CCCCCC', 'active'), row('T12-DDDDDD', 'cho')]);
let r = e.mark({ token: 'AD', codes: 't12-bbbbbb\nT12-AAAAAA', prize: ' Giải   Nhất ' });
ok(r.ok && /^M\d+/.test(r.drawId) && r.drawnBy === 'Admin A' && r.prize === 'Giải Nhất' && r.marked.length === 2 && r.marked[0].code === 'T12-BBBBBB' && r.marked[0].rank === 1 && r.marked[1].code === 'T12-AAAAAA', 'admin dán mã (không phân biệt hoa/thường) → ok, thứ tự = giải 1,2, tên giải gọn khoảng trắng');
ok(st(e, 'T12-AAAAAA') === 'trung' && st(e, 'T12-BBBBBB') === 'trung' && st(e, 'T12-CCCCCC') === 'active' && st(e, 'T12-DDDDDD') === 'cho', 'chỉ 2 mã được chọn chuyển sang trung; mã khác giữ nguyên');
ok(/\(boc giay\)/.test(e.ma.rows[1][13]) && /Giải Nhất/.test(e.ma.rows[1][13]) && /Admin A/.test(e.ma.rows[1][13]), 'ghi chú dòng mã: bốc giấy + tên giải + người đánh dấu');
const hs = e.ls.rows.slice(1); ok(hs.length === 2 && hs[0][0] === r.drawId && hs[0][4] === 0 && hs[0][5] === 1 && hs[0][6] === 'T12-BBBBBB' && hs[0][7] === '0911111111' && hs[1][10] === 'P7' && hs[1][11] === 'Giải Nhất' && hs[0][3] === '2026-12', 'ghi Lịch sử bốc thăm: drawId M…, poolSize 0, rank, mã, SĐT, đơn POS, tên giải, tháng');
const h = e.hist({ token: 'AD', month: '2026-12' }); ok(h.ok && h.draws.length === 1 && h.draws[0].winners.length === 2, 'luckyDrawHistory đọc được lượt đánh dấu thủ công');
// idempotent: đánh dấu lại → báo "đã trúng", không ghi thêm
const n0 = e.ls.rows.length; r = e.mark({ token: 'AD', codes: 'T12-AAAAAA' }); ok(!r.ok && r.code === 'INVALID' && r.bad[0].why === 'da trung' && e.ls.rows.length === n0, 'mã đã trúng → INVALID (da trung), không ghi lịch sử lần 2');

// ---- tất cả hoặc không
e = seeded([row('T12-AAAAAA', 'active'), row('T12-BBBBBB', 'active'), row('T12-CCCCCC', 'cho'), row('T12-DDDDDD', 'huy')]);
r = e.mark({ token: 'AD', codes: 'T12-AAAAAA T12-BBBBBB T12-CCCCCC T12-DDDDDD T12-GOSAI' });
ok(!r.ok && r.code === 'INVALID' && r.bad.length === 3 && r.bad.find(x => x.code === 'T12-CCCCCC').why === 'chua kich hoat' && r.bad.find(x => x.code === 'T12-DDDDDD').why.startsWith('khong hop le') && r.bad.find(x => x.code === 'T12-GOSAI').why === 'khong co', 'có mã sai/chờ/hủy → INVALID kèm lý do từng mã');
ok(st(e, 'T12-AAAAAA') === 'active' && st(e, 'T12-BBBBBB') === 'active' && e.ls.rows.length === 1, 'TẤT CẢ HOẶC KHÔNG: mã hợp lệ cũng KHÔNG bị đổi, không ghi lịch sử');
// ---- đầu vào/quyền
ok(e.mark({ token: 'AD', codes: '' }).code === 'EMPTY' && e.mark({ token: 'AD' }).code === 'EMPTY', 'không có mã → EMPTY');
ok(e.mark({ token: 'AD', codes: Array.from({ length: 101 }, (_, i) => 'T12-X' + i) }).code === 'COUNT', 'quá 100 mã → COUNT');
r = e.mark({ token: 'SALE', codes: 'T12-AAAAAA' }); ok(!r.ok && r.code === 'FORBIDDEN' && st(e, 'T12-AAAAAA') === 'active', 'sale (không phải admin) → FORBIDDEN, không đổi gì');
r = e.mark({ token: 'zzz', codes: 'T12-AAAAAA' }); ok(!r.ok && st(e, 'T12-AAAAAA') === 'active', 'token sai → từ chối');
e.lockOk = false; r = e.mark({ token: 'AD', codes: 'T12-AAAAAA' }); ok(r.code === 'BUSY' && st(e, 'T12-AAAAAA') === 'active', 'không lấy được khoá → BUSY, không đổi gì'); e.lockOk = true;
e.ctx.getSheet_ = () => { throw new Error('secret'); }; r = e.mark({ token: 'AD', codes: 'T12-AAAAAA' }); ok(r.code === 'ERR' && !/secret/.test(JSON.stringify(r)), 'lỗi nội bộ → ERR, không lộ chi tiết');
// ---- tháng lấy từ cột month, rơi về ngày đơn khi trống
e = seeded([row('T12-AAAAAA', 'active', { month: '', date: '2026-11-30' })]); e.mark({ token: 'AD', codes: 'T12-AAAAAA' }); ok(e.ls.rows[1][3] === '2026-11', 'cột month trống → lấy tháng từ ngày đơn');
// ---- khách tra cứu thấy trúng (liên kết với B7c)
e = seeded([row('T12-AAAAAA', 'active')]); e.mark({ token: 'AD', codes: 'T12-AAAAAA' });
const lk = e.ctx.luckyPublicLookup_(e.ma.rows.slice(1), '0966238929'); ok(lk.won === 1 && lk.codes[0].status === 'trung', 'sau khi đánh dấu: luckyPublic báo khách có 1 mã trúng');
// ---- đăng ký action
ok(e.ctx.LUCKY_POST_ACTIONS_.luckyMarkWon === 1 && e.ctx.NTL_ACTIONS_.luckyMarkWon === 1 && !(e.ctx.EXT_ALLOWED_.zalo.luckyMarkWon || e.ctx.EXT_ALLOWED_.pancake.luckyMarkWon), 'đã đăng ký POST + cần đăng nhập; extension KHÔNG được gọi');
if (fails) { console.log(fails + ' FAIL'); process.exit(1); } console.log('ALL LUCKY-MARK TESTS PASSED');

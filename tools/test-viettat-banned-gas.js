#!/usr/bin/env node
// Test: sửa mẫu trả lời nhanh (viết tắt) mà DÍNH TỪ CẤM thì KHÔNG lưu / KHÔNG đề xuất được (Duyên 2026-12-09). Chạy HÀM THẬT trong gas_v13.js.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const ctx = vm.createContext({ SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), DocumentApp: svc(), ContentService: svc(),
  HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console });
vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
const S = {};
function mk(name, headers, rows) {
  const sh = { rows: [headers.slice()].concat((rows || []).map(r => r.slice())), appendRow(r) { this.rows.push(r.slice()); },
    getLastRow() { return this.rows.length; }, getDataRange() { const t = this; return { getValues: () => t.rows.map(r => r.slice()) }; },
    getRange(r, c, n, w) { const t = this; n = n || 1; w = w || 1; return {
      getValues: () => { const o = []; for (let i = 0; i < n; i++) { const x = t.rows[r - 1 + i] || []; const q = x.slice(c - 1, c - 1 + w); while (q.length < w) q.push(''); o.push(q); } return o; },
      setValues: v => { v.forEach((x, i) => { const cur = t.rows[r - 1 + i] || (t.rows[r - 1 + i] = []); while (cur.length < c - 1 + x.length) cur.push(''); x.forEach((y, k) => { cur[c - 1 + k] = y; }); }); },
      setValue: y => { const cur = t.rows[r - 1] || (t.rows[r - 1] = []); while (cur.length < c) cur.push(''); cur[c - 1] = y; } }; } };
  S[name] = sh; return sh;
}
const J = o => JSON.parse(o.getContent());
const VT = ctx.VIETTAT_HEADERS;
const vtRow = (id, nhom, abbr, kw, opts, owner, upd) => { const r = new Array(VT.length).fill(''); r[0] = id; r[1] = nhom; r[2] = abbr; r[3] = kw; r[4] = JSON.stringify(opts); r[5] = owner; r[7] = upd; return r; };
mk(ctx.SH_VIETTAT, VT, [vtRow('vt_1', 'Chung', 'stk', '', ['STK cũ 123'], '', '2026-11-01T00:00:00.000Z'), vtRow('vt_2', 'Chung', 'rieng', '', ['của Lan'], 'Lan', '2026-11-01T00:00:00.000Z')]);
mk(ctx.SH_NOTIF, ctx.NOTIF_HEADERS, []);
ctx.__S = S; ctx.__BAN = [{ tuCam: 'tài lộc', thayThe: 'may mắn' }, { tuCam: 'cam kết', thayThe: '' }]; let banFails = false; ctx.__fail = () => banFails;
vm.runInContext(`
  getCrmSS_ = function() { return { getSheetByName: function(n) { return __S[n] || null; } }; };
  getSheet_ = function(n, h) { if (!__S[n]) { __S[n] = { rows: [h.slice()], appendRow: function(r) { this.rows.push(r.slice()); }, getLastRow: function() { return this.rows.length; }, getDataRange: function() { var t = this; return { getValues: function() { return t.rows.map(function(r) { return r.slice(); }); } }; },
    getRange: function(r, c, n2, w) { var t = this; n2 = n2 || 1; w = w || 1; return { getValues: function() { var o = []; for (var i = 0; i < n2; i++) { var x = t.rows[r - 1 + i] || []; var q = x.slice(c - 1, c - 1 + w); while (q.length < w) q.push(''); o.push(q); } return o; },
      setValues: function(v) { v.forEach(function(x, i) { var cur = t.rows[r - 1 + i] || (t.rows[r - 1 + i] = []); while (cur.length < c - 1 + x.length) cur.push(''); x.forEach(function(y, k) { cur[c - 1 + k] = y; }); }); },
      setValue: function(y) { var cur = t.rows[r - 1] || (t.rows[r - 1] = []); while (cur.length < c) cur.push(''); cur[c - 1] = y; } }; } }; } return __S[n]; };
  jsonOut_ = function(o) { return { getContent: function() { return JSON.stringify(o); } }; };
  LockService = { getScriptLock: function() { return { tryLock: function() { return true; }, releaseLock: function() {} }; } };
  readUsers_ = function() { return [ { username: 'duyenht', name: 'Duyên HT', role: 'admin', active: true } ]; };
  _vtNhom_ = function(x) { return String(x || '').trim() || 'Chung'; };
  _cvBannedCompiled_ = function() { if (__fail()) throw new Error('sheet loi'); return _cvCompile_(__BAN, ''); };
`, ctx);
const ADMIN = { priv: true, name: 'Duyên HT', role: 'admin' }, LAN = { priv: false, name: 'Lan' };
const rows = () => S[ctx.SH_VIETTAT].rows.slice(1);
// 1) lưu mục RIÊNG (Sale) có từ cấm → bị chặn, không ghi sheet
const n0 = rows().length;
let r = J(ctx.saveVietTat_({ abbr: 'moi', options: ['Dạ sản phẩm này hút tài lộc ạ'], scope: 'me' }, LAN));
ok(r.code === 'BANNED' && /tài lộc/.test(r.error) && /may mắn/.test(r.error) && r.opt === 0 && rows().length === n0, 'lưu mục riêng có "tài lộc" → bị chặn (kèm gợi ý thay), KHÔNG ghi sheet: ' + r.error);
r = J(ctx.saveVietTat_({ abbr: 'moi', options: ['Dạ chào chị', 'Em CAM KẾT hoàn tiền'], scope: 'me' }, LAN));
ok(r.code === 'BANNED' && r.opt === 1 && /nội dung 2/.test(r.error) && rows().length === n0, 'từ cấm ở nội dung thứ 2 (viết HOA) cũng bị chặn, báo đúng "nội dung 2"');
// 2) SỬA mục đã có (id) có từ cấm → giữ nguyên nội dung cũ
r = J(ctx.saveVietTat_({ id: 'vt_2', abbr: 'rieng', options: ['sua co tai loc a'], scope: 'me' }, LAN));
ok(r.code === 'BANNED' && JSON.parse(rows()[1][4])[0] === 'của Lan', 'sửa mục có sẵn thành nội dung có từ cấm (câu gõ không dấu "tai loc") → bị chặn, nội dung cũ còn nguyên');
// 3) admin cũng bị chặn (quy tắc chung)
r = J(ctx.saveVietTat_({ id: 'vt_1', abbr: 'stk', options: ['hút tài lộc'], scope: 'team' }, ADMIN));
ok(r.code === 'BANNED', 'admin sửa mục chung dính từ cấm cũng bị chặn');
// 4) nội dung sạch vẫn lưu được
r = J(ctx.saveVietTat_({ id: 'vt_2', abbr: 'rieng', options: ['Dạ em chào chị ạ'], scope: 'me' }, LAN));
ok(r.ok && JSON.parse(rows()[1][4])[0] === 'Dạ em chào chị ạ', 'nội dung sạch → lưu bình thường');
r = J(ctx.saveVietTat_({ abbr: 'moi2', options: ['Dạ lộc lá xanh tươi'], scope: 'me' }, LAN));
ok(r.ok, '"lộc" đứng riêng (không phải cụm "tài lộc") không bị chặn nhầm');
// 5) đề xuất sửa mục chung có từ cấm
r = J(ctx.vietTatPropose_({ targetId: 'vt_1', abbr: 'stk', options: ['Mang tài lộc đến'] }, LAN));
const props = () => S[ctx.SH_VT_PROP] ? S[ctx.SH_VT_PROP].rows.slice(1) : [];
ok(r.code === 'BANNED' && props().length === 0, 'đề xuất sửa mục chung có từ cấm → bị chặn, KHÔNG tạo đề xuất chờ duyệt');
r = J(ctx.vietTatPropose_({ targetId: 'vt_1', abbr: 'stk', options: ['STK mới 999'] }, LAN));
ok(r.ok && props().length === 1, 'đề xuất sạch → gửi được');
// 6) lỗi đọc danh sách từ cấm → không chặn nhầm
banFails = true;
r = J(ctx.saveVietTat_({ abbr: 'moi3', options: ['hút tài lộc'], scope: 'me' }, LAN));
ok(r.ok, 'đọc danh sách từ cấm lỗi → cho qua (không khoá toàn bộ việc sửa vì lỗi hệ thống)');
console.log(fail ? '\nCÓ ' + fail + ' LỖI' : '\nALL VIETTAT BANNED GAS TESTS PASSED'); process.exit(fail ? 1 : 0);

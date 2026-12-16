#!/usr/bin/env node
// Test: VIẾT TẮT CÁ NHÂN của TÀI KHOẢN DÙNG CHUNG (test123) — mọi người đã đăng nhập đều XEM được (Duyên 16/12/2026). Chạy hàm THẬT readVietTat_ trong gas_v13.js.
// Giữ nguyên: mục cá nhân của người thường chỉ chủ thấy; ẩn danh không thấy mục dùng chung; mục dùng chung KHÔNG ẩn nhầm mục chung của người khác. Chạy: node tools/test-viettat-shared-owner.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const fn = (name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('thieu ' + name); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
const line = (re) => { const m = re.exec(src); if (!m) throw new Error('thieu dong ' + re); return m[0]; };
let rows = [], prop = null;
const sheet = { getLastRow: () => rows.length + 1, getRange: (r, c, n, w) => ({ getValues: () => rows.slice(r - 2, r - 2 + n).map((x) => x.slice(c - 1, c - 1 + w)) }) };
const ctx = { JSON, Object, Array, String, Number, Date, Math, Error, isNaN, getSheet_: () => sheet, _vtFromTemplates_: () => [], PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k === 'VT_SHARED_OWNERS' ? prop : null) }) } };
vm.createContext(ctx);
vm.runInContext([line(/var SH_VIETTAT = [^\n]*;/), line(/var VIETTAT_HEADERS = \[[^\]]*\];/), line(/var VIETTAT_MAX_AUDIOS = [^\n]*;/), 'var VIETTAT_MAX_IMAGES=50,VIETTAT_NHOM_MAX=100;', line(/var VT_SHARED_OWNERS_ = [^\n]*;/),
  ...['_stripVN_', '_vtKey_', '_vtNhom_', '_vtImgsFromCell_', '_vtAudsFromCell_', '_vtSame_', '_vtRowToObj_', '_vtIsSharedOwner_', 'readVietTat_'].map(fn)].join('\n'), ctx);
const H = vm.runInContext('VIETTAT_HEADERS', ctx);
const row = (id, abbr, owner, baseId) => { const r = H.map(() => ''); const set = (k, v) => { r[H.indexOf(k)] = v; }; set('id', id); set('nhom', 'Chung'); set('abbr', abbr); set('keyword', 'kw'); set('options', JSON.stringify(['nd ' + abbr])); set('owner', owner); set('createdBy', owner); set('updatedAt', 1); set('images', '[]'); set('audios', '[]'); if (baseId) set('baseId', baseId); return r; };
const WEB = (name, role) => ({ role: role || 'cs', name, priv: role === 'admin', via: 'web' }), EXT = (n) => ({ role: 'ext', name: n, priv: false, via: 'ext' }), ANON = { role: 'anon', name: '', priv: false, via: 'none' };
const abbrs = (c) => ctx.readVietTat_(c).map((x) => x.abbr).sort().join(',');
rows = [row('v1', 'tt1', 'test123'), row('v2', 'lan1', 'Lan'), row('v3', 'chung1', '')];
ok(H.indexOf('owner') >= 0 && H.indexOf('baseId') >= 0, 'sheet VietTat có cột owner + baseId');
ok(abbrs(WEB('Mai')) === 'chung1,tt1', 'NV "Mai" (tk riêng) thấy mục dùng chung của test123 + mục chung, KHÔNG thấy mục riêng của Lan');
ok(abbrs(WEB('Lan')) === 'chung1,lan1,tt1', 'NV "Lan" thấy mục riêng CỦA MÌNH + mục test123 + mục chung');
ok(abbrs(WEB('test123')) === 'chung1,tt1', 'người dùng tk test123 thấy mục test123 của chính tk');
ok(abbrs(WEB('Admin', 'admin')) === 'chung1,tt1', 'admin: mục riêng của Lan vẫn KHÔNG hiện (như cũ) nhưng thấy test123 + chung');
ok(abbrs(EXT('Hoa')) === 'chung1,tt1', 'extension (role ext, tên tự khai) cũng thấy mục test123');
ok(abbrs(ANON) === 'chung1', 'ẩn danh KHÔNG thấy mục dùng chung của test123 (chỉ mục chung)');
ok(abbrs({ priv: false, name: 'Mai' }) === 'chung1', 'người gọi không có role (không rõ đăng nhập) → coi như chưa đăng nhập, không thấy mục test123');
const t = ctx.readVietTat_(WEB('Mai')).filter((x) => x.abbr === 'tt1')[0];
ok(t && t.scope === 'me' && t.shared === true && t.owner === 'test123', 'mục test123 trả về kèm shared:true, owner test123, scope me (client không tự coi là mục chung)');
ok(!ctx.readVietTat_(WEB('Lan')).filter((x) => x.abbr === 'lan1')[0].shared, 'mục riêng của chính mình KHÔNG đánh shared');
// tên tài khoản viết khác hoa/thường/khoảng trắng vẫn nhận (so theo _vtKey_)
rows = [row('v1', 'tt1', 'Test 123')]; ok(abbrs(WEB('Mai')) === 'tt1', 'chủ ghi "Test 123" vẫn là tk dùng chung (so khớp bỏ dấu/hoa/khoảng trắng)');
rows = [row('v1', 'tt1', 'test1234')]; ok(abbrs(WEB('Mai')) === '', 'tk "test1234" KHÔNG nhầm là test123');
// mục ghi đè (baseId): của test123 KHÔNG được ẩn mục chung của người khác
rows = [row('T1', 'chung1', ''), row('v9', 'chung1', 'test123', 'T1')];
ok(ctx.readVietTat_(WEB('Mai')).filter((x) => x.scope === 'team').length === 1, 'bản ghi đè của test123 KHÔNG ẩn mục chung gốc với NV khác (Mai vẫn thấy mục chung)');
ok(ctx.readVietTat_(WEB('test123')).filter((x) => x.scope === 'team').length === 0, 'còn người dùng test123 thì mục chung gốc bị bản riêng của họ thay thế (như cũ)');
// Script Property thêm tk dùng chung
rows = [row('v1', 'a1', 'lop_a')]; ok(abbrs(WEB('Mai')) === '', 'chưa khai báo → "lop_a" chỉ chủ thấy');
prop = 'x1, lop_a;y2'; ok(abbrs(WEB('Mai')) === 'a1', 'Script Property VT_SHARED_OWNERS="x1, lop_a;y2" → "lop_a" thành tk dùng chung'); prop = null;
console.log(bad ? '\n' + bad + ' FAIL' : '\nALL VIETTAT-SHARED-OWNER TESTS PASSED'); process.exit(bad ? 1 : 0);

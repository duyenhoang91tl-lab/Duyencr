#!/usr/bin/env node
// Test: AI ĐƯỢC ĐẨY / AI THẤY MẪU TIN NHẮN (MessageTemplates) — chạy hàm THẬT trong gas_v13.js. Duyên 16/12/2026:
//  "nhân viên vẫn được đẩy mẫu lưu lên CRM bình thường · nv vào tài khoản của mình đều xem được · tk test123 là tk dùng chung nên ai dùng cũng xem được · admin duyệt thì nhìn bình thường".
// Quy tắc được khoá: NV (web hoặc extension) đẩy mẫu → status 'pending' (KHÔNG bị chặn); mọi NV đăng nhập thấy mẫu đã duyệt + chờ duyệt của MỌI người; admin thấy hết;
// mẫu bị TỪ CHỐI chỉ chủ (cùng TÊN tài khoản — tk dùng chung = cùng tên nên mọi người dùng tk đó thấy) + admin thấy; ẩn danh chỉ thấy mẫu đã duyệt. Chạy: node tools/test-tpl-visibility.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const fn = (name) => { const i = src.indexOf('\nfunction ' + name + '('); if (i < 0) throw new Error('thieu ' + name); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
let data = [], notified = [];
const sheet = { getDataRange: () => ({ getValues: () => data.map((r) => r.slice()) }), appendRow: (r) => { data.push(r.slice()); }, getLastRow: () => data.length,
  getRange: (r, c) => ({ setValues: (m) => { m.forEach((row, i) => { data[r - 1 + i] = data[r - 1 + i] || []; row.forEach((v, j) => { data[r - 1 + i][c - 1 + j] = v; }); }); }, setValue: (v) => { data[r - 1] = data[r - 1] || []; data[r - 1][c - 1] = v; } }) };
const ctx = { _tplNotifClear_() {}, _tplNotifyPending_: (id, t, a) => notified.push([id, t, a]), jsonOut_: (o) => o, getSheet_: () => sheet, Date, buildPriceCatalogFlat_: () => ({ ok: true, items: [] }), CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) } };
vm.createContext(ctx);
vm.runInContext(src.slice(src.indexOf('var SH_MSG_TPL ='), src.indexOf('function _tplCaller_(')) + ['_stripVN_', '_tplParseExtra_', '_tplRowToObj_', '_tplOwns_', '_tplFoldAcc_', '_tplCatalogIndex_', '_tplClassify_', '_tplGroupList_', 'readMessageTemplates_', 'saveMessageTemplate_'].map(fn).join(''), ctx);
vm.runInContext('var _tplCatIdxMemo_=null;var MSG_TPL_CAT_CACHE_KEY_="tplcat_v1";', ctx);
const H = vm.runInContext('MSG_TPL_HEADERS', ctx); data = [H.slice()];
// Người gọi đúng như _tplCaller_ tạo ra: tài khoản web (role từ sheet Users) · extension (role 'ext', tên tự khai) · ẩn danh
const WEB = (name, role) => ({ role, name, priv: role === 'admin', via: 'web' }), EXT = (n) => ({ role: 'ext', name: n, priv: false, via: 'ext' }), ANON = { role: 'anon', name: '', priv: false, via: 'none' };
const LAN = WEB('Lan', 'cs'), MAI = WEB('Mai', 'cs'), T1 = WEB('test123', 'cs'), T2 = WEB('test123', 'cs'), ADM = WEB('Admin', 'admin');
const save = (c, t, extra) => ctx.saveMessageTemplate_(Object.assign({ title: t, content: 'nd ' + t }, extra || {}), c);
const titles = (c) => ctx.readMessageTemplates_(c).map((x) => x.title + '|' + x.status);
// 1) NV đẩy mẫu: KHÔNG bị chặn, vào hàng chờ duyệt, báo admin
let r = save(LAN, 'Mau Lan');
ok(r.ok === true && r.status === 'pending' && !r.error, 'NV web đẩy mẫu → thành công, status pending (không bị chặn)');
ok(notified.some((n) => n[1] === 'Mau Lan' && n[2] === 'Lan'), 'đẩy mẫu → báo admin duyệt (chuông)');
r = save(T1, 'Mau test123'); ok(r.ok && r.status === 'pending', 'tk dùng chung test123 đẩy mẫu → pending, không bị chặn');
r = save(EXT('Hoa'), 'Mau extension'); ok(r.ok && r.status === 'pending', 'extension (không đăng nhập web, tên tự khai) đẩy mẫu → pending');
// 2) Ai thấy gì
const all = ['Mau Lan|pending', 'Mau extension|pending', 'Mau test123|pending'].sort();
ok(JSON.stringify(titles(MAI).sort()) === JSON.stringify(all), 'NV khác (tài khoản riêng "Mai") thấy mẫu chờ duyệt của MỌI người, gồm mẫu test123');
ok(JSON.stringify(titles(T2).sort()) === JSON.stringify(all), 'người dùng tk test123 (tên giống nhau) thấy đủ');
ok(JSON.stringify(titles(ADM).sort()) === JSON.stringify(all), 'admin thấy tất cả như bình thường');
ok(JSON.stringify(titles(EXT('Ai-do'))) !== '[]' && titles(EXT('Ai-do')).length === 3, 'extension (role "ext") cũng thấy mẫu chờ duyệt');
ok(titles(ANON).length === 0, 'ẩn danh (không đăng nhập, không có khoá extension) KHÔNG thấy mẫu chưa duyệt');
// 3) Admin duyệt → mọi người (kể cả ẩn danh) thấy mẫu đã duyệt
const row = (t) => data.findIndex((x) => x[1] === t);
data[row('Mau Lan')][9] = 'approved';
ok(titles(ANON).join() === 'Mau Lan|approved', 'sau khi admin duyệt: ẩn danh thấy đúng mẫu đã duyệt');
ok(titles(MAI).indexOf('Mau Lan|approved') >= 0, 'NV vẫn thấy mẫu đã duyệt');
// 4) Từ chối: chỉ chủ (cùng tên tài khoản) + admin thấy
data[row('Mau test123')][9] = 'rejected'; data[row('Mau Lan')][9] = 'pending';
ok(titles(T2).indexOf('Mau test123|rejected') >= 0, 'mẫu test123 bị từ chối: MỌI người dùng tk test123 vẫn thấy (cùng tên) để sửa lại');
ok(titles(MAI).every((x) => x.indexOf('Mau test123') !== 0), 'mẫu bị từ chối của test123: NV khác KHÔNG thấy');
ok(titles(ADM).indexOf('Mau test123|rejected') >= 0, 'admin thấy cả mẫu bị từ chối');
// 5) NV sửa được mẫu CHỜ DUYỆT của chính mình (đẩy lại), nhưng không sửa mẫu đã duyệt / mẫu người khác
const idLan = data[row('Mau Lan')][0];
r = ctx.saveMessageTemplate_({ id: idLan, title: 'Mau Lan v2', content: 'nd moi' }, LAN); ok(r.ok && r.status === 'pending', 'NV sửa mẫu chờ duyệt CỦA MÌNH → được, vẫn pending');
r = ctx.saveMessageTemplate_({ id: idLan, title: 'hack', content: 'x' }, MAI); ok(r.error && r.code === 'FORBIDDEN', 'NV khác KHÔNG sửa được mẫu của người ta');
const idT = data[row('Mau test123')][0]; r = ctx.saveMessageTemplate_({ id: idT, title: 'Mau test123 v2', content: 'x' }, T2); ok(r.ok, 'người khác dùng chung tk test123 sửa được mẫu test123 (cùng tên chủ)');
// 6) Chỉ admin được tạo thẳng "đã duyệt"
r = save(ADM, 'Mau chuan'); ok(r.ok && r.status === 'approved', 'admin tạo mẫu → approved luôn');
r = save(LAN, 'Lan tu duyet', { status: 'approved' }); ok(r.status === 'pending', 'NV gửi kèm status=approved → vẫn pending (không tự duyệt được)');
console.log(bad ? '\n' + bad + ' FAIL' : '\nALL TPL-VISIBILITY TESTS PASSED'); process.exit(bad ? 1 : 0);

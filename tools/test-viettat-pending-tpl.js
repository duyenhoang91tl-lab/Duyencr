#!/usr/bin/env node
// Test (16/12/2026): MẪU TIN CHỜ DUYỆT HIỆN TRONG VIẾT TẮT cho NV đã đăng nhập (Duyên: "cho nhân viên vẫn được đẩy mẫu lưu lên CRM bình thường, nv vào tk của mình đều xem được").
// Chạy hàm THẬT saveMessageTemplate_ + readVietTat_ + _vtFromTemplates_. Giữ nguyên: ẩn danh chỉ thấy mẫu ĐÃ DUYỆT; mẫu bị từ chối không hiện; mẫu chờ duyệt không chiếm viết tắt của mẫu đã duyệt. Chạy: node tools/test-viettat-pending-tpl.js
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync(__dirname + '/../gas_v13.js', 'utf8');
function fn(name) { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('thieu ' + name); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } }
function line(re) { const m = re.exec(src); if (!m) throw new Error('thieu dong ' + re); return m[0]; }
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const consts = [
  line(/var SH_VIETTAT = [^\n]*;/), line(/var VIETTAT_HEADERS = \[[^\]]*\];/), line(/var VIETTAT_MAX_AUDIOS = [^\n]*;/), 'var VIETTAT_MAX_IMAGES=50,VIETTAT_NHOM_MAX=100;',   // 15/11: lay hang so THAT tu gas_v13.js (them cot audios o r[9]) thay vi chep tay de khoi lech
  line(/var MSG_TPL_HEADERS = \[[^\]]*\];/), line(/var MSG_TPL_APPROVER_ROLES_ = \[[^\]]*\];/), line(/var MSG_TPL_STATUS_ = \{[^}]*\};/),
  line(/var VIETTAT_TPL_MAX = [^\n]*;/), line(/var VIETTAT_TPL_NHOM_PENDING = [^\n]*;/), line(/var VIETTAT_TPL_ONLY_ADMIN = [^\n]*;/), 'var SH_MSG_TPL="MessageTemplates",SH_USER="Users";'
].join('\n');
const fns = ['_vtIsSharedOwner_','_stripVN_', '_vtKey_', '_vtNhom_', '_vtImgsFromCell_', '_vtAudsFromCell_', '_vtSame_', '_vtRowToObj_', '_vtIsSharedOwner_', 'readVietTat_', '_vtAdminKeys_', '_vtTplImgId_', '_vtTplKeyword_', '_vtFromTemplates_',
  '_tplParseExtra_', '_tplSanitizeExtra_', '_tplRowToObj_', '_tplOwns_', '_tplCheckAbbr_', 'saveMessageTemplate_', 'setTemplateAbbr_'].map(fn).join('\n');
// sheet gia theo ten (dung chung cho MessageTemplates va VietTat)
const mk = (name) => { const s = { rows: [], hdr: name === 'VietTat' ? ['id'] : null };
  return { rows: s.rows,
    getLastRow: () => s.rows.length + 1, getDataRange: () => ({ getValues: () => [vm.runInContext(name === 'VietTat' ? 'VIETTAT_HEADERS' : 'MSG_TPL_HEADERS', ctx)].concat(s.rows.map(r => r.slice())) }),
    getRange: (r, c, n, w) => ({ getValues: () => s.rows.slice(r - 2, r - 2 + n).map(x => x.slice(c - 1, c - 1 + w)), setValue: (v) => { s.rows[r - 2][c - 1] = v; }, setValues: (m) => { m.forEach((row, i) => row.forEach((v, j) => { s.rows[r - 2 + i][c - 1 + j] = v; })); } }),
    appendRow: (r) => s.rows.push(r.slice()) }; };
const SH = { VietTat: null, MessageTemplates: null };
const ctx = { JSON, Object, Array, String, Number, Date, Math, Error, isNaN,
  getSheet_: (name) => SH[name], getCrmSS_: () => ({ getSheetByName: () => ({}) }), readUsers_: () => [{ username: 'duyenht', name: 'Duyên HT', role: 'admin', active: true }],
  jsonOut_: (o) => o, _tplNotifyPending_: () => 1 };
vm.createContext(ctx); vm.runInContext(consts + '\n' + fns, ctx);
SH.VietTat = mk('VietTat'); SH.MessageTemplates = mk('MessageTemplates');

const admin = { priv: true, name: 'Duyên HT', via: 'web', role: 'admin' }, lan = { priv: false, name: 'Lan', via: 'web', role: 'cs' }, mai = { priv: false, name: 'Mai', via: 'web', role: 'cs' }, ext = { priv: false, name: 'Hoa', via: 'ext', role: 'ext' }, anon = { priv: false, name: '', via: 'none', role: 'anon' };
const save = (d, c) => ctx.saveMessageTemplate_(d, c);
const tplRows = SH.MessageTemplates.rows, H = vm.runInContext('MSG_TPL_HEADERS', ctx), ST = H.indexOf('status');
const fromTpl = (c) => ctx.readVietTat_(c).filter((x) => x.fromTpl);
const byAbbr = (c, a) => fromTpl(c).filter((x) => x.abbr === a)[0];
// Dữ liệu: admin tạo mẫu đã duyệt "Bảo hành" (abbr bh), Lan (NV) đẩy 2 mẫu → chờ duyệt, 1 trong 2 bị từ chối
let r = save({ title: 'Bảo hành', content: 'Dạ bảo hành 12 tháng ạ', abbr: 'bh' }, admin); ok(r.ok && r.status === 'approved', 'admin tạo mẫu → đã duyệt');
r = save({ title: 'Chào khách mới', content: 'Dạ em chào chị ạ', abbr: 'ckm' }, lan); ok(r.ok && r.status === 'pending', 'NV Lan đẩy mẫu → chờ duyệt');
const rPend2 = save({ title: 'Nội dung xấu', content: 'x y z', abbr: 'xau' }, lan);
tplRows.filter((x) => x[1] === 'Nội dung xấu')[0][ST] = 'rejected';
// 1) NV khác (Mai) + extension + admin thấy mẫu CHỜ DUYỆT trong Viết tắt
[['NV Mai', mai], ['extension', ext], ['admin', admin], ['Lan (chủ mẫu)', lan]].forEach(([n, c]) => {
  const x = byAbbr(c, 'ckm'); ok(!!x && x.pending === true, n + ': thấy mẫu CHỜ DUYỆT "ckm" trong Viết tắt, có cờ pending:true');
  ok(!!x && x.nhom.indexOf('Mẫu tin chờ duyệt') === 0, n + ': nằm thư mục "Mẫu tin chờ duyệt" (không lẫn mẫu đã duyệt)');
});
ok(!!byAbbr(mai, 'bh') && byAbbr(mai, 'bh').pending === false && byAbbr(mai, 'bh').nhom.indexOf('Mẫu tin') === 0 && byAbbr(mai, 'bh').nhom.indexOf('chờ duyệt') < 0, 'mẫu ĐÃ DUYỆT vẫn như cũ: thư mục "Mẫu tin", pending:false');
// 2) Ẩn danh: chỉ mẫu đã duyệt
ok(fromTpl(anon).map((x) => x.abbr).join() === 'bh', 'ẩn danh chỉ thấy mẫu ĐÃ DUYỆT (bh), không thấy ckm');
ok(fromTpl({ priv: false, name: 'Mai' }).map((x) => x.abbr).join() === 'bh', 'người gọi không rõ role → như ẩn danh (an toàn)');
// 3) Mẫu bị từ chối không hiện với ai (kể cả chủ, admin)
ok(!byAbbr(lan, 'xau') && !byAbbr(admin, 'xau') && !byAbbr(mai, 'xau'), 'mẫu BỊ TỪ CHỐI "xau" không hiện trong Viết tắt với bất kỳ ai');
// 4) Chờ duyệt KHÔNG chiếm viết tắt của mẫu đã duyệt (kể cả mẫu chờ duyệt tạo TRƯỚC / xin trùng tên)
r = save({ title: 'Trùng tên', content: 'noi dung cho', abbr: 'bh' }, lan); ok(r.error && r.code === 'ABBR', 'xin trùng viết tắt "bh" với mẫu đã duyệt → bị chặn khi lưu (như cũ)');
const pendRow = tplRows.filter((x) => x[1] === 'Chào khách mới')[0]; const apprRow = tplRows.filter((x) => x[1] === 'Bảo hành')[0];
pendRow[15] = 'bh'; pendRow[ST] = 'pending'; apprRow[15] = 'bh';   // giả lập dữ liệu cũ: cả hai cùng abbr 'bh', mẫu chờ duyệt cập nhật SAU
tplRows.forEach((x) => { if (x[1] === 'Chào khách mới') x[H.indexOf('updatedAt')] = '2030-01-01T00:00:00Z'; });
ok(byAbbr(mai, 'bh') && byAbbr(mai, 'bh').pending === false, 'cùng abbr "bh": mẫu ĐÃ DUYỆT giữ "bh" dù mẫu chờ duyệt mới hơn');
ok(fromTpl(mai).filter((x) => x.pending).every((x) => x.abbr !== 'bh'), 'mẫu chờ duyệt phải đổi sang tên suy ra (không đè "bh")');
// 5) Admin duyệt xong → hết cờ pending, chuyển thư mục "Mẫu tin"
pendRow[15] = 'ckm'; pendRow[ST] = 'approved';
ok(byAbbr(mai, 'ckm') && byAbbr(mai, 'ckm').pending === false && byAbbr(mai, 'ckm').nhom.indexOf('chờ duyệt') < 0, 'sau khi admin duyệt: "ckm" hết pending, về thư mục "Mẫu tin"');
ok(fromTpl(anon).map((x) => x.abbr).sort().join() === 'bh,ckm', 'ẩn danh giờ thấy cả 2 mẫu đã duyệt');
// 6) Giới hạn VIETTAT_TPL_MAX: mẫu đã duyệt được ưu tiên, chờ duyệt không đẩy mẫu đã duyệt ra
vm.runInContext('VIETTAT_TPL_MAX = 3;', ctx);
pendRow[ST] = 'pending'; const base = tplRows.length;
for (let i = 0; i < 4; i++) { const t = tplRows[0].slice(); t[0] = 'mt_p' + i; t[1] = 'Cho duyet ' + i; t[15] = 'p' + i; t[ST] = 'pending'; t[H.indexOf('updatedAt')] = '2031-01-0' + (i + 1) + 'T00:00:00Z'; tplRows.push(t); }
const got = fromTpl(mai); ok(got.length === 3 && got.some((x) => x.abbr === 'bh'), 'đầy hạn mức (3): mẫu đã duyệt "bh" vẫn nằm trong danh sách, chỉ mẫu chờ duyệt bị cắt bớt');
console.log(bad ? '\n' + bad + ' FAIL' : '\nALL VIETTAT-PENDING-TPL TESTS PASSED'); process.exit(bad ? 1 : 0);

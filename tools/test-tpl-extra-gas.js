#!/usr/bin/env node
// Test (Duyên 05/12/2026): ĐÍNH KÈM THEO TỪNG KHỐI của mẫu tin (cột `extra`): ảnh ≤4/khối, file ≤6/khối (audio .aac, PDF…), cờ 'yêu cầu địa chỉ'.
// Kiểm: làm sạch (chỉ nhận link Drive do hệ thống tạo), lưu/đọc/giữ nguyên khi không gửi extra, cột images cũ (CRM web) tự suy ra, upload mở rộng định dạng. Chạy: node tools/test-tpl-extra-gas.js
const fs = require('fs'), vm = require('vm');
const SRC = fs.readFileSync(__dirname + '/../gas_v13.js', 'utf8');
const fn = (src, name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('thieu ' + name); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
const line = (src, re) => { const m = re.exec(src); if (!m) throw new Error('thieu dong ' + re); return m[0]; };
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
function build(src) {
  const consts = [line(src, /var MSG_TPL_HEADERS = \[[^\]]*\];/), line(src, /var MSG_TPL_APPROVER_ROLES_ = \[[^\]]*\];/), line(src, /var MSG_TPL_STATUS_ = \{[^}]*\};/), line(src, /var TPL_FILE_URL_RE_ = [^\n]*;/),
    line(src, /var TPL_UPLOAD_MIME_RE_ = [^\n]*;/), line(src, /var TPL_UPLOAD_MAX_B64_ = [^\n]*;/), line(src, /var MSG_TPL_IMG_FOLDER_NAME_ = [^\n]*;/), line(src, /var TPL_FILE_FETCH_MAX_ = [^\n]*;/), 'var SH_MSG_TPL="MessageTemplates";'].join('\n');
  const fns = ['_tplParseExtra_', '_tplSanitizeExtra_', '_tplRowToObj_', '_tplOwns_', '_tplCheckAbbr_', 'saveMessageTemplate_', 'uploadTemplateImage_', 'templateFile_'].map(n => fn(src, n)).join('\n');
  const rows = [];
  const sheet = { getDataRange: () => ({ getValues: () => [vm.runInContext('MSG_TPL_HEADERS', ctx)].concat(rows.map(r => r.slice())) }),
    getRange: (r, c, n, w) => ({ setValue: (v) => { rows[r - 2][c - 1] = v; }, setValues: (m) => { m.forEach((row, i) => row.forEach((v, j) => { rows[r - 2 + i][c - 1 + j] = v; })); } }), appendRow: (r) => rows.push(r.slice()) };
  const drive = { folders: 0, created: [], err: null, files: {}, fetched: [] };
  const ctx = { JSON, Object, Array, String, Number, Date, Math, Error, isNaN, RegExp, getSheet_: () => sheet, jsonOut_: (o) => o, _tplNotifyPending_: () => 1,
    Utilities: { base64Decode: (b) => Buffer.from(b, 'base64'), base64Encode: (b) => Buffer.from(b).toString('base64'), newBlob: (bytes, mime, name) => ({ bytes, mime, name }) },
    DriveApp: { getFileById: (id) => { drive.fetched.push(id); if (drive.err) throw new Error(drive.err); const f = drive.files[id] || { size: 5, mime: 'image/jpeg', name: 'x.jpg' }; return { getSize: () => f.size, getName: () => f.name, getBlob: () => ({ getBytes: () => Buffer.from('hello'), getContentType: () => f.mime }) }; }, Access: { ANYONE_WITH_LINK: 1 }, Permission: { VIEW: 1 }, getFoldersByName: () => ({ hasNext: () => true, next: () => ({ createFile: (b) => { if (drive.err) throw new Error(drive.err); drive.created.push(b); return { getId: () => 'FILEID' + String(drive.created.length).padStart(12, '0'), setSharing: () => 1 }; } }) }) } };
  vm.createContext(ctx); vm.runInContext(consts + '\n' + fns, ctx);
  return { ctx, rows, drive };
}
const U = (id, ex) => 'https://drive.google.com/uc?export=' + (ex || 'view') + '&id=' + id;
function suite(src) {
  const { ctx, rows, drive } = build(src);
  const admin = { priv: true, name: 'Duyên HT', via: 'web' }, cs = { priv: false, name: 'Hoa', via: 'web' };
  const save = (d, c) => ctx.saveMessageTemplate_(d, c || admin);
  const H = vm.runInContext('MSG_TPL_HEADERS', ctx);
  ok(H[16] === 'extra' && H.length === 17, 'MSG_TPL_HEADERS co cot extra o vi tri 17');
  // --- làm sạch
  const I = n => U('IMG' + String(n).padStart(12, '0')), F = n => ({ n: 'file' + n + '.aac', u: U('AUD' + String(n).padStart(12, '0'), 'download'), m: 'audio/aac' });
  const san = o => JSON.parse(ctx._tplSanitizeExtra_(o));
  let s = san({ blocks: [{ k: 'address', i: [I(1), 'http://evil.com/x.jpg', 'javascript:alert(1)', U('abc'), 'https://drive.google.com/uc?export=view&id=GOOD123456789&x=1', I(2), I(3), I(4), I(5), I(6)], f: [F(1), { n: 'bad', u: 'https://evil.com/a.pdf', m: 'application/pdf' }, F(2), F(3), F(4), F(5), F(6), F(7)] }, { k: 'weird', i: [], f: [] }] });
  ok(s.blocks[0].k === 'address' && s.blocks[1].k === '', 'k chi nhan "address", con lai rong');
  ok(s.blocks[0].i.length === 4 && s.blocks[0].i.every(u => /^https:\/\/drive\.google\.com\/uc\?export=view&id=IMG/.test(u)), 'anh: bo link la/nguy hiem/sai dang, toi da 4 / khoi (giu 4 anh hop le dau tien)');
  ok(s.blocks[0].f.length === 6 && s.blocks[0].f.every(f => /AUD/.test(f.u)), 'file: bo link la, toi da 6 / khoi');
  ok(ctx._tplSanitizeExtra_('x') === '{"blocks":[]}' && ctx._tplSanitizeExtra_(null) === '{"blocks":[]}', 'extra khong phai object -> rong');
  ok(san({ blocks: Array.from({ length: 25 }, () => ({})) }).blocks.length === 20, 'toi da 20 khoi');
  const big = { blocks: Array.from({ length: 20 }, (_, b) => ({ f: Array.from({ length: 6 }, (_, k) => ({ n: 'n'.repeat(120), u: U('X' + String(b * 6 + k).padStart(10, '0') + 'a'.repeat(200), 'download'), m: 'm'.repeat(80) })) })) };
  ok(ctx._tplSanitizeExtra_(big) === null, 'qua 45.000 ky tu -> null (khong ghi)');
  ok(ctx._tplParseExtra_('{bad').blocks.length === 0 && ctx._tplParseExtra_('').blocks.length === 0 && ctx._tplParseExtra_('{"blocks":[{"i":[]}]}').blocks.length === 1, '_tplParseExtra_ chiu loi / rong');
  // --- lưu / đọc
  const ex1 = { blocks: [{ k: '', i: [I(1), I(2)], f: [F(1)] }, { k: 'address', i: [], f: [] }] };
  let r = save({ title: 'Mau A', content: 'Dong 1\nDong 2', extra: ex1 });
  ok(r.ok && rows.length === 1 && rows[0].length === 17, 'tao moi co extra -> hang 17 cot');
  const back = ctx._tplRowToObj_(rows[0]);
  ok(back.extra.blocks.length === 2 && back.extra.blocks[0].i.length === 2 && back.extra.blocks[0].f[0].m === 'audio/aac' && back.extra.blocks[1].k === 'address', 'doc lai extra dung theo tung khoi');
  ok(JSON.stringify(back.images) === JSON.stringify([I(1), I(2)]), 'cot images cu (CRM web) tu suy ra tu anh cac khoi');
  ok(ctx._tplRowToObj_(rows[0].slice(0, 16)).extra.blocks.length === 0, 'hang cu 16 cot -> extra rong');
  // sửa KHÔNG gửi extra -> giữ nguyên
  const id = r.id, keep = rows[0][16];
  r = save({ id, title: 'Mau A sua', content: 'Dong 1\nDong 2\nDong 3' });
  ok(r.ok && rows[0][16] === keep && rows[0][1] === 'Mau A sua', 'sua khong gui extra (CRM web / extension cu) -> GIU NGUYEN dinh kem');
  r = save({ id, title: 'Mau A sua', content: 'Dong 1\nDong 2', extra: null });
  ok(r.ok && rows[0][16] === keep, 'extra:null cung giu nguyen');
  r = save({ id, title: 'Mau A', content: 'Dong 1', extra: { blocks: [{ i: [I(9)] }] } });
  ok(r.ok && ctx._tplRowToObj_(rows[0]).extra.blocks[0].i[0] === I(9) && ctx._tplRowToObj_(rows[0]).images[0] === I(9), 'gui extra moi -> ghi de + cap nhat images cu');
  r = save({ id, title: 'Mau A', content: 'Dong 1', extra: { blocks: [] } });
  ok(r.ok && ctx._tplRowToObj_(rows[0]).extra.blocks.length === 0 && ctx._tplRowToObj_(rows[0]).images.length === 0, 'gui extra rong -> xoa het dinh kem');
  const n0 = rows.length, before = rows[0][16];
  r = save({ id, title: 'Mau A', content: 'x', extra: big });
  ok(r.error && r.code === 'EXTRA' && rows[0][16] === before && rows.length === n0, 'extra qua lon -> loi EXTRA, KHONG ghi');
  // nhân viên: đề xuất mẫu mới có đính kèm -> pending; sửa mẫu pending của mình ghi extra
  r = save({ title: 'Mau CS', content: 'Chao', extra: { blocks: [{ f: [F(2)] }] } }, cs);
  ok(r.ok && r.status === 'pending' && rows[rows.length - 1][16].indexOf('AUD') > 0, 'nhan vien de xuat mau co file -> pending, luu extra');
  r = save({ id: r.id, title: 'Mau CS', content: 'Chao', extra: { blocks: [{ f: [F(3)] }] } }, cs);
  ok(r.ok && rows[rows.length - 1][16].indexOf('AUD' + String(3).padStart(12, '0')) > 0, 'nhan vien sua mau pending cua minh -> ghi extra moi');
  // --- upload mở rộng
  const up = (b64, name, mime, caller) => ctx.uploadTemplateImage_(b64, name, mime, caller === undefined ? { role: 'ext' } : caller);
  const b = Buffer.from('hello').toString('base64');
  let u = up(b, 'a.jpg', 'image/jpeg'); ok(u.ok && /export=view&id=/.test(u.url) && u.mime === 'image/jpeg', 'anh jpeg: url view');
  u = up(b, 'VÒNG CUỐN.aac', 'audio/aac'); ok(u.ok && /export=download&id=/.test(u.url) && /^V_NG_CU_N\.aac$/.test(u.name) && u.mime === 'audio/aac', 'audio .aac: url download, ten file duoc lam sach');
  u = up(b, 'bg.pdf', 'application/pdf'); ok(u.ok && /download/.test(u.url), 'PDF duoc phep');
  u = up(b, 'x.html', 'text/html'); ok(!u.ok && /khong ho tro/.test(u.error), 'text/html bi tu choi');
  u = up(b, 'x.exe', 'application/x-msdownload'); ok(!u.ok, 'exe bi tu choi');
  u = up(b, 'x.svg', 'image/svg+xml'); ok(!u.ok, 'svg (co the chua script) bi tu choi');
  u = up(b, 'a.jpg', 'image/jpeg', { role: 'anon' }); ok(!u.ok && /dang nhap/.test(u.error), 'an danh bi chan');
  u = up('A'.repeat(12000001), 'big.jpg', 'image/jpeg'); ok(!u.ok && /qua lon/.test(u.error), 'tep qua lon bi tu choi');
  // --- templateFile_: chi phuc vu tep nam trong extra cua mau (khong bi tu choi)
  const idImg = 'IMG' + String(77).padStart(12, '0'), idAud = 'AUD' + String(78).padStart(12, '0'), idRej = 'REJ' + String(79).padStart(12, '0'), idNo = 'NOP' + String(80).padStart(12, '0');
  rows.length = 0; drive.fetched.length = 0;
  save({ title: 'Co tep', content: 'a\nb', extra: { blocks: [{ i: [U(idImg)] }, { f: [{ n: 'v.aac', u: U(idAud, 'download'), m: 'audio/aac' }] }] } });
  save({ title: 'Mau bi tu choi', content: 'x', extra: { blocks: [{ i: [U(idRej)] }] } }); rows[rows.length - 1][vm.runInContext('MSG_TPL_HEADERS.indexOf("status")', ctx)] = 'rejected';
  const tf = (id) => ctx.templateFile_(id);
  let r2 = tf(idImg); ok(r2.ok && r2.base64 === Buffer.from('hello').toString('base64') && r2.mimeType === 'image/jpeg' && r2.name === 'x.jpg', 'templateFile_: anh nam trong extra -> tra base64 + mime + ten');
  drive.files[idAud] = { size: 9, mime: 'audio/aac', name: 'v.aac' }; r2 = tf(idAud); ok(r2.ok && r2.mimeType === 'audio/aac' && r2.name === 'v.aac', 'templateFile_: tep trong danh sach f (audio) cung duoc phep');
  drive.fetched.length = 0; r2 = tf(idNo); ok(!r2.ok && r2.code === 'FORBIDDEN' && !drive.fetched.length, 'templateFile_: ID khong thuoc mau nao -> FORBIDDEN, KHONG cham Drive');
  drive.fetched.length = 0; r2 = tf(idRej); ok(!r2.ok && r2.code === 'FORBIDDEN' && !drive.fetched.length, 'templateFile_: tep cua mau bi tu choi -> FORBIDDEN');
  ok(!tf('abc').ok && !tf('').ok && !tf("x'; DROP").ok, 'templateFile_: ID sai dinh dang bi tu choi');
  drive.files[idImg] = { size: 9 * 1024 * 1024 + 1, mime: 'image/jpeg', name: 'big.jpg' }; r2 = tf(idImg); ok(!r2.ok && /qua lon/.test(r2.error), 'templateFile_: tep > ~9MB bi tu choi'); delete drive.files[idImg];
  drive.err = 'Quota exceeded'; r2 = tf(idImg); ok(!r2.ok && /Quota/.test(r2.error), 'templateFile_: loi Drive tra loi gon'); drive.err = null;
  drive.err = 'Quota exceeded'; u = up(b, 'a.jpg', 'image/jpeg'); ok(!u.ok && /Quota/.test(u.error), 'loi Drive tra loi gon, khong nem ngoai le'); drive.err = null;
  u = up(b, 'a.jpg', ''); ok(u.ok, 'khong gui mime -> mac dinh image/jpeg (tuong thich CRM web cu)');
}
suite(SRC); console.log(bad ? '❌ ' + bad + ' lỗi' : '✅ test-tpl-extra-gas: đạt'); if (bad) process.exit(1);
const muts = [
  ['bo kiem tra link Drive', s => s.replace("filter(function (u) { return TPL_FILE_URL_RE_.test(u); }).slice(0, 4)", "filter(function (u) { return !!u; }).slice(0, 4)")],
  ['khong ghi extra khi sua (admin)', s => s.replace("        if (extraSet) sh.getRange(i + 1, MSG_TPL_HEADERS.indexOf('extra') + 1).setValue(extraJson);\n        return jsonOut_({ ok: true, id: cur.id, status: cur.status });", "        return jsonOut_({ ok: true, id: cur.id, status: cur.status });")],
  ['sua khong gui extra van xoa', s => s.replace("var extraSet = (data.extra !== undefined && data.extra !== null && typeof data.extra === 'object');", "var extraSet = true;")],
  ['upload nhan moi dinh dang', s => s.replace("if (!TPL_UPLOAD_MIME_RE_.test(mimeType)) return", "if (false) return")],
  ['khong suy ra images cu', s => s.replace("if (!Array.isArray(data.images)) { var legacyImgs", "if (false) { var legacyImgs")],
  ['templateFile_ bo kiem tra thuoc mau', s => s.replace("if (!allowed) return { ok: false, error: 'Tep nay khong thuoc mau tin nao'", "if (false) return { ok: false, error: 'Tep nay khong thuoc mau tin nao'")],
  ['templateFile_ van phuc vu mau bi tu choi', s => s.replace("if (String(vals[i][si] || '') === 'rejected') continue;", "")],
  ['templateFile_ bo gioi han kich thuoc', s => s.replace("if (file.getSize() > TPL_FILE_FETCH_MAX_)", "if (false)")],
  ['khong chan extra qua lon', s => s.replace("if (extraJson === null) return jsonOut_({ error: 'Tep dinh kem qua nhieu", "if (false) return jsonOut_({ error: 'Tep dinh kem qua nhieu")],
];
let mb = 0;
muts.forEach(([n, f]) => { const m = f(SRC); if (m === SRC) { console.log('❌ mutation không áp dụng:', n); mb++; return; } const so = console.log; let c = false; console.log = () => {}; const b0 = bad; try { bad = 0; suite(m); c = bad > 0; } catch (e) { c = true; } bad = b0; console.log = so; console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) mb++; });
process.exit(mb ? 1 : 0);

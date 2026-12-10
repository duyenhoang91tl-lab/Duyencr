#!/usr/bin/env node
// Test (2026-12-09): BẢN RIÊNG GHI ĐÈ MỤC CHUNG + ĐỀ XUẤT ĐỔI THƯ MỤC/CHỦ ĐỀ (Duyên: "sale chỉnh thư mục/chủ đề cá nhân, admin duyệt mới áp cho cả team").
// Chạy HÀM THẬT trong gas_v13.js với sheet giả: saveVietTat_ (baseId) · readVietTat_ (ẩn mục chung gốc với đúng người) · vietTatPropose_ (nhomSet) · vietTatDecide_ (áp thư mục + xoá bản riêng).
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
  const sh = { rows: [headers.slice()].concat((rows || []).map(r => r.slice())), appendRow(r) { this.rows.push(r.slice()); }, deleteRow(n) { this.rows.splice(n - 1, 1); },
    getLastRow() { return this.rows.length; }, getDataRange() { const t = this; return { getValues: () => t.rows.map(r => r.slice()) }; },
    getRange(r, c, n, w) { const t = this; n = n || 1; w = w || 1; return {
      getValues: () => { const o = []; for (let i = 0; i < n; i++) { const x = t.rows[r - 1 + i] || []; const q = x.slice(c - 1, c - 1 + w); while (q.length < w) q.push(''); o.push(q); } return o; },
      setValues: v => { v.forEach((x, i) => { const cur = t.rows[r - 1 + i] || (t.rows[r - 1 + i] = []); while (cur.length < c - 1 + x.length) cur.push(''); x.forEach((y, k) => { cur[c - 1 + k] = y; }); }); },
      setValue: y => { const cur = t.rows[r - 1] || (t.rows[r - 1] = []); while (cur.length < c) cur.push(''); cur[c - 1] = y; } }; } };
  S[name] = sh; return sh;
}
const J = o => JSON.parse(o.getContent());
const VT = ctx.VIETTAT_HEADERS, TPL = ctx.MSG_TPL_HEADERS;
const IMG = 'IMGAAAAAAAAAAAAAAAA';
const vtRow = (id, nhom, abbr, kw, opts, owner, upd, base, imgs) => { const r = new Array(VT.length).fill(''); r[0] = id; r[1] = nhom; r[2] = abbr; r[3] = kw; r[4] = JSON.stringify(opts); r[5] = owner; r[7] = upd; r[8] = JSON.stringify(imgs || []); r[10] = base || ''; return r; };
const tplRow = (id, title, content, status, upd, abbr, nhom) => { const r = new Array(TPL.length).fill(''); r[0] = id; r[1] = title; r[2] = content; r[6] = upd; r[9] = status; r[13] = nhom || ''; r[15] = abbr || ''; return r; };
function reset() {
  Object.keys(S).forEach(k => delete S[k]);
  mk(ctx.SH_VIETTAT, VT, [vtRow('vt_1', 'Túi tiền', '1TCchao', 'chào', ['Dạ em chào chị'], '', '2026-11-01T00:00:00.000Z', '', [{ id: IMG, name: 'a.jpg' }]),
    vtRow('vt_2', 'Chung', 'riengMai', '', ['của Mai'], 'Mai', '2026-11-01T00:00:00.000Z'), vtRow('vt_3', 'Lắc kim', 'ch', '', ['Chào chung'], '', '2026-11-01T00:00:00.000Z')]);
  mk(ctx.SH_MSG_TPL, TPL, [tplRow('7', 'Chào khách', 'Nội dung mẫu 7 gốc', 'approved', '2026-11-02T00:00:00.000Z', 'chao', 'Nhẫn'), tplRow('8', 'Mẫu chờ', 'đang chờ', 'pending', '2026-11-02T00:00:00.000Z')]);
  mk(ctx.SH_NOTIF, ctx.NOTIF_HEADERS, []);
  mk(ctx.SH_VT_PROP, ctx.VT_PROP_HEADERS, []);
}
reset();
ctx.__S = S;
vm.runInContext(`
  getCrmSS_ = function() { return { getSheetByName: function(n) { return __S[n] || null; } }; };
  getSheet_ = function(n, h) { if (!__S[n]) throw new Error('thieu sheet ' + n); return __S[n]; };
  jsonOut_ = function(o) { return { getContent: function() { return JSON.stringify(o); } }; };
  LockService = { getScriptLock: function() { return { tryLock: function() { return true; }, releaseLock: function() {} }; } };
  readUsers_ = function() { return [ { username: 'duyenht', name: 'Duyên HT', role: 'admin', active: true }, { username: 'cs_lan', name: 'Lan', role: 'cs', active: true } ]; };
  _vtBannedErr_ = function() { return null; };
`, ctx);
const ADMIN = { priv: true, name: 'Duyên HT', role: 'admin' }, LAN = { priv: false, name: 'Lan' }, HOA = { priv: false, name: 'Hoa' };
const SAVE = (d, c) => J(ctx.saveVietTat_(d, c)), READ = c => ctx.readVietTat_(c), P = (d, c) => J(ctx.vietTatPropose_(d, c)), D = (d, c) => J(ctx.vietTatDecide_(d, c));
const vtRows = () => S[ctx.SH_VIETTAT].rows.slice(1), ids = (arr) => arr.map(x => x.id).sort().join(',');
const copiesOf = (who) => vtRows().filter(r => String(r[5]) === who && r[10]);

ok(VT.indexOf('baseId') === 10 && VT.length === 11, 'sheet VietTat có thêm cột baseId ở cuối (cột 11) — sheet cũ tự bổ sung cột, dữ liệu cũ giữ nguyên');
// ---------- 1) tạo bản riêng ghi đè mục chung ----------
let r = SAVE({ scope: 'me', baseId: 'vt_1', abbr: '1TCchao', keyword: 'chào', nhom: 'Túi tiền/Cổ', options: ['Dạ em chào chị ạ (bản Lan)'], images: [{ id: IMG, name: 'a.jpg' }] }, LAN);
ok(r.ok && /^vt_/.test(r.id) && r.baseId === 'vt_1', 'Lan lưu bản RIÊNG của mục chung vt_1: ' + JSON.stringify(r));
const c1 = vtRows().find(x => x[0] === r.id);
ok(c1[5] === 'Lan' && c1[10] === 'vt_1' && c1[1] === 'Túi tiền/Cổ' && JSON.parse(c1[8])[0].id === IMG, 'dòng bản riêng: owner Lan, baseId vt_1, thư mục mới "Túi tiền/Cổ", ảnh giữ (ảnh của mục chung gốc không phải kiểm tra Drive lại)');
ok(vtRows().find(x => x[0] === 'vt_1')[1] === 'Túi tiền' && JSON.parse(vtRows().find(x => x[0] === 'vt_1')[4])[0] === 'Dạ em chào chị', 'mục CHUNG gốc KHÔNG bị đổi (sửa cá nhân không đụng cả team)');
const lanList = READ(LAN), hoaList = READ(HOA);
ok(!lanList.some(x => x.id === 'vt_1') && lanList.some(x => x.id === r.id && x.nhom === 'Túi tiền/Cổ' && x.baseId === 'vt_1') && lanList.some(x => x.id === 'vt_3'), 'Lan: mục chung gốc vt_1 BỊ ẨN, thấy bản riêng (thư mục mới) + các mục chung khác (vt_3)');
ok(hoaList.some(x => x.id === 'vt_1' && x.nhom === 'Túi tiền') && !hoaList.some(x => x.id === r.id), 'Hoa (người khác): vẫn thấy mục chung gốc ở thư mục cũ, KHÔNG thấy bản riêng của Lan');
ok(!READ(ADMIN).some(x => x.id === r.id) && READ(ADMIN).some(x => x.id === 'vt_1'), 'admin: không bị ảnh hưởng bởi bản riêng của Lan');
// ---------- 2) lưu lại cùng mục → cập nhật, không nhân đôi ----------
const n0 = vtRows().length;
const r2 = SAVE({ scope: 'me', baseId: 'vt_1', abbr: '1TCchao', options: ['Bản Lan v2'], nhom: 'Túi tiền/Cổ' }, LAN);
ok(r2.ok && r2.id === r.id && vtRows().length === n0 && JSON.parse(vtRows().find(x => x[0] === r.id)[4])[0] === 'Bản Lan v2' && vtRows().find(x => x[0] === r.id)[10] === 'vt_1', 'lưu lại cùng mục chung: CẬP NHẬT bản riêng cũ (không nhân đôi), baseId giữ nguyên');
// ---------- 3) đích không hợp lệ ----------
ok(/Khong tim thay muc chung goc/.test(SAVE({ scope: 'me', baseId: 'vt_999', abbr: 'x', options: ['a'] }, LAN).error), 'mục chung gốc không còn → báo rõ');
ok(/Khong tim thay muc chung goc/.test(SAVE({ scope: 'me', baseId: 'vt_2', abbr: 'x', options: ['a'] }, HOA).error), 'không ghi đè được mục RIÊNG của người khác (vt_2 của Mai)');
ok(/Khong tim thay muc chung goc/.test(SAVE({ scope: 'me', baseId: 'tpl_8', abbr: 'x', options: ['a'] }, LAN).error), 'mẫu tin chưa duyệt (tpl_8) không ghi đè được');
ok(/khong hop le/.test(SAVE({ scope: 'me', baseId: 'abc;drop', abbr: 'x', options: ['a'] }, LAN).error), 'baseId sai định dạng → từ chối');
ok(SAVE({ scope: 'me', abbr: 'riengLan', options: ['hoàn toàn mới'], nhom: 'Thư mục mới/Con' }, LAN).ok && READ(LAN).some(x => x.abbr === 'riengLan' && x.nhom === 'Thư mục mới/Con'), 'mục riêng bình thường (không baseId) vẫn lưu được, tạo thư mục MỚI "Thư mục mới/Con"');
// ---------- 4) bản riêng của mẫu tin CRM (tpl_) ----------
const rt = SAVE({ scope: 'me', baseId: 'tpl_7', abbr: 'chao', options: ['Mẫu 7 bản Lan'], nhom: 'Mẫu tin/Nhẫn mới' }, LAN);
ok(rt.ok && rt.baseId === 'tpl_7', 'ghi đè được mẫu tin CRM đã duyệt (tpl_7)');
ok(!READ(LAN).some(x => x.id === 'tpl_7') && READ(HOA).some(x => x.id === 'tpl_7') && READ(LAN).some(x => x.id === rt.id), 'Lan: mẫu tin gốc tpl_7 bị ẩn, thấy bản riêng; Hoa vẫn thấy mẫu tin gốc');
// ---------- 5) xoá bản riêng = quay về bản chung ----------
ok(J(ctx.deleteVietTat_(rt.id, LAN)).ok && READ(LAN).some(x => x.id === 'tpl_7') && !READ(LAN).some(x => x.id === rt.id), 'Lan xoá bản riêng của tpl_7 → mẫu tin chung HIỆN LẠI');
// ---------- 6) đề xuất đổi thư mục (mục chung vt) ----------
let pr = P({ targetId: 'vt_1', abbr: '1TCchao', keyword: 'chào', options: ['Dạ em chào chị'], nhom: 'Túi tiền/Cổ' }, LAN);
ok(pr.ok && pr.nhomSet === true, 'Lan đề xuất đổi thư mục của vt_1 → nhomSet = true');
const prow = S[ctx.SH_VT_PROP].rows.find(x => x[0] === pr.id);
ok(prow[3] === 'Túi tiền/Cổ' && prow[15] === '1', 'dòng đề xuất lưu thư mục mới + cờ nhomSet=1');
ok(P({ targetId: 'vt_3', abbr: 'ch', options: ['Chào chung (sửa chữ)'], nhom: 'Lắc kim' }, LAN).nhomSet === false, 'gửi đúng thư mục HIỆN TẠI → không tính là đổi thư mục (nhomSet=false)');
ok(P({ targetId: 'vt_3', abbr: 'ch', options: ['Chào chung (sửa chữ)'] }, LAN).nhomSet === false, 'không gửi nhom → chỉ đề xuất sửa chữ như cũ');
ok(P({ targetId: 'vt_3', abbr: 'ch', options: ['x'], nhom: '' }, HOA).nhomSet === true, 'nhom rỗng = đưa ra thư mục gốc (nhomSet=true, khác "Lắc kim")');
const la = ctx.vietTatProposalsList_(ADMIN), it = la.items.find(x => x.id === pr.id);
ok(it.nhomSet === true && it.nhom === 'Túi tiền/Cổ' && it.target.nhom === 'Túi tiền', 'admin thấy: thư mục đề xuất + thư mục HIỆN TẠI của mục (để so sánh)');
// ---------- 7) đề xuất đổi thư mục của mẫu tin CRM ----------
ok(/chi chuyen duoc trong thu muc/.test(P({ targetId: 'tpl_7', abbr: 'chao', options: ['x'], nhom: 'Túi tiền' }, LAN).error), 'mẫu tin CRM: không đề xuất đưa ra ngoài thư mục "Mẫu tin" (báo rõ, gợi ý bản riêng)');
const pt = P({ targetId: 'tpl_7', abbr: 'chao', options: ['Nội dung mẫu 7 gốc'], nhom: 'Mẫu tin/Nhẫn vàng' }, LAN);
ok(pt.ok && pt.nhomSet === true, 'mẫu tin CRM: đề xuất sang "Mẫu tin/Nhẫn vàng" hợp lệ');
// ---------- 8) duyệt: áp thư mục + XOÁ bản riêng của người đề xuất ----------
ok(copiesOf('Lan').some(x => x[10] === 'vt_1'), '(trước duyệt) Lan đang có bản riêng ghi đè vt_1');
SAVE({ scope: 'me', baseId: 'vt_1', abbr: '1TCchao', options: ['bản Hoa'], nhom: 'Khác' }, HOA);
const d1 = D({ id: pr.id, decision: 'approve' }, ADMIN), vt1 = vtRows().find(x => x[0] === 'vt_1');
ok(d1.ok && d1.applied === 'vt' && vt1[1] === 'Túi tiền/Cổ' && String(vt1[5]) === '', 'DUYỆT: mục chung vt_1 chuyển sang "Túi tiền/Cổ" cho CẢ TEAM (owner vẫn rỗng)');
ok(!copiesOf('Lan').some(x => x[10] === 'vt_1') && copiesOf('Hoa').some(x => x[10] === 'vt_1'), 'duyệt xong: bản riêng của NGƯỜI ĐỀ XUẤT (Lan) bị xoá (đã thành bản chung); bản riêng của Hoa giữ nguyên');
ok(READ(LAN).some(x => x.id === 'vt_1' && x.nhom === 'Túi tiền/Cổ') && READ(HOA).every(x => x.id !== 'vt_1'), 'Lan thấy lại mục chung (đã mang thư mục mới); Hoa vẫn dùng bản riêng của mình');
const d2 = D({ id: pt.id, decision: 'approve' }, ADMIN), t7 = S[ctx.SH_MSG_TPL].rows[1];
ok(d2.ok && d2.applied === 'tpl' && t7[13] === 'Nhẫn vàng' && t7[2] === 'Nội dung mẫu 7 gốc', 'DUYỆT mẫu tin: cột nhóm của mẫu = "Nhẫn vàng" (bỏ tiền tố "Mẫu tin/"), nội dung giữ');
const prRoot = P({ targetId: 'vt_3', abbr: 'ch', options: ['Chào chung'], nhom: '' }, LAN);
// nhom rỗng của _vtNhom_ thật = '' → ra thư mục gốc
ok(D({ id: prRoot.id, decision: 'approve' }, ADMIN).ok && vtRows().find(x => x[0] === 'vt_3')[1] === '', 'DUYỆT đề xuất đưa mục ra thư mục gốc (nhom rỗng) → cột thư mục rỗng');
// ---------- 9) từ chối: bản riêng của người đề xuất GIỮ NGUYÊN ----------
SAVE({ scope: 'me', baseId: 'vt_3', abbr: 'ch', options: ['Lan giữ'], nhom: 'Riêng Lan' }, LAN);
const pr3 = P({ targetId: 'vt_3', abbr: 'ch', options: ['Lan giữ'], nhom: 'Riêng Lan' }, LAN);
ok(D({ id: pr3.id, decision: 'reject', note: 'chưa hợp' }, ADMIN).ok && copiesOf('Lan').some(x => x[10] === 'vt_3'), 'TỪ CHỐI: Lan vẫn giữ bản riêng của mình (chỉ không áp cho team)');
// ---------- 10) quyền ----------
ok(D({ id: pr3.id, decision: 'approve' }, LAN).code === 'FORBIDDEN', 'nhân viên thường không duyệt được');
ok(SAVE({ scope: 'team', abbr: 'x', options: ['a'] }, LAN).code === 'FORBIDDEN', 'nhân viên thường không tạo trực tiếp mục chung (phải qua đề xuất)');
console.log(fail ? '\nCÓ ' + fail + ' LỖI' : '\nALL VIETTAT OVERRIDE GAS TESTS PASSED'); process.exit(fail ? 1 : 0);

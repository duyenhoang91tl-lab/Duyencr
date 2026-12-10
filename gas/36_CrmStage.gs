// ═══════════════════════════════════════════════════════════════
//  ĐƠN CÁC KÊNH THEO GIAI ĐOẠN (kiểu Base "ĐƠN CÁC KÊNH 2025-2026") — Duyên yêu cầu 28/11/2026 (clip + ảnh form Base)
//  THỰC THỂ RIÊNG, KHÔNG đụng sheet "Đơn CRM" (Tạo đơn có cấu trúc, kho, điểm tích luỹ) và KHÔNG ghi DT Tổng.
//  Sheet: "Đơn Kênh" (đơn) | "Đơn Kênh GĐ" (nhật ký vào/ra từng giai đoạn → tính thời gian mỗi giai đoạn) | "Đơn Kênh Việc" (công việc con trong đơn,
//  vd giao Kế toán check tiền) | "Đơn Kênh BL" (bình luận + dòng hệ thống "đã tạo đơn", "chuyển giai đoạn…").
//  Giai đoạn (đúng Base): Tiếp nhận đơn → Tạo đơn POS → Phân loại đơn → Phòng sản xuất → Kho thành phẩm → Đóng hàng → Hoàn thành | Thất bại (Thất bại BẮT BUỘC lý do).
//  Quyền XEM = _crmCanSee_ (admin/CEO tất cả, trưởng phòng/team theo phạm vi, còn lại đơn của mình/Sale ghi trên đơn) + người được THEO DÕI + người được GIAO công việc trong đơn.
//  Quyền SỬA/CHUYỂN GIAI ĐOẠN = admin, người tạo, Sale ghi trên đơn, hoặc người đang được giao 1 công việc CHƯA XONG trong đơn. Từ giai đoạn cuối (Hoàn thành/Thất bại) chỉ admin mở lại.
//  Action: GET kenhBoard {token, from?, to?, kenh?, q?} | GET kenhOrder {token, id}
//          POST kenhSave {token, refKey?, order} | kenhUpdate {token, id, patch} | kenhMove {token, id, stage, note?} | kenhComment {token, id, text}
//                kenhTaskSave {token, id, task:{title, assignee?, dept?, dueAt?, note?}} | kenhTaskDone {token, taskId, done, note?} | kenhFollow {token, id, followers:[username]}
//                kenhTaskEdit {token, id, taskId, task} (chỉ việc chưa xong) | kenhTaskDelete {token, id, taskId} — admin hoặc người tạo việc (việc Check tiền: không sửa, chỉ admin xoá khi còn chờ)
//                kenhUpload {token, name, mimeType, base64} → {file:{name,url}} | kenhAttach {token, id, slot:'transferImages'|'attachments', add?:[{name,url}], remove?:url}
//  Mã bộ đếm = "<số thứ tự trong tháng>T<mm>/<yyyy>" (vd 1036T11/2026); mã nhiệm vụ = số tăng dần (vd 100001).
// ═══════════════════════════════════════════════════════════════
var CRMSTAGE_SECTION_ = 1;
var SH_KENH_ORDER_ = 'Đơn Kênh', SH_KENH_LOG_ = 'Đơn Kênh GĐ', SH_KENH_TASK_ = 'Đơn Kênh Việc', SH_KENH_CMT_ = 'Đơn Kênh BL';
var KENH_ORDER_HEADERS_ = ['id', 'maBoDem', 'createdAt', 'createdBy', 'kenh', 'saleName', 'phone', 'custName', 'product', 'phanLoai', 'deposit', 'total', 'diffExchange',
  'stage', 'stageAt', 'stageBy', 'description', 'followers', 'transferImages', 'attachments', 'failReason', 'updatedAt', 'refKey', 'splitNote', 'moneyOkAt', 'moneyOkBy', 'moneyNote', 'crmOrderId'];   // moneyOk* (B3): ke toan da check tien — o CUOI de sheet cu tu bo sung tieu de   // splitNote (B2) o CUOI: getSheet_ tu bo sung tieu de cho sheet cu
var KENH_LOG_HEADERS_ = ['orderId', 'stage', 'enterAt', 'leaveAt', 'by'];
var KENH_TASK_HEADERS_ = ['id', 'orderId', 'title', 'assignee', 'assigneeName', 'dept', 'dueAt', 'note', 'status', 'createdAt', 'createdBy', 'doneAt', 'doneBy', 'doneNote', 'kind'];   // kind (B3): 'money' = viec Check tien tu dong; assignee co the la DANH SACH username cach nhau dau phay
var KENH_CMT_HEADERS_ = ['id', 'orderId', 'at', 'by', 'byName', 'kind', 'text', 'attach'];
// LUONG V2 (07/12/2026, docs/LUONG-LEN-DON-V2.md): them 'Chờ chuyển hàng' + 'Đã gửi hàng' sau 'Đóng hàng'; giai doan cuoi 'Hoàn thành' doi thanh 'Thành công'.
// Don cu luu 'Hoàn thành' van doc duoc: _kenhStageNorm_ doi sang 'Thành công' ngay luc doc sheet (ghi lai thi luu ten moi).
var KENH_STAGES_ = ['Tiếp nhận đơn', 'Tạo đơn POS', 'Phân loại đơn', 'Phòng sản xuất', 'Kho thành phẩm', 'Đóng hàng', 'Chờ chuyển hàng', 'Đã gửi hàng', 'Thành công', 'Thất bại'];
var KENH_FINAL_ = { 'Thành công': 1, 'Thất bại': 1 };
function _kenhStageNorm_(st) { st = String(st == null ? '' : st); return st === 'Hoàn thành' ? 'Thành công' : st; }
var KENH_PHAN_LOAI_ = ['Thanh toán toàn bộ', 'Cọc trước', 'Thu COD'];
var KENH_GET_ACTIONS_ = { kenhBoard: 1, kenhOrder: 1, kenhFlow: 1 };
var KENH_POST_ACTIONS_ = { kenhSave: 1, kenhUpdate: 1, kenhMove: 1, kenhComment: 1, kenhTaskSave: 1, kenhTaskEdit: 1, kenhTaskDelete: 1, kenhTaskDone: 1, kenhFollow: 1, kenhUpload: 1, kenhAttach: 1, kenhMoneyOk: 1, kenhAdvance: 1 };
// Tep dinh kem (hinh chuyen khoan, tai lieu, anh trong binh luan): luu folder Drive 'CRM_DonKenh' (hoac Script Property KENH_FOLDER_ID), chia se 'ai co link xem' giong thu vien anh.
var KENH_FILE_MAX_BYTES_ = 6 * 1024 * 1024, KENH_FILE_SLOTS_ = { transferImages: 'hình chuyển khoản', attachments: 'tài liệu' }, KENH_MAX_FILES_ = 20;
var KENH_FILE_MIME_ = /^(image\/(jpeg|png|webp|gif|heic|heif)|application\/(pdf|msword|vnd\.ms-excel|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet)))$/;
var KENH_BOARD_LIMIT_ = 800, KENH_CMT_LIMIT_ = 300, KENH_MAX_TASKS_ = 30;
function _kenhIsAdmin_(u) { return _roleBase_(u.role) === 'admin'; }
function _kenhMe_(u) { return String(u.username || u.name || '').trim(); }
function _kenhList_(v) { return String(v == null ? '' : v).split(/[,;\n]/).map(function (x) { return x.trim(); }).filter(String); }
function _kenhJsonArr_(v) { try { var a = JSON.parse(String(v || '[]')); return Object.prototype.toString.call(a) === '[object Array]' ? a : []; } catch (e) { return []; } }
// Đọc cả sheet thành mảng object (kèm _row để ghi lại đúng dòng). Ô số lưu dạng chữ (setNumberFormat '@') → ép số khi đọc.
function _kenhRead_(name, headers, numCols) {
  var sh = getSheet_(name, headers), last = sh.getLastRow(), rows = [];
  if (last >= 2) {
    var vals = sh.getRange(2, 1, last - 1, headers.length).getValues();
    for (var i = 0; i < vals.length; i++) {
      var o = { _row: i + 2 };
      for (var k = 0; k < headers.length; k++) o[headers[k]] = vals[i][k];
      (numCols || []).forEach(function (c) { o[c] = Number(o[c]) || 0; });
      o.id = o.id !== undefined ? String(o.id) : o.id; o.orderId = o.orderId !== undefined ? String(o.orderId) : o.orderId;
      rows.push(o);
    }
  }
  return { sh: sh, rows: rows };
}
function _kenhRowOf_(headers, o) { return headers.map(function (h) { return o[h] == null ? '' : o[h]; }); }
function _kenhAppend_(sh, headers, o) {
  var row = _kenhRowOf_(headers, o), rng = sh.getRange(sh.getLastRow() + 1, 1, 1, row.length);
  if (rng.setNumberFormat) rng.setNumberFormat('@');
  rng.setValues([row]);
}
function _kenhWrite_(sh, headers, o) { var row = _kenhRowOf_(headers, o), rng = sh.getRange(o._row, 1, 1, row.length); if (rng.setNumberFormat) rng.setNumberFormat('@'); rng.setValues([row]); }
function _kenhOrderObj_(o) {
  var r = {}; KENH_ORDER_HEADERS_.forEach(function (h) { r[h] = o[h]; });
  r.id = String(o.id); r.followers = _kenhList_(o.followers); r.transferImages = _kenhJsonArr_(o.transferImages); r.attachments = _kenhJsonArr_(o.attachments);
  r.phone = normPhone_(String(o.phone || '')) || String(o.phone || '');
  return r;
}
function _kenhNextId_(rows, col, start) { var n = start || 0; rows.forEach(function (r) { var v = parseInt(r[col], 10); if (v > n) n = v; }); return String(n + 1); }
// Mã bộ đếm: số thứ tự của đơn trong THÁNG (theo giờ VN) + 'T' + tháng + '/' + năm.
function _kenhMaBoDem_(rows, now) {
  var ymd = _vnYmd_(now), ym = ymd.slice(0, 7), n = 0;
  rows.forEach(function (o) { if (o.createdAt && _vnYmd_(new Date(Number(o.createdAt))).slice(0, 7) === ym) n++; });
  return (n + 1) + 'T' + ymd.slice(5, 7) + '/' + ymd.slice(0, 4);
}
// Chuẩn hoá + kiểm tra form lên đơn (hàm thuần). Trả { error } hoặc { v }.
function _kenhNormalize_(raw, partial) {
  raw = raw || {}; var v = {};
  if (!partial || raw.phone !== undefined) { v.phone = normPhone_(String(raw.phone || '')); if (!v.phone) return { error: 'Thieu so dien thoai khach (ten nhiem vu = SDT).' }; }
  if (!partial || raw.kenh !== undefined) { v.kenh = _crmStr_(raw.kenh, 80); if (!v.kenh) return { error: 'Chua chon Kenh ban.' }; }
  if (!partial || raw.saleName !== undefined) { v.saleName = _kenhList_(raw.saleName).join(', ').slice(0, 200); if (!v.saleName) return { error: 'Chua chon Sale ban.' }; }
  if (!partial || raw.product !== undefined) { v.product = _crmStr_(raw.product, 3000); if (!v.product) return { error: 'Chua nhap San pham order.' }; }
  if (!partial || raw.phanLoai !== undefined) { v.phanLoai = _crmStr_(raw.phanLoai, 40); if (KENH_PHAN_LOAI_.indexOf(v.phanLoai) < 0) return { error: 'Phan loai khong hop le (Thanh toan toan bo / Coc truoc / Thu COD).' }; }
  if (!partial || raw.total !== undefined) { v.total = Math.round(_crmNum_(raw.total)); if (v.total < 0) return { error: 'Tong gia tri don khong duoc am.' }; }
  if (!partial || raw.deposit !== undefined) { v.deposit = Math.round(_crmNum_(raw.deposit)); if (v.deposit < 0) return { error: 'Gia tri coc khong duoc am.' }; }
  if (raw.diffExchange !== undefined || !partial) v.diffExchange = Math.round(_crmNum_(raw.diffExchange));   // chênh đơn đổi: dương = đơn tăng, âm = đơn giảm
  if (raw.custName !== undefined || !partial) v.custName = _crmStr_(raw.custName, 120);
  if (raw.description !== undefined || !partial) v.description = _crmStr_(raw.description, 3000);
  if (raw.splitNote !== undefined || !partial) v.splitNote = _crmStr_(raw.splitNote, 1000);   // B2 (27/11): sale tu ghi cach chia (VD SP1 2 sale, SP2 1 sale); chi la ghi chu, chia that o B6
  if (raw.followers !== undefined || !partial) v.followers = _kenhList_(Object.prototype.toString.call(raw.followers) === '[object Array]' ? raw.followers.join(',') : raw.followers).join(', ').slice(0, 600);
  ['transferImages', 'attachments'].forEach(function (k) {
    if (raw[k] === undefined && partial) return;
    var a = Object.prototype.toString.call(raw[k]) === '[object Array]' ? raw[k] : [];
    v[k] = JSON.stringify(a.slice(0, 20).map(function (x) { return typeof x === 'string' ? _crmStr_(x, 500) : { name: _crmStr_(x && x.name, 200), url: _crmStr_(x && x.url, 500) }; }));
  });
  // Sua tung phan (partial) khong kem Phan loai → khong kiem o day; kenhUpdate da kiem tren don DA GOP (du 3 truong).
  if (!partial && v.deposit > v.total && v.phanLoai !== 'Thanh toán toàn bộ') return { error: 'Gia tri coc khong duoc lon hon tong gia tri don.' };
  return { v: v };
}
// Quyền thao tác trên 1 đơn → { see, edit, tasks }. tasks = các việc của đơn (đã đọc sẵn) để biết người được giao.
// assignee co the la 1 username hoac DANH SACH cach nhau dau phay (viec Check tien giao ca phong) — khop khong phan biet hoa thuong.
function _kenhAsgHas_(asg, me) { me = String(me || '').toLowerCase(); if (!me) return false; return String(asg || '').toLowerCase().split(',').some(function (x) { return x.trim() === me; }); }
function _kenhAccess_(user, sc, o, tasks) {
  var me = _kenhMe_(user).toLowerCase(), isAdmin = _kenhIsAdmin_(user), assigned = false, openAssigned = false;
  (tasks || []).forEach(function (t) {
    if (String(t.orderId) === String(o.id) && me && _kenhAsgHas_(t.assignee, me)) { assigned = true; if (String(t.status) !== 'done') openAssigned = true; }
  });
  var follow = _kenhList_(o.followers).some(function (f) { return f.toLowerCase() === me; });
  var own = String(o.createdBy || '').toLowerCase() === me || _kenhList_(o.saleName).some(function (n) { return n.toLowerCase() === me || n.toLowerCase() === String(user.name || '').toLowerCase(); });
  return { see: isAdmin || _crmCanSee_(sc, o) || follow || assigned, edit: isAdmin || own || openAssigned };
}
function _kenhSysComment_(sh, orderId, who, text, now, idN) {
  _kenhAppend_(sh, KENH_CMT_HEADERS_, { id: idN, orderId: orderId, at: now, by: who.username, byName: who.name, kind: 'sys', text: text, attach: '[]' });
}
// Chuong thong bao (sheet Notifications co san, web js/39): viec xong -> nguoi giao viec, nguoi tao don, Sale, nguoi theo doi; giao viec -> nguoi duoc giao; binh luan -> nguoi tao, Sale, nguoi theo doi, nguoi con viec chua xong
// + nguoi duoc @tag. Chi bao nguoi XEM DUOC don, khong tu bao minh. Loi bi nuot: thong bao khong duoc lam hong thao tac that. texts = { <kind>: noi dung }.
function _kenhNotify_(o, tasks, who, names, kind, texts, mentionText) {
  try {
    var users = readUsers_(getCrmSS_().getSheetByName(SH_USER)), want = {}, rows = [], now = new Date().toISOString(), me = String(who.username || '').toLowerCase();
    (names || []).forEach(function (n) { n = String(n || '').trim().toLowerCase(); if (n) want[n] = kind; });
    var tagged = {}; if (mentionText) _notifParseMentions_(mentionText, users).forEach(function (un) { tagged[String(un).toLowerCase()] = 1; });
    users.forEach(function (u) {
      var un = String(u.username || ''), low = un.toLowerCase();
      if (!un || u.active === false || low === me || String(u.role || '') === 'demo') return;
      var k = tagged[low] ? 'kenh_mention' : '';
      if (!k && [un, u.name].concat(u.names || []).some(function (a) { return want[String(a || '').trim().toLowerCase()]; })) k = kind;
      if (!k || !_kenhAccess_(u, _crmScopeFor_(u), o, tasks).see) return;
      rows.push(['nt_' + Date.now() + '_dk' + rows.length + '_' + Math.floor(Math.random() * 1000), un, who.name, k, 'kenh', String(o.id), '', String(texts[k] || '').replace(/\s+/g, ' ').slice(0, 160), now, '']);
    });
    if (rows.length) { var sh = getSheet_(SH_NOTIF, NOTIF_HEADERS); sh.getRange(sh.getLastRow() + 1, 1, rows.length, NOTIF_HEADERS.length).setValues(rows); }
    return rows.length;
  } catch (e) { return 0; }
}
function _kenhWho_(user) { return { username: _kenhMe_(user), name: String(user.name || user.username || '') }; }
// Chuẩn hoá form công việc. cur = việc đang sửa: giữ nguyên người được giao thì không tra lại (tài khoản đó có thể đã bị xoá).
function _kenhTaskFields_(raw, cur) {
  raw = raw || {}; var title = _crmStr_(raw.title, 200); if (!title) return { error: 'Cong viec chua co ten.' };
  var asg = _crmStr_(raw.assignee, 80), asgName = '';
  if (asg && cur && asg.toLowerCase() === String(cur.assignee || '').toLowerCase()) { asg = String(cur.assignee); asgName = String(cur.assigneeName || cur.assignee); }
  else if (asg) {
    var u = null; try { u = readUsers_(getCrmSS_().getSheetByName(SH_USER)).filter(function (x) { return String(x.username || '').toLowerCase() === asg.toLowerCase(); })[0]; } catch (eU) {}
    if (!u) return { error: 'Khong tim thay nguoi duoc giao (' + asg + ').' };
    asg = String(u.username); asgName = String(u.name || u.username);
  }
  return { title: title, assignee: asg, assigneeName: asgName, dept: _crmStr_(raw.dept, 80), dueAt: (raw.dueAt ? Number(raw.dueAt) || 0 : 0) || '', note: _crmStr_(raw.note, 1000) };
}
function _kenhLoadAll_() {
  var all = { orders: _kenhRead_(SH_KENH_ORDER_, KENH_ORDER_HEADERS_, ['createdAt', 'deposit', 'total', 'diffExchange', 'stageAt', 'updatedAt', 'moneyOkAt']),
    tasks: _kenhRead_(SH_KENH_TASK_, KENH_TASK_HEADERS_, ['createdAt', 'doneAt', 'dueAt']), log: _kenhRead_(SH_KENH_LOG_, KENH_LOG_HEADERS_, ['enterAt', 'leaveAt']),
    cmts: _kenhRead_(SH_KENH_CMT_, KENH_CMT_HEADERS_, ['at']) };
  all.orders.rows.forEach(function (o) { o.stage = _kenhStageNorm_(o.stage); });   // don cu 'Hoàn thành' → 'Thành công'
  all.log.rows.forEach(function (l) { l.stage = _kenhStageNorm_(l.stage); });
  return all;
}
function _kenhChannels_(orders) {
  var set = {}, out = [];
  _kenhList_(getSetting_('kenhBanList')).forEach(function (k) { if (!set[k]) { set[k] = 1; out.push(k); } });
  orders.forEach(function (o) { var k = String(o.kenh || '').trim(); if (k && !set[k]) { set[k] = 1; out.push(k); } });
  return out;
}
// ═══ B1 (2026-11-27): CAU HINH LUONG LEN DON — bo phan nao tham gia o tung giai doan ═══
// Settings 'kenhFlow' (JSON, admin luu o Cau hinh -> Luong len don; setSetting_ tu ghi AuditLog):
//   { stages: { '<giai doan>': { depts: ['<key phong ban>', ...] } }, moneyDept: '<key>', printDept: '<key>', approveDepts: ['<key>', ...] }
// Key phong ban lay tu deptList (Settings 🏢 Phong ban); nguoi thuoc phong lay tu saleDepts {ten nguoi: key phong} (khop ten dang nhap / ten / bi danh cua tai khoan).
// moneyDept = bo phan check tien (B3), printDept = bo phan in don (B9), approveDepts = bo phan DUYET yeu cau sua don sau khi da tao don (B8; quan ly + admin luon duoc duyet).
// Chua cau hinh -> mac dinh: Tiep nhan don = phong 'sale', check tien = 'ketoan', con lai de trong (khong tu doan ai lam gi).
function _kenhFlowKeys_(v) {
  var seen = {}, out = [];
  (Object.prototype.toString.call(v) === '[object Array]' ? v : []).forEach(function (k) { k = String(k == null ? '' : k).trim().slice(0, 40); if (k && !seen[k]) { seen[k] = 1; out.push(k); } });
  return out;
}
function kenhFlowRead_() {
  var raw = null;
  try { var t = getSetting_('kenhFlow'); raw = t ? JSON.parse(String(t)) : null; } catch (e) { raw = null; }
  var has = raw && typeof raw === 'object', st = has && raw.stages && typeof raw.stages === 'object' ? raw.stages : {}, out = { stages: {}, moneyDept: '', printDept: '', approveDepts: [] };
  KENH_STAGES_.forEach(function (name) {
    if (KENH_FINAL_[name]) return;
    var v = st[name]; out.stages[name] = _kenhFlowKeys_(v && v.depts ? v.depts : v);
  });
  if (!has) { out.stages[KENH_STAGES_[0]] = ['sale']; out.moneyDept = 'ketoan'; return out; }
  out.moneyDept = String(raw.moneyDept == null ? '' : raw.moneyDept).trim().slice(0, 40);
  out.printDept = String(raw.printDept == null ? '' : raw.printDept).trim().slice(0, 40);
  out.approveDepts = _kenhFlowKeys_(raw.approveDepts);
  return out;
}
// Nguoi (tai khoan) thuoc 1 phong ban: [{username, name}] — theo saleDepts, khop ten dang nhap / ten / bi danh. Chi lay tai khoan con hoat dong neu co co khoa.
function _kenhDeptUsers_(deptKey, users, sd) {
  deptKey = String(deptKey || ''); if (!deptKey) return [];
  users = users || readUsers_(getCrmSS_().getSheetByName(SH_USER)); sd = sd || readSaleDepts_();
  var want = {}; Object.keys(sd.byNorm).forEach(function (k) { if (sd.byNorm[k].key === deptKey) want[k] = 1; });
  var out = [], seen = {};
  users.forEach(function (u) {
    if (u.active === false || u.locked === true) return;
    var un = String(u.username || '').trim(); if (!un || seen[un.toLowerCase()]) return;
    var names = [u.username, u.name].concat(u.names || []);
    for (var i = 0; i < names.length; i++) { var k = _normTxt_(String(names[i] || '')); if (k && want[k]) { seen[un.toLowerCase()] = 1; out.push({ username: un, name: String(u.name || un) }); return; } }
  });
  return out;
}
function _kenhFlowInfo_() {
  var flow = kenhFlowRead_(), users = readUsers_(getCrmSS_().getSheetByName(SH_USER)), sd = readSaleDepts_();
  return { flow: flow, stages: KENH_STAGES_.filter(function (x) { return !KENH_FINAL_[x]; }),
    depts: readDeptList_().map(function (d) { return { key: d.key, label: d.label, users: _kenhDeptUsers_(d.key, users, sd) }; }) };
}
function kenhDoGet_(action, p) {
  try {
    var a = _khoAuth_(p); if (a.err) return a.err;
    if (action === 'kenhFlow') { var fi = _kenhFlowInfo_(); fi.ok = true; fi.canEdit = _kenhIsAdmin_(a.user); return jsonOut_(fi); }   // cau hinh luong (moi tai khoan dang nhap doc duoc; chi admin luu qua setSetting)
    var sc = _crmScopeFor_(a.user), all = _kenhLoadAll_();
    if (action === 'kenhOrder') {
      var id = String(p && p.id || ''), o = all.orders.rows.filter(function (x) { return x.id === id; })[0];
      if (!o) return jsonOut_({ ok: false, error: 'Khong tim thay don.' });
      var acc = _kenhAccess_(a.user, sc, o, all.tasks.rows); if (!acc.see) return jsonOut_({ ok: false, error: 'Khong co quyen xem don nay.', code: 'FORBIDDEN' });
      var cm = all.cmts.rows.filter(function (c) { return c.orderId === id; }); cm.sort(function (x, y) { return x.at - y.at; });
      var nxS = _kenhNextStage_(String(o.stage || KENH_STAGES_[0])), canAdv = false; try { canAdv = !!nxS && _kenhCanAdvance_(a.user, o, acc, all, kenhFlowRead_()); } catch (eA) {}
      return jsonOut_({ ok: true, order: _kenhOrderObj_(o), canEdit: acc.edit, isAdmin: _kenhIsAdmin_(a.user), me: _kenhWho_(a.user), stages: KENH_STAGES_, nextStage: nxS, canAdvance: canAdv, canMakeOrder: (function () { try { return !!nxS && (_kenhIsAdmin_(a.user) || (String(o.stage) !== KENH_STAGES_[0] && canAdv)); } catch (eC) { return false; } })(),
        log: all.log.rows.filter(function (l) { return l.orderId === id; }).map(function (l) { return { stage: l.stage, enterAt: l.enterAt, leaveAt: l.leaveAt, by: l.by }; }),
        tasks: all.tasks.rows.filter(function (t) { return t.orderId === id; }).map(_kenhTaskObj_),
        comments: cm.slice(-KENH_CMT_LIMIT_).map(_kenhCmtObj_) });
    }
    // kenhBoard
    var from = _crmStr_(p && p.from, 10), to = _crmStr_(p && p.to, 10), kenh = _crmStr_(p && p.kenh, 80), q = _normTxt_(String(p && p.q || ''));
    var open = {}, cmtN = {};
    all.tasks.rows.forEach(function (t) { if (String(t.status) !== 'done') open[t.orderId] = (open[t.orderId] || 0) + 1; });
    all.cmts.rows.forEach(function (c) { if (c.kind !== 'sys') cmtN[c.orderId] = (cmtN[c.orderId] || 0) + 1; });
    var taskN = {}; all.tasks.rows.forEach(function (t) { taskN[t.orderId] = (taskN[t.orderId] || 0) + 1; });
    var visible = all.orders.rows.filter(function (o) { return _kenhAccess_(a.user, sc, o, all.tasks.rows).see; });
    var channels = _kenhChannels_(visible), counts = {};
    visible.forEach(function (o) { counts[o.kenh] = (counts[o.kenh] || 0) + 1; });
    var rows = visible.filter(function (o) {
      var ymd = o.createdAt ? _vnYmd_(new Date(Number(o.createdAt))) : '';
      if (from && ymd < from) return false; if (to && ymd > to) return false;
      if (kenh && o.kenh !== kenh) return false;
      if (q && _normTxt_([o.phone, o.custName, o.product, o.saleName, o.maBoDem, o.id].join(' ')).indexOf(q) < 0) return false;
      return true;
    });
    rows.sort(function (x, y) { return (Number(y.stageAt) || 0) - (Number(x.stageAt) || 0); });
    var stageCount = {}; KENH_STAGES_.forEach(function (s) { stageCount[s] = 0; });
    rows.forEach(function (o) { stageCount[o.stage] = (stageCount[o.stage] || 0) + 1; });
    var cards = rows.slice(0, KENH_BOARD_LIMIT_).map(function (o) {
      return { id: o.id, maBoDem: o.maBoDem, phone: normPhone_(String(o.phone || '')) || o.phone, custName: o.custName, kenh: o.kenh, saleName: o.saleName, product: String(o.product || '').slice(0, 200),
        phanLoai: o.phanLoai, total: o.total, deposit: o.deposit, stage: o.stage, stageAt: o.stageAt, createdAt: o.createdAt, createdBy: o.createdBy,
        taskOpen: open[o.id] || 0, taskTotal: taskN[o.id] || 0, commentCount: cmtN[o.id] || 0,
        hasTransfer: _kenhJsonArr_(o.transferImages).length > 0, moneyOk: !!Number(o.moneyOkAt) };
    });
    return jsonOut_({ ok: true, scope: sc.level, stages: KENH_STAGES_, phanLoai: KENH_PHAN_LOAI_, channels: channels.map(function (k) { return { name: k, count: counts[k] || 0 }; }),
      stageCount: stageCount, total: rows.length, truncated: rows.length > KENH_BOARD_LIMIT_, orders: cards });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi doc don kenh: ' + (err && err.message || err) }); }
}
function _kenhTaskObj_(t) { var r = {}; KENH_TASK_HEADERS_.forEach(function (h) { r[h] = t[h]; }); r.id = String(t.id); r.orderId = String(t.orderId); return r; }
function _kenhCmtObj_(c) { return { id: String(c.id), at: c.at, by: c.by, byName: c.byName, kind: c.kind, text: c.text, attach: _kenhJsonArr_(c.attach) }; }
function _kenhFolder_() {
  var pr = PropertiesService.getScriptProperties(), id = pr.getProperty('KENH_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var it = DriveApp.getFoldersByName('CRM_DonKenh'), f = it.hasNext() ? it.next() : DriveApp.createFolder('CRM_DonKenh');
  pr.setProperty('KENH_FOLDER_ID', f.getId());
  return f;
}
// Tai 1 tep len Drive (CHUA gan vao don — gan bang kenhSave / kenhAttach / kenhComment). Chay NGOAI khoa de khong chan nguoi khac khi tep nang.
function _kenhUpload_(d) {
  var mime = String(d.mimeType || '').toLowerCase().split(';')[0].trim();
  if (!KENH_FILE_MIME_.test(mime)) return jsonOut_({ ok: false, error: 'Chi nhan anh, PDF, Word, Excel.' });
  if (!d.base64) return jsonOut_({ ok: false, error: 'Thieu du lieu tep.' });
  var bytes; try { bytes = Utilities.base64Decode(String(d.base64)); } catch (e) { return jsonOut_({ ok: false, error: 'Du lieu tep khong hop le.' }); }
  if (!bytes || !bytes.length) return jsonOut_({ ok: false, error: 'Tep rong.' });
  if (bytes.length > KENH_FILE_MAX_BYTES_) return jsonOut_({ ok: false, error: 'Tep qua lon (toi da ' + Math.round(KENH_FILE_MAX_BYTES_ / 1048576) + 'MB).' });
  var name = String(d.name || '').replace(/[\u0000-\u001F\/\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120) || ('tep_' + Date.now());
  var file = _kenhFolder_().createFile(Utilities.newBlob(bytes, mime, name));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return jsonOut_({ ok: true, file: { name: name, url: 'https://drive.google.com/file/d/' + file.getId() + '/view' } });
}
// ═══ B3 (2026-11-27): ANH CHUYEN KHOAN → TU GIAO VIEC "CHECK TIEN" CHO PHONG moneyDept ═══
// Don co anh chuyen khoan (luc tao hoac them sau) → 1 viec kind='money' giao CA PHONG (assignee = danh sach username cua phong, snapshot luc tao) + chuong; KHONG tao trung.
// Ke toan bam "Da check tien" (kenhMoneyOk, hoac danh dau xong viec) → don co moneyOkAt/By/Note, viec dong, bao lai sale/nguoi tao/nguoi theo doi.
// Sale them anh CK MOI sau khi da check → viec tu MO LAI (can check anh moi); chinh ke toan them anh thi khong mo lai. Chay SONG SONG, khong chan viec chuyen tiep cua Sale.
function _kenhMoneyTask_(all, o) { return all.tasks.rows.filter(function (t) { return String(t.orderId) === String(o.id) && String(t.kind) === 'money'; })[0]; }
function _kenhMoneyNames_(o) { var s = _kenhList_(o.saleName).slice(); s.push(String(o.createdBy || '')); _kenhList_(o.followers).forEach(function (f) { s.push(f); }); return s; }
function _kenhEnsureMoneyTask_(all, o, user, who, nowMs, sys, newImagesAdded) {
  if (!_kenhJsonArr_(o.transferImages).length) return '';
  var ex = _kenhMoneyTask_(all, o), tag = 'don ' + o.phone + ' (' + o.maBoDem + ')';
  if (ex) {
    if (String(ex.status) !== 'done' || !newImagesAdded || _kenhAsgHas_(ex.assignee, _kenhMe_(user))) return 'exists';
    ex.status = 'open'; ex.doneAt = ''; ex.doneBy = ''; ex.doneNote = ''; _kenhWrite_(all.tasks.sh, KENH_TASK_HEADERS_, ex);
    o.moneyOkAt = ''; o.moneyOkBy = ''; o.moneyNote = '';
    sys(o.id, 'có ảnh chuyển khoản mới → mở lại việc "' + ex.title + '" để kế toán check lại');
    _kenhNotify_(o, all.tasks.rows, who, String(ex.assignee).split(','), 'kenh_task', { kenh_task: 'có ảnh chuyển khoản mới, cần check lại tiền — ' + tag });
    return 'reopened';
  }
  var flow = kenhFlowRead_(), dk = flow.moneyDept;
  if (!dk) { sys(o.id, 'chưa chọn phòng check tiền (Settings → Luồng lên đơn) nên chưa tự giao việc "Check tiền"'); return 'nodept'; }
  var label = dk; try { readDeptList_().forEach(function (d) { if (d.key === dk) label = d.label || dk; }); } catch (e1) {}
  var users = _kenhDeptUsers_(dk), names = users.map(function (u) { return u.name; }), unames = users.map(function (u) { return u.username; });
  var t = { id: _kenhNextId_(all.tasks.rows, 'id', nowMs - 1), orderId: o.id, title: 'Check tiền chuyển khoản', assignee: unames.join(','), assigneeName: names.join(', '), dept: label, dueAt: '',
    note: 'Đối chiếu ảnh chuyển khoản với số tiền cọc ' + (Number(o.deposit) || 0).toLocaleString('vi-VN') + 'đ (tổng ' + (Number(o.total) || 0).toLocaleString('vi-VN') + 'đ), rồi bấm "Đã check tiền".',
    status: 'open', createdAt: nowMs, createdBy: who.username, doneAt: '', doneBy: '', doneNote: '', kind: 'money' };
  _kenhAppend_(all.tasks.sh, KENH_TASK_HEADERS_, t); all.tasks.rows.push(t);
  sys(o.id, 'tự giao việc "Check tiền chuyển khoản" cho phòng ' + label + (names.length ? ' (' + names.join(', ') + ')' : ' — phòng này CHƯA có người, vào Settings → Phòng ban gán người'));
  if (unames.length) _kenhNotify_(o, all.tasks.rows, who, unames, 'kenh_task', { kenh_task: 'cần check tiền chuyển khoản — ' + tag });
  return 'created';
}
// Danh dau da check / bo danh dau. Dung chung cho kenhMoneyOk va kenhTaskDone (viec kind=money).
function _kenhMoneySet_(all, o, tt, user, who, nowMs, ok, note, sys) {
  tt.status = ok ? 'done' : 'open'; tt.doneAt = ok ? nowMs : ''; tt.doneBy = ok ? who.username : ''; tt.doneNote = ok ? note : '';
  _kenhWrite_(all.tasks.sh, KENH_TASK_HEADERS_, tt);
  o.moneyOkAt = ok ? nowMs : ''; o.moneyOkBy = ok ? who.username : ''; o.moneyNote = ok ? note : ''; o.updatedAt = nowMs;
  _kenhWrite_(all.orders.sh, KENH_ORDER_HEADERS_, o);
  sys(o.id, ok ? 'đã check tiền chuyển khoản' + (note ? ' — ' + note : '') : 'bỏ xác nhận check tiền (mở lại việc)');
  if (ok) _kenhNotify_(o, all.tasks.rows, who, _kenhMoneyNames_(o), 'kenh_task', { kenh_task: 'kế toán đã check tiền — đơn ' + o.phone + ' (' + o.maBoDem + ')' });
}
// ═══ B4 (2026-11-27): NUT "CHUYEN TIEP" + BAO BO PHAN GIAI DOAN KE TIEP ═══
// kenhAdvance {id, note?}: chuyen don sang giai doan ke (Dong hang → Hoan thanh). Vao giai doan co cau hinh phong (Settings → Luong len don): tu giao 1 viec kind='stage'
// "Tiep nhan: <giai doan>" cho CA PHONG + chuong; viec cua giai doan truoc tu dong dong. Giai doan dau (Tiep nhan don) khong tao viec (chinh sale lam).
// Ai duoc bam Chuyen tiep: admin | nguoi tao/sale cua don (chi o giai doan dau) | nguoi dang giu viec 'stage' mo cua don | thanh vien phong cua giai doan hien tai (neu co cau hinh)
//   | neu giai doan KHONG cau hinh phong: ai sua duoc don (nguoi tao, sale, nguoi dang giu viec). kenhMove (keo tha / chon giai doan) dung CHUNG phan bao + giao viec.
function _kenhNextStage_(stage) {
  var i = KENH_STAGES_.indexOf(stage); if (i < 0 || KENH_FINAL_[stage]) return '';
  var nx = KENH_STAGES_[i + 1]; return (!nx || KENH_FINAL_[nx]) ? 'Thành công' : nx;
}
function _kenhStageTasks_(all, o) { return all.tasks.rows.filter(function (t) { return String(t.orderId) === String(o.id) && String(t.kind) === 'stage' && String(t.status) !== 'done'; }); }
function _kenhCanAdvance_(user, o, acc, all, flow) {
  if (!_kenhNextStage_(String(o.stage || KENH_STAGES_[0]))) return false;
  if (_kenhIsAdmin_(user)) return true;
  var me = _kenhMe_(user).toLowerCase(), stage = String(o.stage || KENH_STAGES_[0]);
  if (!acc.see) return false;
  if (_kenhStageTasks_(all, o).some(function (t) { return _kenhAsgHas_(t.assignee, me); })) return true;
  var own = String(o.createdBy || '').toLowerCase() === me || _kenhList_(o.saleName).some(function (n) { return n.toLowerCase() === me || n.toLowerCase() === String(user.name || '').toLowerCase(); });
  if (stage === KENH_STAGES_[0] && own) return true;
  var depts = (flow && flow.stages && flow.stages[stage]) || [];
  if (depts.length) { var users = readUsers_(getCrmSS_().getSheetByName(SH_USER)), sd = readSaleDepts_(); return depts.some(function (k) { return _kenhDeptUsers_(k, users, sd).some(function (u) { return String(u.username).toLowerCase() === me; }); }); }
  return !!acc.edit;
}
// Chuyen giai doan + dong viec 'stage' cu + giao viec 'stage' moi cho phong cua giai doan moi. verb = chu ghi vao nhat ky ('chuyển giai đoạn' | 'chuyển tiếp').
function _kenhDoMove_(all, o, to, note, user, who, nowMs, sys, verb) {
  var from = String(o.stage || KENH_STAGES_[0]);
  all.log.rows.forEach(function (l) { if (l.orderId === o.id && !l.leaveAt) { l.leaveAt = nowMs; _kenhWrite_(all.log.sh, KENH_LOG_HEADERS_, l); } });
  _kenhAppend_(all.log.sh, KENH_LOG_HEADERS_, { orderId: o.id, stage: to, enterAt: nowMs, leaveAt: '', by: who.username });
  o.stage = to; o.stageAt = nowMs; o.stageBy = who.username; o.updatedAt = nowMs; o.failReason = to === 'Thất bại' ? note : '';
  _kenhWrite_(all.orders.sh, KENH_ORDER_HEADERS_, o);
  sys(o.id, verb + ': ' + from + ' → ' + to + (note ? ' — ' + note : ''));
  _kenhStageTasks_(all, o).forEach(function (t) { t.status = 'done'; t.doneAt = nowMs; t.doneBy = who.username; t.doneNote = 'Đã chuyển sang "' + to + '"'; _kenhWrite_(all.tasks.sh, KENH_TASK_HEADERS_, t); });
  var made = 0;
  try {
    if (KENH_FINAL_[to] || to === KENH_STAGES_[0]) return { from: from, made: 0 };
    var depts = (kenhFlowRead_().stages[to]) || []; if (!depts.length) return { from: from, made: 0 };
    var users = readUsers_(getCrmSS_().getSheetByName(SH_USER)), sd = readSaleDepts_(), seen = {}, list = [], labels = [], dl = readDeptList_();
    depts.forEach(function (k) {
      var lb = k; dl.forEach(function (d) { if (d.key === k) lb = d.label || k; }); labels.push(lb);
      _kenhDeptUsers_(k, users, sd).forEach(function (u) { var lo = String(u.username).toLowerCase(); if (!seen[lo]) { seen[lo] = 1; list.push(u); } });
    });
    var tag = 'đơn ' + o.phone + ' (' + o.maBoDem + ')';
    var t = { id: _kenhNextId_(all.tasks.rows, 'id', 0), orderId: o.id, title: 'Tiếp nhận: ' + to, assignee: list.map(function (u) { return u.username; }).join(','), assigneeName: list.map(function (u) { return u.name; }).join(', '),
      dept: labels.join(' + '), dueAt: '', note: 'Đơn đã chuyển tới giai đoạn "' + to + '". Làm xong bấm "Chuyển tiếp".', status: 'open', createdAt: nowMs, createdBy: who.username, doneAt: '', doneBy: '', doneNote: '', kind: 'stage' };
    _kenhAppend_(all.tasks.sh, KENH_TASK_HEADERS_, t); all.tasks.rows.push(t); made = 1;
    sys(o.id, 'tự giao việc "' + t.title + '" cho ' + t.dept + (list.length ? ' (' + t.assigneeName + ')' : ' — phòng này CHƯA có người, vào Settings → Phòng ban gán người'));
    if (list.length) _kenhNotify_(o, all.tasks.rows, who, list.map(function (u) { return u.username; }), 'kenh_task', { kenh_task: tag + ' đã chuyển tới "' + to + '" — cần bạn tiếp nhận' });
  } catch (e) { sys(o.id, 'lỗi tự giao việc giai đoạn: ' + (e && e.message || e)); }
  return { from: from, made: made };
}
function kenhDoPost_(action, d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    if (action === 'kenhUpload') return _kenhUpload_(d);
    return _khoWithLock_(function () {
      var user = a.user, who = _kenhWho_(user), now = new Date(), nowMs = now.getTime(), sc = _crmScopeFor_(user), all = _kenhLoadAll_();
      var findOrder = function (id) { return all.orders.rows.filter(function (x) { return x.id === String(id || ''); })[0]; };
      var nextCmt = function () { return _kenhNextId_(all.cmts.rows, 'id', 0); };
      var sys = function (orderId, text) { var id = nextCmt(); _kenhSysComment_(all.cmts.sh, orderId, who, text, nowMs, id); all.cmts.rows.push({ id: id }); };
      if (action === 'kenhSave') {
        var refKey = _crmStr_(d.refKey, 80);
        if (refKey) { var dup = all.orders.rows.filter(function (x) { return String(x.refKey) === refKey; })[0]; if (dup) return jsonOut_({ ok: true, duplicate: true, order: _kenhOrderObj_(dup) }); }
        var n = _kenhNormalize_(d.order, false); if (n.error) return jsonOut_({ ok: false, error: n.error });
        var o = n.v; o.id = _kenhNextId_(all.orders.rows, 'id', 100000); o.maBoDem = _kenhMaBoDem_(all.orders.rows, now); o.createdAt = nowMs; o.createdBy = who.username;
        o.stage = KENH_STAGES_[0]; o.stageAt = nowMs; o.stageBy = who.username; o.failReason = ''; o.updatedAt = nowMs; o.refKey = refKey;
        _kenhAppend_(all.orders.sh, KENH_ORDER_HEADERS_, o);
        _kenhAppend_(all.log.sh, KENH_LOG_HEADERS_, { orderId: o.id, stage: o.stage, enterAt: nowMs, leaveAt: '', by: who.username });
        sys(o.id, 'đã tạo đơn ' + o.maBoDem);
        try { if (_kenhEnsureMoneyTask_(all, o, user, who, nowMs, sys, true) === 'created') { /* da ghi viec + chuong */ } } catch (eM) { sys(o.id, 'lỗi tự giao việc Check tiền: ' + (eM && eM.message || eM)); }
        return jsonOut_({ ok: true, duplicate: false, order: _kenhOrderObj_(o) });
      }
      var o2 = findOrder(d.id || (d.taskId ? (all.tasks.rows.filter(function (t) { return t.id === String(d.taskId); })[0] || {}).orderId : ''));
      if (!o2) return jsonOut_({ ok: false, error: 'Khong tim thay don.' });
      var acc = _kenhAccess_(user, sc, o2, all.tasks.rows); if (!acc.see) return jsonOut_({ ok: false, error: 'Khong co quyen voi don nay.', code: 'FORBIDDEN' });
      if (action === 'kenhComment') {
        var text = _crmStr_(d.text, 3000), att = Object.prototype.toString.call(d.attach) === '[object Array]' ? d.attach.slice(0, 10) : [];
        if (!text && !att.length) return jsonOut_({ ok: false, error: 'Binh luan trong.' });
        var cid = nextCmt(), c = { id: cid, orderId: o2.id, at: nowMs, by: who.username, byName: who.name, kind: 'user', text: text, attach: JSON.stringify(att.map(function (x) { return { name: _crmStr_(x && x.name, 200), url: _crmStr_(x && x.url, 500) }; })) };
        _kenhAppend_(all.cmts.sh, KENH_CMT_HEADERS_, c);
        var joined = [o2.createdBy].concat(_kenhList_(o2.saleName), _kenhList_(o2.followers), all.tasks.rows.filter(function (t) { return t.orderId === o2.id && t.status !== 'done'; }).map(function (t) { return t.assignee; }));
        var tail = 'đơn ' + o2.phone + ' (' + o2.maBoDem + '): ' + (text || 'đã gửi ảnh / tệp');
        _kenhNotify_(o2, all.tasks.rows, who, joined, 'kenh_comment', { kenh_comment: 'bình luận ' + tail, kenh_mention: 'nhắc bạn ở ' + tail }, text);
        return jsonOut_({ ok: true, comment: _kenhCmtObj_(c) });
      }
      if (action === 'kenhFollow') {
        if (!acc.edit) return jsonOut_({ ok: false, error: 'Khong co quyen sua don nay.', code: 'FORBIDDEN' });
        o2.followers = _kenhList_(Object.prototype.toString.call(d.followers) === '[object Array]' ? d.followers.join(',') : d.followers).join(', ').slice(0, 600); o2.updatedAt = nowMs;
        _kenhWrite_(all.orders.sh, KENH_ORDER_HEADERS_, o2); return jsonOut_({ ok: true, order: _kenhOrderObj_(o2) });
      }
      if (action === 'kenhAttach') {   // them / go tep cua don: gop tren du lieu MOI NHAT trong khoa → 2 nguoi cung them khong de mat tep cua nhau
        if (!acc.edit) return jsonOut_({ ok: false, error: 'Khong co quyen sua don nay.', code: 'FORBIDDEN' });
        var slot = String(d.slot || ''); if (!KENH_FILE_SLOTS_.hasOwnProperty(slot)) return jsonOut_({ ok: false, error: 'Loai tep dinh kem khong hop le.' });
        var cur = _kenhJsonArr_(o2[slot]), urlOf = function (x) { return String(typeof x === 'string' ? x : (x && x.url) || ''); }, have = {}, added = 0, removed = '';
        var rm = String(d.remove || '');
        if (rm) cur = cur.filter(function (x) { if (urlOf(x) !== rm) return true; removed = (x && x.name) || 'tệp'; return false; });
        cur.forEach(function (x) { have[urlOf(x)] = 1; });
        (Object.prototype.toString.call(d.add) === '[object Array]' ? d.add : []).forEach(function (x) {
          var url = _crmStr_(x && x.url, 500); if (!/^https?:\/\//i.test(url) || have[url]) return;
          have[url] = 1; added++; cur.push({ name: _crmStr_(x.name, 200), url: url });
        });
        if (cur.length > KENH_MAX_FILES_) return jsonOut_({ ok: false, error: 'Toi da ' + KENH_MAX_FILES_ + ' tep moi muc.' });
        if (!added && !removed) return jsonOut_({ ok: true, unchanged: true, order: _kenhOrderObj_(o2) });
        o2[slot] = JSON.stringify(cur); o2.updatedAt = nowMs;
        if (slot === 'transferImages' && added) { try { _kenhEnsureMoneyTask_(all, o2, user, who, nowMs, sys, true); } catch (eM) { sys(o2.id, 'lỗi tự giao việc Check tiền: ' + (eM && eM.message || eM)); } }   // truoc khi ghi don: co the xoa dau 'da check'
        _kenhWrite_(all.orders.sh, KENH_ORDER_HEADERS_, o2);
        if (added) sys(o2.id, 'đã thêm ' + added + ' ' + KENH_FILE_SLOTS_[slot]);
        if (removed) sys(o2.id, 'đã gỡ ' + KENH_FILE_SLOTS_[slot] + ' "' + removed + '"');
        return jsonOut_({ ok: true, order: _kenhOrderObj_(o2) });
      }
      if (action === 'kenhUpdate') {
        if (!acc.edit) return jsonOut_({ ok: false, error: 'Khong co quyen sua don nay.', code: 'FORBIDDEN' });
        var patch = d.patch || {}, allow = {}; ['phone', 'kenh', 'saleName', 'product', 'phanLoai', 'deposit', 'total', 'diffExchange', 'custName', 'description', 'splitNote', 'transferImages', 'attachments'].forEach(function (k) { if (patch[k] !== undefined) allow[k] = patch[k]; });
        var merged = _kenhOrderObj_(o2); Object.keys(allow).forEach(function (k) { merged[k] = allow[k]; });
        var nn = _kenhNormalize_({ phone: merged.phone, kenh: merged.kenh, saleName: merged.saleName, product: merged.product, phanLoai: merged.phanLoai, deposit: merged.deposit, total: merged.total }, false);
        if (nn.error) return jsonOut_({ ok: false, error: nn.error });
        var pn = _kenhNormalize_(allow, true); if (pn.error) return jsonOut_({ ok: false, error: pn.error });
        var oldImgs = {}; _kenhJsonArr_(o2.transferImages).forEach(function (x) { oldImgs[String(typeof x === 'string' ? x : (x && x.url) || '')] = 1; });
        Object.keys(pn.v).forEach(function (k) { o2[k] = pn.v[k]; }); o2.updatedAt = nowMs;
        if (pn.v.transferImages !== undefined) { var grew = _kenhJsonArr_(o2.transferImages).some(function (x) { return !oldImgs[String(typeof x === 'string' ? x : (x && x.url) || '')]; }); try { _kenhEnsureMoneyTask_(all, o2, user, who, nowMs, sys, grew); } catch (eM) { sys(o2.id, 'lỗi tự giao việc Check tiền: ' + (eM && eM.message || eM)); } }
        _kenhWrite_(all.orders.sh, KENH_ORDER_HEADERS_, o2);
        sys(o2.id, 'đã sửa thông tin đơn (' + Object.keys(pn.v).join(', ') + ')');
        return jsonOut_({ ok: true, order: _kenhOrderObj_(o2) });
      }
      if (action === 'kenhMove') {
        var to = String(d.stage || ''), from2 = String(o2.stage || KENH_STAGES_[0]), note = _crmStr_(d.note, 500);
        if (KENH_STAGES_.indexOf(to) < 0) return jsonOut_({ ok: false, error: 'Giai doan khong hop le.' });
        if (to === from2) return jsonOut_({ ok: true, unchanged: true, order: _kenhOrderObj_(o2) });
        if (!acc.edit) return jsonOut_({ ok: false, error: 'Khong co quyen chuyen giai doan don nay.', code: 'FORBIDDEN' });
        if (KENH_FINAL_[from2] && !_kenhIsAdmin_(user)) return jsonOut_({ ok: false, error: 'Don da ' + from2 + ', chi admin moi mo lai duoc.', code: 'FORBIDDEN' });
        if (to === 'Thất bại' && !note) return jsonOut_({ ok: false, error: 'Chuyen sang That bai phai ghi ly do.' });
        _kenhDoMove_(all, o2, to, note, user, who, nowMs, sys, 'chuyển giai đoạn');
        return jsonOut_({ ok: true, order: _kenhOrderObj_(o2) });
      }
      if (action === 'kenhAdvance') {
        var adv = _kenhNextStage_(String(o2.stage || KENH_STAGES_[0]));
        if (!adv) return jsonOut_({ ok: false, error: 'Don da o giai doan cuoi, khong the chuyen tiep.' });
        if (!_kenhCanAdvance_(user, o2, acc, all, kenhFlowRead_())) return jsonOut_({ ok: false, error: 'Ban khong thuoc bo phan cua giai doan "' + o2.stage + '" nen chua chuyen tiep duoc (nhờ người của bộ phận hoặc admin).', code: 'FORBIDDEN' });
        var fromA = String(o2.stage || KENH_STAGES_[0]), rr = _kenhDoMove_(all, o2, adv, _crmStr_(d.note, 500), user, who, nowMs, sys, 'chuyển tiếp');
        return jsonOut_({ ok: true, from: fromA, to: adv, tasksCreated: rr.made, order: _kenhOrderObj_(o2) });
      }
      if (action === 'kenhTaskSave') {
        if (!acc.edit) return jsonOut_({ ok: false, error: 'Khong co quyen tao cong viec trong don nay.', code: 'FORBIDDEN' });
        var nf = _kenhTaskFields_(d.task, null); if (nf.error) return jsonOut_({ ok: false, error: nf.error });
        if (all.tasks.rows.filter(function (t) { return t.orderId === o2.id; }).length >= KENH_MAX_TASKS_) return jsonOut_({ ok: false, error: 'Don co qua nhieu cong viec (toi da ' + KENH_MAX_TASKS_ + ').' });
        // Mã việc theo thời điểm tạo: xoá 1 việc thì mã đó không cấp lại (màn hình cũ của người khác không bấm trúng việc mới).
        var t2 = Object.assign({ id: _kenhNextId_(all.tasks.rows, 'id', nowMs - 1), orderId: o2.id, status: 'open', createdAt: nowMs, createdBy: who.username, doneAt: '', doneBy: '', doneNote: '' }, nf);
        _kenhAppend_(all.tasks.sh, KENH_TASK_HEADERS_, t2);
        sys(o2.id, 'đã tạo công việc "' + t2.title + '"' + (t2.assigneeName ? ' giao cho ' + t2.assigneeName : '') + (t2.dept ? ' (' + t2.dept + ')' : ''));
        if (t2.assignee) _kenhNotify_(o2, all.tasks.rows.concat([t2]), who, [t2.assignee], 'kenh_task', { kenh_task: 'giao bạn việc "' + t2.title + '" — đơn ' + o2.phone + ' (' + o2.maBoDem + ')' });
        return jsonOut_({ ok: true, task: _kenhTaskObj_(t2) });
      }
      if (action === 'kenhTaskEdit' || action === 'kenhTaskDelete') {
        var te = all.tasks.rows.filter(function (t) { return t.id === String(d.taskId || ''); })[0];
        if (!te || te.orderId !== o2.id) return jsonOut_({ ok: false, error: 'Khong tim thay cong viec (co the da bi xoa).' });
        // Viec Check tien tu dong: khong sua tay, chi admin xoa va chi khi con cho. Nguoi tao viec nay thuong la Sale — cho sua/xoa thi Sale doi nguoi nhan roi tu xac nhan tien.
        if (String(te.kind) === 'money') {
          if (action === 'kenhTaskEdit') return jsonOut_({ ok: false, error: 'Viec Check tien tu dong, khong sua tay.', code: 'FORBIDDEN' });
          if (!_kenhIsAdmin_(user)) return jsonOut_({ ok: false, error: 'Chi admin moi xoa duoc viec Check tien.', code: 'FORBIDDEN' });
          if (String(te.status) === 'done') return jsonOut_({ ok: false, error: 'Da check tien, bam "Bo xac nhan" truoc khi xoa.' });
        } else if (!(_kenhIsAdmin_(user) || String(te.createdBy || '').toLowerCase() === who.username.toLowerCase())) return jsonOut_({ ok: false, error: 'Chi nguoi tao viec hoac admin moi sua / xoa duoc.', code: 'FORBIDDEN' });
        if (action === 'kenhTaskDelete') {
          all.tasks.sh.deleteRow(te._row);
          sys(o2.id, 'đã xoá công việc "' + te.title + '"' + (te.assigneeName ? ' (giao cho ' + te.assigneeName + ')' : '') + (te.status === 'done' ? ' — việc đã xong' : ''));
          return jsonOut_({ ok: true, deleted: te.id });
        }
        if (String(te.status) === 'done') return jsonOut_({ ok: false, error: 'Viec da xong, bam "Mo lai" truoc khi sua.' });
        var ef = _kenhTaskFields_(d.task, te); if (ef.error) return jsonOut_({ ok: false, error: ef.error });
        var diff = [], newAsg = String(ef.assignee).toLowerCase() !== String(te.assignee || '').toLowerCase();
        if (ef.title !== String(te.title)) diff.push('đổi tên từ "' + te.title + '"');
        if (newAsg) diff.push(ef.assigneeName ? 'giao cho ' + ef.assigneeName : 'bỏ người được giao');
        if (ef.dept !== String(te.dept || '')) diff.push('bộ phận');
        if ((Number(ef.dueAt) || 0) !== (Number(te.dueAt) || 0)) diff.push('hạn xong');
        if (ef.note !== String(te.note || '')) diff.push('ghi chú');
        if (!diff.length) return jsonOut_({ ok: true, unchanged: true, task: _kenhTaskObj_(te) });
        Object.assign(te, ef); _kenhWrite_(all.tasks.sh, KENH_TASK_HEADERS_, te);
        sys(o2.id, 'đã sửa công việc "' + te.title + '": ' + diff.join(', '));
        if (newAsg && te.assignee) _kenhNotify_(o2, all.tasks.rows, who, [te.assignee], 'kenh_task', { kenh_task: 'giao bạn việc "' + te.title + '" — đơn ' + o2.phone + ' (' + o2.maBoDem + ')' });
        return jsonOut_({ ok: true, task: _kenhTaskObj_(te) });
      }
      if (action === 'kenhMoneyOk') {
        var mt = _kenhMoneyTask_(all, o2);
        if (!mt) return jsonOut_({ ok: false, error: 'Don nay chua co viec Check tien (chua co anh chuyen khoan).' });
        var mok = !(d.ok === false || d.ok === 'false' || d.ok === 0), isMem = _kenhAsgHas_(mt.assignee, _kenhMe_(user).toLowerCase());
        if (!(_kenhIsAdmin_(user) || isMem || (!mok && String(mt.doneBy || '').toLowerCase() === _kenhMe_(user).toLowerCase()))) return jsonOut_({ ok: false, error: 'Chi nguoi thuoc phong check tien hoac admin moi xac nhan duoc.', code: 'FORBIDDEN' });
        if (mok && String(mt.status) === 'done') return jsonOut_({ ok: true, unchanged: true, order: _kenhOrderObj_(o2), task: _kenhTaskObj_(mt) });
        _kenhMoneySet_(all, o2, mt, user, who, nowMs, mok, _crmStr_(d.note, 500), sys);
        return jsonOut_({ ok: true, order: _kenhOrderObj_(o2), task: _kenhTaskObj_(mt) });
      }
      if (action === 'kenhTaskDone') {
        var tt = all.tasks.rows.filter(function (t) { return t.id === String(d.taskId || ''); })[0];
        if (!tt) return jsonOut_({ ok: false, error: 'Khong tim thay cong viec.' });
        var meL = who.username.toLowerCase();
        // viec Check tien: NGUOI TAO (sale) khong tu danh dau xong — chi nguoi nhan viec (phong check tien) hoac admin
        if (!(_kenhIsAdmin_(user) || _kenhAsgHas_(tt.assignee, meL) || (String(tt.kind) !== 'money' && String(tt.createdBy || '').toLowerCase() === meL))) return jsonOut_({ ok: false, error: 'Chi nguoi duoc giao, nguoi tao viec hoac admin moi danh dau duoc.', code: 'FORBIDDEN' });
        var done = !(d.done === false || d.done === 'false' || d.done === 0), wasDone = String(tt.status) === 'done';
        if (String(tt.kind) === 'money') { _kenhMoneySet_(all, o2, tt, user, who, nowMs, done, _crmStr_(d.note, 500), sys); return jsonOut_({ ok: true, task: _kenhTaskObj_(tt), order: _kenhOrderObj_(o2) }); }
        tt.status = done ? 'done' : 'open'; tt.doneAt = done ? nowMs : ''; tt.doneBy = done ? who.username : ''; tt.doneNote = done ? _crmStr_(d.note, 500) : '';
        _kenhWrite_(all.tasks.sh, KENH_TASK_HEADERS_, tt);
        sys(o2.id, (done ? 'đã hoàn thành' : 'mở lại') + ' công việc "' + tt.title + '"' + (done && tt.doneNote ? ' — ' + tt.doneNote : ''));
        // Chuông khi việc vừa chuyển sang xong (bấm lại việc đã xong không báo lần nữa): người giao việc, người tạo đơn, Sale bán, người theo dõi.
        if (done && !wasDone) _kenhNotify_(o2, all.tasks.rows, who, [tt.createdBy, o2.createdBy].concat(_kenhList_(o2.saleName), _kenhList_(o2.followers)), 'kenh_done', { kenh_done: 'đã xong việc "' + tt.title + '" — đơn ' + o2.phone + ' (' + o2.maBoDem + ')' + (tt.doneNote ? ': ' + tt.doneNote : '') });
        return jsonOut_({ ok: true, task: _kenhTaskObj_(tt) });
      }
      return jsonOut_({ ok: false, error: 'Action khong hop le.' });
    });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi don kenh: ' + (err && err.message || err) }); }
}


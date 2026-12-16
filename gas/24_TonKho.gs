// ═══════════════════════════════════════════════════════════════════════════════════════════════
//  TON KHO (thay Pos cho ton kho) — 24_TonKho
//  Sheet 'Kho' (admin tao; leaders/staff = JSON mang username), 'TonKho' (khoId, maHang, tenHang, ton, minTon, updatedAt, updatedBy, ver),
//  'TonKhoLog' (moi lan doi so luong deu ghi: ai, luc nao, truoc/sau, ly do).
//  Quyen: admin = tat ca (tao/sua kho, phan quyen); leader cua kho = them/sua/xoa mat hang + nhap Excel + sua so luong; staff cua kho = sua so luong (nhap/xuat/kiem ke).
//  XEM: moi nguoi (GET cong khai nhu cac GET khac cua CRM). GHI: bat buoc token phien (_sessUser_), kiem quyen theo kho, khoa script (LockService) vi nhieu nguoi cung sua.
//  Chong ghi de: moi dong co 'ver' tang moi lan ghi; tonKhoSet gui expectedVer, lech => code CONFLICT kem dong hien tai. tonKhoAdjust (+/- delta) tinh tren so hien tai nen khong mat so khi 2 nguoi cung nhap.
//  KHONG cho ton am (tra loi ro). Tru ton tu dong theo don: CHUA lam (can chot kho nao / combo / hoan don) — xem docs/crm-kb.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
var SH_KHO = 'Kho';
var KHO_HEADERS = ['id','name','leaders','staff','active','note','createdAt','createdBy','group','kind'];
// Phân nhóm kho (Duyên chốt 4/12): group = 'quay' (Kho Quầy) | 'online' (Kho Online = kho tổng); kind = loại kho con của Online (thanhpham, sanxuat, nvl, ncc, baohanh, khac). Kho cũ chưa phân nhóm: group ''.
var KHO_GROUPS_ = { quay: 'Kho Quầy', online: 'Kho Online' };
var KHO_KINDS_ = { thanhpham: 'Kho Thành phẩm', sanxuat: 'Kho Sản xuất', nvl: 'Kho Nguyên vật liệu', ncc: 'Kho Nhà cung cấp', baohanh: 'Kho Bảo hành', khac: 'Khác' };
// Thứ tự ưu tiên lấy hàng RIÊNG từng sản phẩm: sheet 'KhoUuTien' [maHang, order(JSON mảng id kho), updatedAt, updatedBy]. Không cài = dùng thứ tự chung (KhoCauHinh.priority) rồi tới kho Online còn lại.
var SH_KHOUUTIEN = 'KhoUuTien';
var KHOUUTIEN_HEADERS = ['maHang','order','updatedAt','updatedBy'];
var SH_TONKHO = 'TonKho';
var TONKHO_HEADERS = ['khoId','maHang','tenHang','ton','minTon','updatedAt','updatedBy','ver'];
var SH_TONKHO_LOG = 'TonKhoLog';
var TONKHO_LOG_HEADERS = ['id','ts','khoId','maHang','tenHang','user','loai','before','after','delta','lyDo','ref'];
var TONKHO_IMPORT_MAX_ = 20000;

function _khoJsonArr_(v) {
  try { var a = v ? JSON.parse(v) : []; return Array.isArray(a) ? a : []; }
  catch (e) { return String(v || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
}
function _khoUnames_(arr) {
  var seen = {}, out = [];
  (arr || []).forEach(function (u) { var k = String(u == null ? '' : u).trim().toLowerCase(); if (k && !seen[k]) { seen[k] = true; out.push(k); } });
  return out;
}
function _khoFromRow_(r) {
  var act = !(r[4] === false || r[4] === 0 || String(r[4]).toLowerCase() === 'false');
  return { id: String(r[0]), name: String(r[1] || ''), leaders: _khoUnames_(_khoJsonArr_(r[2])), staff: _khoUnames_(_khoJsonArr_(r[3])),
    active: act, note: String(r[5] || ''), createdAt: String(r[6] || ''), createdBy: String(r[7] || ''),
    group: KHO_GROUPS_[String(r[8] || '')] ? String(r[8]) : '', kind: KHO_KINDS_[String(r[9] || '')] ? String(r[9]) : '' };
}
function readKho_() {
  var sh = getSheet_(SH_KHO, KHO_HEADERS), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, KHO_HEADERS.length).getValues().filter(function (r) { return r[0]; }).map(_khoFromRow_);
}
function _khoById_(id) {
  var all = readKho_();
  for (var i = 0; i < all.length; i++) if (all[i].id === String(id)) return all[i];
  return null;
}
// Muc quyen cua user tren 1 kho: 'admin' | 'leader' | 'staff' | ''.
function _khoLevel_(user, kho) {
  if (!user) return '';
  if (user.role === 'admin') return 'admin';
  var un = String(user.username || '').trim().toLowerCase();
  if (!un || !kho) return '';
  if (kho.leaders.indexOf(un) !== -1) return 'leader';
  if (kho.staff.indexOf(un) !== -1) return 'staff';
  return '';
}
// need: 'edit' (staff+) | 'manage' (leader+) | 'admin'.
function _khoAllows_(level, need) {
  var rank = { '': 0, staff: 1, leader: 2, admin: 3 }, req = { edit: 1, manage: 2, admin: 3 };
  return (rank[level] || 0) >= (req[need] || 99);
}
function _tonkhoCode_(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
function _tonkhoKey_(khoId, code) { return String(khoId) + '|' + _tonkhoCode_(code).toUpperCase(); }
// So luong: nhan so, '12', '1.000' (dau cham ngan cach nghin), '1,5' / '1.5' (thap phan). NaN neu khong doc duoc.
function _khoNum_(v) {
  if (typeof v === 'number') return isFinite(v) ? Math.round(v * 1000) / 1000 : NaN;
  var t = String(v == null ? '' : v).replace(/\s/g, '');
  if (!t) return NaN;
  if (/^-?\d+$/.test(t)) return parseInt(t, 10);
  if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) return parseInt(t.replace(/\./g, ''), 10);
  if (/^-?\d+[.,]\d+$/.test(t)) return Math.round(parseFloat(t.replace(',', '.')) * 1000) / 1000;
  return NaN;
}
function _khoNowIso_() { return new Date().toISOString(); }
function _khoNewId_(prefix) { return prefix + Utilities.getUuid().replace(/-/g, '').slice(0, 10); }
function _khoAuth_(data) {
  var su = _sessUser_(data && data.token);
  return su ? { user: su } : { err: jsonOut_({ error: 'Can dang nhap.', code: 'AUTH' }) };
}
function _khoWithLock_(fn) {
  var lock = LockService.getScriptLock();
  try { lock.waitLock(15000); } catch (e) { return jsonOut_({ error: 'He thong ban, thu lai.' }); }
  try { return fn(); } finally { try { lock.releaseLock(); } catch (e2) {} }
}
// Kiem quyen + kho ton tai + dang hoat dong. Tra { user, kho, level } hoac { err }.
function _khoGate_(data, need) {
  var a = _khoAuth_(data); if (a.err) return a;
  var kho = _khoById_(data && data.khoId);
  if (!kho) return { err: jsonOut_({ error: 'Khong tim thay kho.' }) };
  var level = _khoLevel_(a.user, kho);
  if (!_khoAllows_(level, need)) return { err: jsonOut_({ error: need === 'manage' ? 'Chi leader cua kho nay hoac admin moi duoc thuc hien thao tac nay.' : 'Ban khong co quyen sua kho nay.', code: 'FORBIDDEN' }) };
  if (!kho.active) return { err: jsonOut_({ error: 'Kho da ngung hoat dong.' }) };
  return { user: a.user, kho: kho, level: level };
}

function _tonkhoItemFromRow_(r) {
  var mt = (r[4] === '' || r[4] == null) ? null : Number(r[4]);
  return { khoId: String(r[0]), maHang: String(r[1]), tenHang: String(r[2] || ''), ton: Number(r[3]) || 0, minTon: (mt === null || isNaN(mt)) ? null : mt,
    updatedAt: String(r[5] || ''), updatedBy: String(r[6] || ''), ver: parseInt(r[7], 10) || 1 };
}
function _tonkhoItemToRow_(it) { return [it.khoId, it.maHang, it.tenHang || '', it.ton, it.minTon == null ? '' : it.minTon, it.updatedAt || '', it.updatedBy || '', it.ver || 1]; }
function readTonKho_(khoId) {
  var sh = getSheet_(SH_TONKHO, TONKHO_HEADERS), last = sh.getLastRow();
  if (last < 2) return [];
  var out = sh.getRange(2, 1, last - 1, TONKHO_HEADERS.length).getValues().filter(function (r) { return r[0] && r[1] !== ''; }).map(_tonkhoItemFromRow_);
  return khoId ? out.filter(function (x) { return x.khoId === String(khoId); }) : out;
}
// Doc 1 lan: { sh, items (mang item kem .row = so dong tren sheet), idx (key -> vi tri trong items) }
function _tonkhoLoad_() {
  var sh = getSheet_(SH_TONKHO, TONKHO_HEADERS), last = sh.getLastRow(), items = [], idx = {};
  if (last >= 2) {
    var vals = sh.getRange(2, 1, last - 1, TONKHO_HEADERS.length).getValues();
    for (var i = 0; i < vals.length; i++) {
      if (!vals[i][0] || vals[i][1] === '') continue;
      var it = _tonkhoItemFromRow_(vals[i]); it.row = i + 2; idx[_tonkhoKey_(it.khoId, it.maHang)] = items.length; items.push(it);
    }
  }
  return { sh: sh, items: items, idx: idx };
}
function _tonkhoLog_(entries) {
  if (!entries.length) return;
  var sh = getSheet_(SH_TONKHO_LOG, TONKHO_LOG_HEADERS), now = _khoNowIso_();
  var rows = entries.map(function (e) {
    return [_khoNewId_('L'), now, e.khoId, e.maHang, e.tenHang || '', e.user, e.loai, e.before == null ? '' : e.before, e.after == null ? '' : e.after,
      e.delta == null ? '' : e.delta, e.lyDo || '', e.ref || ''];
  });
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, TONKHO_LOG_HEADERS.length).setValues(rows);
}
function readTonKhoLog_(p) {
  var sh = getSheet_(SH_TONKHO_LOG, TONKHO_LOG_HEADERS), last = sh.getLastRow();
  if (last < 2) return [];
  var limit = Math.max(1, Math.min(1000, parseInt(p && p.limit, 10) || 200));
  var from = Math.max(2, last - 20000 + 1);   // chi quet toi da 20.000 dong cuoi (log chi tang them)
  var vals = sh.getRange(from, 1, last - from + 1, TONKHO_LOG_HEADERS.length).getValues();
  var kid = p && p.khoId ? String(p.khoId) : '', ma = p && p.maHang ? _tonkhoCode_(p.maHang).toUpperCase() : '', out = [];
  for (var i = vals.length - 1; i >= 0 && out.length < limit; i--) {
    var r = vals[i];
    if (kid && String(r[2]) !== kid) continue;
    if (ma && _tonkhoCode_(r[3]).toUpperCase() !== ma) continue;
    out.push({ id: String(r[0]), ts: String(r[1]), khoId: String(r[2]), maHang: String(r[3]), tenHang: String(r[4] || ''), user: String(r[5] || ''), loai: String(r[6] || ''),
      before: r[7] === '' ? null : Number(r[7]), after: r[8] === '' ? null : Number(r[8]), delta: r[9] === '' ? null : Number(r[9]), lyDo: String(r[10] || ''), ref: String(r[11] || '') });
  }
  return out;
}

// ── Kho: chi admin ──
function khoSave_(data) {
  var a = _khoAuth_(data); if (a.err) return a.err;
  if (a.user.role !== 'admin') return jsonOut_({ error: 'Chi admin moi duoc tao/sua kho.', code: 'FORBIDDEN' });
  var k = data.kho || {}, name = String(k.name || '').trim();
  if (!name) return jsonOut_({ error: 'Thieu ten kho.' });
  return _khoWithLock_(function () {
    var sh = getSheet_(SH_KHO, KHO_HEADERS), last = sh.getLastRow(), vals = last >= 2 ? sh.getRange(2, 1, last - 1, KHO_HEADERS.length).getValues() : [];
    var id = k.id ? String(k.id) : '', row = 0;
    for (var i = 0; i < vals.length; i++) {
      if (id && String(vals[i][0]) === id) row = i + 2;
      else if (String(vals[i][1]).trim().toLowerCase() === name.toLowerCase() && String(vals[i][0]) !== id) return jsonOut_({ error: 'Da co kho ten "' + name + '".' });
    }
    if (id && !row) return jsonOut_({ error: 'Khong tim thay kho de sua.' });
    var users = readUsers_(getCrmSS_().getSheetByName(SH_USER)), known = {};
    users.forEach(function (u) { known[String(u.username || '').trim().toLowerCase()] = true; });
    var leaders = _khoUnames_(k.leaders), staff = _khoUnames_(k.staff).filter(function (u) { return leaders.indexOf(u) === -1; });
    var bad = leaders.concat(staff).filter(function (u) { return !known[u]; });
    if (bad.length) return jsonOut_({ error: 'Khong co tai khoan: ' + bad.join(', ') });
    var active = k.active === false ? false : true;
    var oldK = row ? _khoFromRow_(vals[row - 2]) : null;
    var group = k.group === undefined ? (oldK ? oldK.group : '') : String(k.group || ''), kind = k.kind === undefined ? (oldK ? oldK.kind : '') : String(k.kind || '');
    if (group && !KHO_GROUPS_[group]) return jsonOut_({ error: 'Nhom kho khong hop le (quay / online).' });
    if (kind && !KHO_KINDS_[kind]) return jsonOut_({ error: 'Loai kho con khong hop le.' });
    if (group !== 'online') kind = '';   // loại kho con chỉ có ở Kho Online
    if (row) {
      sh.getRange(row, 1, 1, KHO_HEADERS.length).setValues([[oldK.id, name, JSON.stringify(leaders), JSON.stringify(staff), active, String(k.note || ''), oldK.createdAt, oldK.createdBy, group, kind]]);
      return jsonOut_({ ok: true, kho: { id: oldK.id, name: name, leaders: leaders, staff: staff, active: active, note: String(k.note || ''), group: group, kind: kind } });
    }
    id = _khoNewId_('K');
    sh.getRange(last + 1, 1, 1, KHO_HEADERS.length).setValues([[id, name, JSON.stringify(leaders), JSON.stringify(staff), active, String(k.note || ''), _khoNowIso_(), a.user.username, group, kind]]);
    return jsonOut_({ ok: true, kho: { id: id, name: name, leaders: leaders, staff: staff, active: active, note: String(k.note || ''), group: group, kind: kind } });
  });
}

// ── Thứ tự ưu tiên lấy hàng theo từng sản phẩm ──
function readKhoUuTien_() {
  var sh = getCrmSS_().getSheetByName(SH_KHOUUTIEN), last = sh ? sh.getLastRow() : 0, map = {};   // chỉ ĐỌC, không tạo sheet
  if (last < 2) return map;
  sh.getRange(2, 1, last - 1, 2).getValues().forEach(function (r) { var c = _tonkhoCode_(r[0]).toUpperCase(); if (c) map[c] = _khoJsonArr_(r[1]).map(String); });
  return map;
}
// POST khoUuTienSave {token, maHang, order:[khoId...]}: admin, hoặc leader của MỌI kho trong danh sách. order rỗng = xoá cài riêng (về thứ tự chung).
function khoUuTienSave_(data) {
  var a = _khoAuth_(data); if (a.err) return a.err;
  var code = _tonkhoCode_(data && data.maHang); if (!code) return jsonOut_({ error: 'Thieu ma hang.' });
  var ids = []; (Array.isArray(data.order) ? data.order : []).forEach(function (x) { x = String(x); if (ids.indexOf(x) < 0) ids.push(x); });
  return _khoWithLock_(function () {
    var all = readKho_(), byId = {}; all.forEach(function (k) { byId[k.id] = k; });
    for (var i = 0; i < ids.length; i++) {
      var k = byId[ids[i]]; if (!k) return jsonOut_({ error: 'Kho khong ton tai: ' + ids[i] });
      if (!_khoAllows_(_khoLevel_(a.user, k), 'manage')) return jsonOut_({ error: 'Ban khong phai leader cua kho "' + k.name + '" — chi leader/admin dat uu tien.', code: 'FORBIDDEN' });
      if (!k.active) return jsonOut_({ error: 'Kho "' + k.name + '" da ngung hoat dong.' });
    }
    if (!ids.length && a.user.role !== 'admin' && !all.some(function (k) { return _khoAllows_(_khoLevel_(a.user, k), 'manage'); })) return jsonOut_({ error: 'Khong co quyen.', code: 'FORBIDDEN' });
    var sh = getSheet_(SH_KHOUUTIEN, KHOUUTIEN_HEADERS), last = sh.getLastRow(), vals = last >= 2 ? sh.getRange(2, 1, last - 1, 1).getValues() : [], row = 0;
    for (var j = 0; j < vals.length; j++) if (_tonkhoCode_(vals[j][0]).toUpperCase() === code.toUpperCase()) { row = j + 2; break; }
    var line = [code, JSON.stringify(ids), _khoNowIso_(), String(a.user.username || '')];
    if (row) sh.getRange(row, 1, 1, KHOUUTIEN_HEADERS.length).setValues([line]); else if (ids.length) sh.getRange(last + 1, 1, 1, KHOUUTIEN_HEADERS.length).setValues([line]);
    return jsonOut_({ ok: true, maHang: code, order: ids });
  });
}

// ── So luong ──
// Dat so luong = newQty (kiem ke). Bat buoc ly do. expectedVer (neu gui) phai khop ver hien tai.
function tonKhoSet_(data) {
  var g = _khoGate_(data, 'edit'); if (g.err) return g.err;
  var code = _tonkhoCode_(data.maHang), q = _khoNum_(data.newQty), why = String(data.lyDo || '').trim();
  if (!code) return jsonOut_({ error: 'Thieu ma hang.' });
  if (isNaN(q)) return jsonOut_({ error: 'So luong khong hop le.' });
  if (q < 0) return jsonOut_({ error: 'Ton kho khong the am.' });
  if (why.length < 2) return jsonOut_({ error: 'Nhap ly do (kiem ke / nhap / xuat...).' });
  return _khoWithLock_(function () {
    var L = _tonkhoLoad_(), pos = L.idx[_tonkhoKey_(g.kho.id, code)];
    if (pos === undefined) return jsonOut_({ error: 'Chua co mat hang "' + code + '" trong kho nay.' });
    var it = L.items[pos];
    if (data.expectedVer != null && Number(data.expectedVer) !== it.ver) return jsonOut_({ error: 'Co nguoi vua sua mat hang nay. Tai lai roi thu lai.', code: 'CONFLICT', current: it });
    var before = it.ton; it.ton = q; it.ver += 1; it.updatedAt = _khoNowIso_(); it.updatedBy = g.user.username;
    L.sh.getRange(it.row, 1, 1, TONKHO_HEADERS.length).setValues([_tonkhoItemToRow_(it)]);
    _tonkhoLog_([{ khoId: it.khoId, maHang: it.maHang, tenHang: it.tenHang, user: g.user.username, loai: 'kiem_ke', before: before, after: q, delta: Math.round((q - before) * 1000) / 1000, lyDo: why }]);
    return jsonOut_({ ok: true, item: it });
  });
}
// Nhap (+) / xuat (-) theo delta tren so HIEN TAI (an toan khi nhieu nguoi cung thao tac). Ly do tuy chon.
function tonKhoAdjust_(data) {
  var g = _khoGate_(data, 'edit'); if (g.err) return g.err;
  var code = _tonkhoCode_(data.maHang), d = _khoNum_(data.delta);
  if (!code) return jsonOut_({ error: 'Thieu ma hang.' });
  if (isNaN(d) || d === 0) return jsonOut_({ error: 'So luong nhap/xuat khong hop le.' });
  return _khoWithLock_(function () {
    var L = _tonkhoLoad_(), pos = L.idx[_tonkhoKey_(g.kho.id, code)];
    if (pos === undefined) return jsonOut_({ error: 'Chua co mat hang "' + code + '" trong kho nay.' });
    var it = L.items[pos], after = Math.round((it.ton + d) * 1000) / 1000;
    if (after < 0) return jsonOut_({ error: 'Khong du ton: hien co ' + it.ton + ', xuat ' + (-d) + '.', code: 'NEGATIVE', current: it });
    var before = it.ton; it.ton = after; it.ver += 1; it.updatedAt = _khoNowIso_(); it.updatedBy = g.user.username;
    L.sh.getRange(it.row, 1, 1, TONKHO_HEADERS.length).setValues([_tonkhoItemToRow_(it)]);
    _tonkhoLog_([{ khoId: it.khoId, maHang: it.maHang, tenHang: it.tenHang, user: g.user.username, loai: d > 0 ? 'nhap' : 'xuat', before: before, after: after, delta: d, lyDo: String(data.lyDo || '').trim() }]);
    return jsonOut_({ ok: true, item: it });
  });
}

// ── Mat hang: leader/admin ──
// Them moi (ton ban dau = data.ton, mac dinh 0) hoac sua ten / muc canh bao (minTon). Khong doi ton cua mat hang da co (dung tonKhoSet/Adjust).
function tonKhoItemSave_(data) {
  var g = _khoGate_(data, 'manage'); if (g.err) return g.err;
  var code = _tonkhoCode_(data.maHang), name = String(data.tenHang || '').trim();
  if (!code) return jsonOut_({ error: 'Thieu ma hang.' });
  var mt = (data.minTon === '' || data.minTon == null) ? null : _khoNum_(data.minTon);
  if (mt !== null && (isNaN(mt) || mt < 0)) return jsonOut_({ error: 'Muc canh bao khong hop le.' });
  return _khoWithLock_(function () {
    var L = _tonkhoLoad_(), pos = L.idx[_tonkhoKey_(g.kho.id, code)], now = _khoNowIso_();
    if (pos !== undefined) {
      var it = L.items[pos]; it.tenHang = name || it.tenHang; it.minTon = mt; it.ver += 1; it.updatedAt = now; it.updatedBy = g.user.username;
      L.sh.getRange(it.row, 1, 1, TONKHO_HEADERS.length).setValues([_tonkhoItemToRow_(it)]);
      return jsonOut_({ ok: true, item: it, created: false });
    }
    var q0 = (data.ton === '' || data.ton == null) ? 0 : _khoNum_(data.ton);
    if (isNaN(q0) || q0 < 0) return jsonOut_({ error: 'Ton ban dau khong hop le.' });
    var nit = { khoId: g.kho.id, maHang: code, tenHang: name, ton: q0, minTon: mt, updatedAt: now, updatedBy: g.user.username, ver: 1 };
    L.sh.getRange(L.sh.getLastRow() + 1, 1, 1, TONKHO_HEADERS.length).setValues([_tonkhoItemToRow_(nit)]);
    _tonkhoLog_([{ khoId: nit.khoId, maHang: code, tenHang: name, user: g.user.username, loai: 'tao', before: null, after: q0, delta: q0, lyDo: String(data.lyDo || 'Them mat hang').trim() }]);
    return jsonOut_({ ok: true, item: nit, created: true });
  });
}
function tonKhoItemDelete_(data) {
  var g = _khoGate_(data, 'manage'); if (g.err) return g.err;
  var code = _tonkhoCode_(data.maHang);
  if (!code) return jsonOut_({ error: 'Thieu ma hang.' });
  return _khoWithLock_(function () {
    var L = _tonkhoLoad_(), pos = L.idx[_tonkhoKey_(g.kho.id, code)];
    if (pos === undefined) return jsonOut_({ error: 'Khong tim thay mat hang.' });
    var it = L.items[pos];
    if (data.expectedVer != null && Number(data.expectedVer) !== it.ver) return jsonOut_({ error: 'Co nguoi vua sua mat hang nay. Tai lai roi thu lai.', code: 'CONFLICT', current: it });
    _tonkhoLog_([{ khoId: it.khoId, maHang: it.maHang, tenHang: it.tenHang, user: g.user.username, loai: 'xoa', before: it.ton, after: null, delta: -it.ton, lyDo: String(data.lyDo || 'Xoa mat hang').trim() }]);
    L.sh.deleteRow(it.row);
    return jsonOut_({ ok: true });
  });
}

// Nhap hang loat (vd file Excel tong hop ton kho cua Pos): items = [{maHang, tenHang, ton}]. mode 'set' = dat ton = so trong file; 'add' = cong them.
// Ma moi -> tao mat hang. Dong loi/trung bi bo qua + bao lai. Mac dinh ghi log 'import' cho tung dong CO DOI.
function tonKhoImport_(data) {
  var g = _khoGate_(data, 'manage'); if (g.err) return g.err;
  var items = Array.isArray(data.items) ? data.items : [], mode = data.mode === 'add' ? 'add' : 'set';
  if (!items.length) return jsonOut_({ error: 'Khong co dong nao de nhap.' });
  if (items.length > TONKHO_IMPORT_MAX_) return jsonOut_({ error: 'Qua nhieu dong (toi da ' + TONKHO_IMPORT_MAX_ + ').' });
  return _khoWithLock_(function () {
    return jsonOut_(_tonkhoImportApply_(g.kho.id, items, mode, g.user.username, String(data.lyDo || '').trim() || ('Nhap Excel (' + mode + ')')));
  });
}
// Loi nhap hang loat (PHAI goi trong _khoWithLock_). Dung chung: nhap Excel tu web va lay tu link Drive.
function _tonkhoImportApply_(khoId, items, mode, user, why) {
    var L = _tonkhoLoad_(), now = _khoNowIso_();
    var skipped = [], seenCode = {}, created = 0, updated = 0, unchanged = 0, dupInFile = 0, logs = [], newRows = [], dirtyRows = {};
    items.forEach(function (x, n) {
      var code = _tonkhoCode_(x && x.maHang), q = _khoNum_(x && x.ton);
      if (!code) { skipped.push({ n: n + 1, reason: 'thieu ma hang' }); return; }
      if (isNaN(q)) { skipped.push({ n: n + 1, maHang: code, reason: 'so luong khong hop le' }); return; }
      var key = _tonkhoKey_(khoId, code);
      if (seenCode[key]) { dupInFile++; skipped.push({ n: n + 1, maHang: code, reason: 'trung ma trong file (giu dong dau)' }); return; }
      seenCode[key] = true;
      var pos = L.idx[key], name = String((x && x.tenHang) || '').trim();
      if (pos === undefined) {
        var target = q;   // ma moi: 'set' va 'add' deu bat dau tu so trong file
        if (target < 0) { skipped.push({ n: n + 1, maHang: code, reason: 'ton am' }); return; }
        var nit = { khoId: khoId, maHang: code, tenHang: name, ton: target, minTon: null, updatedAt: now, updatedBy: user, ver: 1 };
        L.idx[key] = L.items.length; nit.row = 0; L.items.push(nit); newRows.push(nit); created++;
        logs.push({ khoId: nit.khoId, maHang: code, tenHang: name, user: user, loai: 'import', before: null, after: target, delta: target, lyDo: why });
        return;
      }
      var it = L.items[pos], after = mode === 'add' ? Math.round((it.ton + q) * 1000) / 1000 : q;
      if (after < 0) { skipped.push({ n: n + 1, maHang: code, reason: 'ton se am' }); return; }
      if (after === it.ton && (!name || name === it.tenHang)) { unchanged++; return; }
      var before = it.ton; it.ton = after; if (name) it.tenHang = name; it.ver += 1; it.updatedAt = now; it.updatedBy = user; dirtyRows[it.row] = it; updated++;
      if (after !== before) logs.push({ khoId: it.khoId, maHang: it.maHang, tenHang: it.tenHang, user: user, loai: 'import', before: before, after: after, delta: Math.round((after - before) * 1000) / 1000, lyDo: why });
    });
    Object.keys(dirtyRows).forEach(function (r) { L.sh.getRange(Number(r), 1, 1, TONKHO_HEADERS.length).setValues([_tonkhoItemToRow_(dirtyRows[r])]); });
    if (newRows.length) L.sh.getRange(L.sh.getLastRow() + 1, 1, newRows.length, TONKHO_HEADERS.length).setValues(newRows.map(_tonkhoItemToRow_));
    _tonkhoLog_(logs);
    return { ok: true, mode: mode, total: items.length, created: created, updated: updated, unchanged: unchanged, duplicatesInFile: dupInFile, skipped: skipped.slice(0, 50), skippedCount: skipped.length };
}


// ═══════════════════════════════════════════════════════════════════════════════════════════════
//  TON KHO — TRU TON TU DONG THEO DON (nam trong file 24_TonKho). MAC DINH TAT. Nguon: sheet Pos "dữ liệu đơn" cot I (San pham) / J (Ma san pham) / K (So luong)
//  — doc qua readDonChiTiet_ (sanPham / maSanPham ';' / soLuong ','), cung cach tach voi buildDonProducts_.
//  Quy tac (Duyen chot 2026-10-12):
//   • Moi MA san pham tru tu kho dang CHUA ma do (chi co 2 kho chinh: Kho san xuat, Quay). Ma o >1 kho thi dung thu tu uu tien (KhoCauHinh.priority); chua dat -> GIU don o 'cho_duyet'.
//   • COMBO (sheet KhoCombo, admin khai bao thanh phan): tru theo thanh phan x so luong. Combo (ma CBxx / ten co "COMBO") chua khai bao -> GIU ca don 'cho_duyet', khong tru, bao de duyet; khai bao xong lan chay sau tu tru.
//   • Ma khong thuoc kho nao va khong giong combo (dich vu, qua, nguyen vat lieu...) -> bo qua, KHONG chan don.
//   • Don Huy/Hoan (_donHasExcludedStatus_: Hủy đơn/Hoàn đơn/Đã hoàn/Đang hoàn) -> KHONG tru; neu da tru roi thi CONG TRA dung so da tru ('hoan_don'); don huy roi co lai thi tru lai.
//  An toan: (1) chi xet don co ngay >= khoDeductStart (admin PHAI dat — khong bao gio tru lich su 11k dong); (2) so dong/ma-SL lech hoac SL <=0 hoac > TKD_MAX_QTY_ (vd "2001") -> GIU, khong tru;
//  (3) So tru khong de ton am: tru toi da bang ton hien co, phan thieu ghi 'shortage' + bao cao de kho kiem lai; (4) so cai: sheet TonKhoTruDon, khoa don = ngay|SDT|ma|SL|gia tri|ghi chu
//  => moi don tru DUNG 1 LAN; chay lai khong tru them. Don sua (khoa doi) / mat khoi sheet -> bao 'mo coi', admin tu hoan (tonKhoTruDonHoanTay), he thong KHONG tu hoan.
//  Che do (KhoCauHinh.mode): off (mac dinh) | dry (chi xem truoc) | on (tonKhoTruDonChay + trigger 10 phut tonKhoTruDonTick_). Xem truoc (tonKhoTruDonXemTruoc) luon chay duoc, KHONG ghi gi.
//  Cau hinh nam sheet rieng KhoCauHinh (KHONG dung setSetting chung vi action setSetting cho phep client ghi key bat ky).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
var SH_KHOCOMBO = 'KhoCombo';
var KHOCOMBO_HEADERS = ['comboCode','name','components','active'];
var SH_KHOCFG = 'KhoCauHinh';
var KHOCFG_HEADERS = ['key','value'];
var SH_TKD = 'TonKhoTruDon';
var TKD_HEADERS = ['key','ngay','sdt','trangThai','status','applied','shortage','problems','updatedAt','note'];
var TKD_MAX_QTY_ = 500;
var TKD_BATCH_ = 300;      // so don xu ly toi da moi lan chay (con lai tiep lan sau)
var TKD_SYSTEM_USER_ = 'he-thong';

function _tkdCfg_() {
  var sh = getSheet_(SH_KHOCFG, KHOCFG_HEADERS), last = sh.getLastRow(), m = {};
  if (last >= 2) sh.getRange(2, 1, last - 1, 2).getValues().forEach(function (r) { if (r[0]) m[String(r[0])] = String(r[1] == null ? '' : r[1]); });
  return { mode: (m.mode === 'dry' || m.mode === 'on') ? m.mode : 'off', start: m.start || '', priority: _khoJsonArr_(m.priority).map(String) };
}
function _tkdCfgSet_(key, value) {
  var sh = getSheet_(SH_KHOCFG, KHOCFG_HEADERS), last = sh.getLastRow();
  if (last >= 2) {
    var vals = sh.getRange(2, 1, last - 1, 2).getValues();
    for (var i = 0; i < vals.length; i++) if (String(vals[i][0]) === key) { sh.getRange(i + 2, 1, 1, 2).setValues([[key, value]]); return; }
  }
  sh.getRange(last + 1, 1, 1, 2).setValues([[key, value]]);
}
function readKhoCombo_() {
  var sh = getSheet_(SH_KHOCOMBO, KHOCOMBO_HEADERS), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, KHOCOMBO_HEADERS.length).getValues().filter(function (r) { return r[0]; }).map(function (r) {
    var comps = []; try { comps = JSON.parse(r[2] || '[]'); } catch (e) { comps = []; }
    comps = (Array.isArray(comps) ? comps : []).map(function (c) { return { code: _tonkhoCode_(c && c.code), qty: _khoNum_(c && c.qty) }; }).filter(function (c) { return c.code && c.qty > 0; });
    return { code: _tonkhoCode_(r[0]), name: String(r[1] || ''), components: comps, active: !(r[3] === false || String(r[3]).toLowerCase() === 'false' || r[3] === 0) };
  });
}
function khoComboSave_(data) {
  var a = _khoAuth_(data); if (a.err) return a.err;
  if (a.user.role !== 'admin') return jsonOut_({ error: 'Chi admin moi duoc khai bao combo.', code: 'FORBIDDEN' });
  var c = data.combo || {}, code = _tonkhoCode_(c.code);
  if (!code) return jsonOut_({ error: 'Thieu ma combo.' });
  var comps = [];
  for (var i = 0; i < (c.components || []).length; i++) {
    var cc = c.components[i], cd = _tonkhoCode_(cc && cc.code), q = _khoNum_(cc && cc.qty);
    if (!cd || isNaN(q) || q <= 0) return jsonOut_({ error: 'Thanh phan ' + (i + 1) + ' khong hop le (can ma va so luong > 0).' });
    if (cd.toUpperCase() === code.toUpperCase()) return jsonOut_({ error: 'Combo khong the chua chinh no.' });
    comps.push({ code: cd, qty: q });
  }
  var active = c.active === false ? false : true;
  if (active && !comps.length) return jsonOut_({ error: 'Combo can it nhat 1 thanh phan (hoac tat hoat dong).' });
  return _khoWithLock_(function () {
    var sh = getSheet_(SH_KHOCOMBO, KHOCOMBO_HEADERS), last = sh.getLastRow(), row = 0;
    if (last >= 2) {
      var vals = sh.getRange(2, 1, last - 1, 1).getValues();
      for (var j = 0; j < vals.length; j++) if (_tonkhoCode_(vals[j][0]).toUpperCase() === code.toUpperCase()) { row = j + 2; break; }
    }
    var rec = [code, String(c.name || '').trim(), JSON.stringify(comps), active];
    if (row) sh.getRange(row, 1, 1, KHOCOMBO_HEADERS.length).setValues([rec]); else sh.getRange(last + 1, 1, 1, KHOCOMBO_HEADERS.length).setValues([rec]);
    return jsonOut_({ ok: true, combo: { code: code, name: rec[1], components: comps, active: active }, created: !row });
  });
}

// ── logic thuan ──
function _tkdOrderKey_(r) {
  var who = normPhone_(String(r.soDienThoai || '')) || String(r.khachHang || '').trim().toLowerCase();
  return [String(r.ngayTaoDon || '').trim(), who, String(r.maSanPham || '').trim(), String(r.soLuong || '').trim(), String(r.giaTriSauGiam == null ? '' : r.giaTriSauGiam), String(r.ghiChu || '').trim()].join('|');
}
function _tkdLooksCombo_(code, name) { return /^CB[-_ ]?/i.test(code) || /combo/i.test(name || ''); }
// Tach 1 dong don thanh cac dong hang: { lines:[{code, qty, from}], combos:[chua khai bao], problems:[text] }. combosMap: codeUpper -> combo active.
function _tkdExpandLines_(r, combosMap, knownCodes) {
  var codes = splitMulti_(r.maSanPham, ';'), names = splitMulti_(r.sanPham, ','), qtys = splitMulti_(r.soLuong, ',');
  var out = { lines: [], undefinedCombos: [], problems: [] };
  if (!codes.length) return out;
  if (qtys.length !== codes.length) { out.problems.push('Lech so ma / so luong (' + codes.length + ' ma, ' + qtys.length + ' SL)'); return out; }
  var aligned = names.length === codes.length;
  for (var k = 0; k < codes.length; k++) {
    var code = _tonkhoCode_(codes[k]), q = _khoNum_(qtys[k]);
    if (!code) continue;
    if (isNaN(q) || q <= 0) { out.problems.push('SL khong hop le cho ma ' + code + ': "' + qtys[k] + '"'); continue; }
    if (q > TKD_MAX_QTY_) { out.problems.push('SL bat thuong cho ma ' + code + ': ' + q); continue; }
    var cb = combosMap[code.toUpperCase()];
    if (cb) { cb.components.forEach(function (c) { out.lines.push({ code: c.code, qty: Math.round(c.qty * q * 1000) / 1000, from: code }); }); continue; }
    if (_tkdLooksCombo_(code, aligned ? names[k] : '') && !knownCodes[code.toUpperCase()]) { out.undefinedCombos.push(code); continue; }
    out.lines.push({ code: code, qty: q, from: '' });
  }
  return out;
}
// Chon kho cho 1 ma: { khoId } | { none:true } | { multi:[khoId] } (da ap dung uu tien neu co).
function _tkdPickKho_(codeUpper, byCode, priority) {
  var ids = byCode[codeUpper] || [];
  if (!ids.length) return { none: true };
  if (ids.length === 1) return { khoId: ids[0] };
  for (var i = 0; i < priority.length; i++) if (ids.indexOf(priority[i]) !== -1) return { khoId: priority[i] };
  return { multi: ids.slice() };
}

function _tkdLedger_() {
  var sh = getSheet_(SH_TKD, TKD_HEADERS), last = sh.getLastRow(), map = {};
  if (last >= 2) {
    var vals = sh.getRange(2, 1, last - 1, TKD_HEADERS.length).getValues();
    for (var i = 0; i < vals.length; i++) {
      if (!vals[i][0]) continue;
      var ap = []; try { ap = JSON.parse(vals[i][5] || '[]'); } catch (e) { ap = []; }
      map[String(vals[i][0])] = { row: i + 2, key: String(vals[i][0]), ngay: String(vals[i][1] || ''), sdt: String(vals[i][2] || ''), trangThai: String(vals[i][3] || ''), status: String(vals[i][4] || ''), applied: ap,
        shortage: String(vals[i][6] || ''), problems: String(vals[i][7] || ''), note: String(vals[i][9] || '') };
    }
  }
  return { sh: sh, map: map };
}
function _tkdLedgerRow_(e) { return [e.key, e.ngay, e.sdt, e.trangThai, e.status, JSON.stringify(e.applied || []), e.shortage || '', e.problems || '', _khoNowIso_(), e.note || '']; }

// Chay: opts.apply (ghi that) | opts.rows (tiem du lieu de test). Tra bao cao. Chua kiem quyen/che do — nguoi goi lo.
function _tkdRun_(opts) {
  opts = opts || {};
  var cfg = _tkdCfg_();
  if (!cfg.start) return { error: 'Chua dat ngay bat dau (khoDeductStart). Khong the tinh don nao.' };
  var startD = parseVNDate_(cfg.start);
  if (!startD) return { error: 'Ngay bat dau khong hop le: "' + cfg.start + '" (dung dd/MM/yyyy).' };
  var rows = opts.rows || readDonChiTiet_();
  var kho = readKho_().filter(function (k) { return k.active; }), khoName = {}, activeId = {};
  kho.forEach(function (k) { khoName[k.id] = k.name; activeId[k.id] = true; });
  var combosMap = {}; readKhoCombo_().forEach(function (c) { if (c.active) combosMap[c.code.toUpperCase()] = c; });
  var L = _tonkhoLoad_(), byCode = {}, known = {};
  L.items.forEach(function (it, i) { if (!activeId[it.khoId]) return; var cu = _tonkhoCode_(it.maHang).toUpperCase(); known[cu] = true; (byCode[cu] = byCode[cu] || []).push(it.khoId); });
  var led = _tkdLedger_(), seenKeys = {}, now = _khoNowIso_();
  var rep = { ok: true, apply: !!opts.apply, considered: 0, duplicateRows: 0, deducted: 0, reversed: 0, held: 0, ignoredNoStock: 0, alreadyDone: 0, limitReached: false, perKho: {}, shortages: [], heldOrders: [], orphans: [], unknownCodes: {} };
  var logs = [], ledNew = [], ledUpd = [], dirty = {}, processed = 0;
  function addPerKho(khoId, q) { var n = khoName[khoId] || khoId; rep.perKho[n] = rep.perKho[n] || { lines: 0, qty: 0 }; rep.perKho[n].lines++; rep.perKho[n].qty = Math.round((rep.perKho[n].qty + q) * 1000) / 1000; }
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i], d = parseVNDate_(r.ngayTaoDon);
    if (!d || d.getTime() < startD.getTime()) continue;
    if (!String(r.maSanPham || '').trim()) continue;
    var key = _tkdOrderKey_(r);
    if (seenKeys[key]) { rep.duplicateRows++; continue; }   // cung 1 don xuat hien 2 dong (import lap) -> chi xet 1 lan
    seenKeys[key] = true;
    rep.considered++;
    var ex = _donHasExcludedStatus_(r.trangThai), e = led.map[key];
    if (e && e.status === 'da_tru' && !ex) { rep.alreadyDone++; continue; }
    if (e && e.status === 'da_hoan' && ex) { rep.alreadyDone++; continue; }
    if (processed >= TKD_BATCH_) { rep.limitReached = true; continue; }
    // --- don Huy/Hoan: cong tra neu da tru ---
    if (ex) {
      if (e && e.status === 'da_tru') {
        processed++; rep.reversed++;
        e.applied.forEach(function (a) {
          var pos = L.idx[_tonkhoKey_(a.khoId, a.maHang)]; if (pos === undefined) return;
          var it = L.items[pos], before = it.ton; it.ton = Math.round((it.ton + a.qty) * 1000) / 1000; it.ver += 1; it.updatedAt = now; it.updatedBy = TKD_SYSTEM_USER_; dirty[it.row] = it;
          logs.push({ khoId: it.khoId, maHang: it.maHang, tenHang: it.tenHang, user: TKD_SYSTEM_USER_, loai: 'hoan_don', before: before, after: it.ton, delta: a.qty, lyDo: 'Don ' + (r.trangThai || 'huy/hoan') + ' ' + e.ngay + ' ' + e.sdt, ref: key });
        });
        e.status = 'da_hoan'; e.trangThai = String(r.trangThai || ''); e.note = 'Hoan do trang thai ' + e.trangThai; ledUpd.push(e);
      }
      continue;
    }
    // --- don hop le: tinh ke hoach ---
    var ex2 = _tkdExpandLines_(r, combosMap, known), holdWhy = [], plan = [], unknown = [];
    ex2.problems.forEach(function (p) { holdWhy.push(p); });
    ex2.undefinedCombos.forEach(function (c) { holdWhy.push('Combo chua khai bao: ' + c); });
    ex2.lines.forEach(function (ln) {
      var pick = _tkdPickKho_(ln.code.toUpperCase(), byCode, cfg.priority);
      if (pick.none) { unknown.push(ln.code); rep.unknownCodes[ln.code] = (rep.unknownCodes[ln.code] || 0) + 1; }
      else if (pick.multi) holdWhy.push('Ma ' + ln.code + ' co o nhieu kho (' + pick.multi.map(function (id) { return khoName[id] || id; }).join(', ') + ') — dat thu tu uu tien');
      else plan.push({ khoId: pick.khoId, code: ln.code, qty: ln.qty });
    });
    if (holdWhy.length) {
      rep.held++;
      if (rep.heldOrders.length < 100) rep.heldOrders.push({ ngay: String(r.ngayTaoDon), sdt: String(r.soDienThoai || ''), reasons: holdWhy });
      var ne = { key: key, ngay: String(r.ngayTaoDon), sdt: String(r.soDienThoai || ''), trangThai: String(r.trangThai || ''), status: 'cho_duyet', applied: [], problems: holdWhy.join(' | ') };
      // Don giu KHONG DOI so voi lan truoc thi khong tinh vao han muc (neu khong, vai don loi du lieu keo dai se chan het don hop le phia sau).
      if (e) { if (e.status !== 'cho_duyet' || e.problems !== ne.problems) { processed++; ne.row = e.row; ledUpd.push(ne); } } else { processed++; ledNew.push(ne); }
      continue;
    }
    if (!plan.length) { rep.ignoredNoStock++; continue; }
    processed++; rep.deducted++;
    var applied = [], shortLines = [];
    plan.forEach(function (pl) {
      var pos = L.idx[_tonkhoKey_(pl.khoId, pl.code)], it = L.items[pos], take = Math.min(it.ton, pl.qty), miss = Math.round((pl.qty - take) * 1000) / 1000, before = it.ton;
      it.ton = Math.round((it.ton - take) * 1000) / 1000; it.ver += 1; it.updatedAt = now; it.updatedBy = TKD_SYSTEM_USER_; dirty[it.row] = it;
      applied.push({ khoId: it.khoId, maHang: it.maHang, qty: take }); addPerKho(it.khoId, take);
      if (miss > 0) { shortLines.push(it.maHang + ' thieu ' + miss); if (rep.shortages.length < 100) rep.shortages.push({ kho: khoName[it.khoId] || it.khoId, maHang: it.maHang, thieu: miss, ngay: String(r.ngayTaoDon), sdt: String(r.soDienThoai || '') }); }
      if (take > 0) logs.push({ khoId: it.khoId, maHang: it.maHang, tenHang: it.tenHang, user: TKD_SYSTEM_USER_, loai: 'tru_don', before: before, after: it.ton, delta: -take, lyDo: 'Don ' + r.ngayTaoDon + ' ' + (r.soDienThoai || r.khachHang || '') + (miss > 0 ? ' (thieu ' + miss + ')' : ''), ref: key });
    });
    var le = { key: key, ngay: String(r.ngayTaoDon), sdt: String(r.soDienThoai || ''), trangThai: String(r.trangThai || ''), status: 'da_tru', applied: applied, shortage: shortLines.join('; '), problems: '' };
    if (e) { le.row = e.row; ledUpd.push(le); } else ledNew.push(le);
  }
  // don mo coi: da tru nhung khoa khong con trong sheet (don bi sua / xoa khoi Pos)
  Object.keys(led.map).forEach(function (k) { var x = led.map[k]; if (x.status === 'da_tru' && !seenKeys[k] && k.indexOf('CRM|') !== 0 && rep.orphans   /* khoa don CRM (4c) khong phai don POS mat khoi sheet */.length < 100) rep.orphans.push({ key: k, ngay: x.ngay, sdt: x.sdt }); });
  if (opts.apply) {
    Object.keys(dirty).forEach(function (rw) { L.sh.getRange(Number(rw), 1, 1, TONKHO_HEADERS.length).setValues([_tonkhoItemToRow_(dirty[rw])]); });
    ledUpd.forEach(function (x) { led.sh.getRange(x.row, 1, 1, TKD_HEADERS.length).setValues([_tkdLedgerRow_(x)]); });
    if (ledNew.length) led.sh.getRange(led.sh.getLastRow() + 1, 1, ledNew.length, TKD_HEADERS.length).setValues(ledNew.map(_tkdLedgerRow_));
    _tonkhoLog_(logs);
  }
  rep.unknownCodes = Object.keys(rep.unknownCodes).slice(0, 50).reduce(function (o, k) { o[k] = rep.unknownCodes[k]; return o; }, {});
  return rep;
}

function tonKhoTruDonStatus_() {
  var cfg = _tkdCfg_(), led = _tkdLedger_(), c = { da_tru: 0, da_hoan: 0, cho_duyet: 0 };
  Object.keys(led.map).forEach(function (k) { var s = led.map[k].status; if (c[s] !== undefined) c[s]++; });
  return { mode: cfg.mode, start: cfg.start, priority: cfg.priority, ledger: c, combos: readKhoCombo_().filter(function (x) { return x.active; }).length };
}
function tonKhoTruDonCauHinh_(data) {
  var a = _khoAuth_(data); if (a.err) return a.err;
  if (a.user.role !== 'admin') return jsonOut_({ error: 'Chi admin moi duoc doi cau hinh tru ton.', code: 'FORBIDDEN' });
  return _khoWithLock_(function () {
    if (data.mode !== undefined) {
      var m = String(data.mode);
      if (m !== 'off' && m !== 'dry' && m !== 'on') return jsonOut_({ error: 'Che do khong hop le (off / dry / on).' });
      if (m === 'on' && !(data.start !== undefined ? String(data.start).trim() : _tkdCfg_().start)) return jsonOut_({ error: 'Phai dat ngay bat dau truoc khi bat che do on.' });
      _tkdCfgSet_('mode', m);
    }
    if (data.start !== undefined) {
      var st = String(data.start).trim();
      if (st && !parseVNDate_(st)) return jsonOut_({ error: 'Ngay bat dau khong hop le (dung dd/MM/yyyy).' });
      _tkdCfgSet_('start', st);
    }
    if (data.priority !== undefined) {
      var ids = Array.isArray(data.priority) ? data.priority.map(String) : [], all = readKho_().map(function (k) { return k.id; });
      for (var i = 0; i < ids.length; i++) if (all.indexOf(ids[i]) === -1) return jsonOut_({ error: 'Kho uu tien khong ton tai: ' + ids[i] });
      _tkdCfgSet_('priority', JSON.stringify(ids));
    }
    return jsonOut_({ ok: true, config: tonKhoTruDonStatus_() });
  });
}
function tonKhoTruDonXemTruoc_(data) {
  var a = _khoAuth_(data); if (a.err) return a.err;
  if (a.user.role !== 'admin') return jsonOut_({ error: 'Chi admin moi xem truoc duoc.', code: 'FORBIDDEN' });
  return jsonOut_(_tkdRun_({ apply: false }));
}
function tonKhoTruDonChay_(data) {
  var a = _khoAuth_(data); if (a.err) return a.err;
  if (a.user.role !== 'admin') return jsonOut_({ error: 'Chi admin moi chay duoc.', code: 'FORBIDDEN' });
  if (_tkdCfg_().mode !== 'on') return jsonOut_({ error: "Che do dang '" + _tkdCfg_().mode + "'. Bat che do 'on' truoc khi chay that." });
  return _khoWithLock_(function () { return jsonOut_(_tkdRun_({ apply: true })); });
}
// Hoan tay 1 don mo coi (da tru nhung khoa khong con trong sheet): cong tra dung so da tru, danh dau da_hoan.
function tonKhoTruDonHoanTay_(data) {
  var a = _khoAuth_(data); if (a.err) return a.err;
  if (a.user.role !== 'admin') return jsonOut_({ error: 'Chi admin moi hoan duoc.', code: 'FORBIDDEN' });
  var key = String(data.key || '');
  return _khoWithLock_(function () {
    var led = _tkdLedger_(), e = led.map[key];
    if (!e) return jsonOut_({ error: 'Khong tim thay don trong so cai.' });
    if (e.status !== 'da_tru') return jsonOut_({ error: "Don dang o trang thai '" + e.status + "', khong co gi de hoan." });
    var L = _tonkhoLoad_(), now = _khoNowIso_(), logs = [], dirty = {};
    e.applied.forEach(function (ap) {
      var pos = L.idx[_tonkhoKey_(ap.khoId, ap.maHang)]; if (pos === undefined) return;
      var it = L.items[pos], before = it.ton; it.ton = Math.round((it.ton + ap.qty) * 1000) / 1000; it.ver += 1; it.updatedAt = now; it.updatedBy = a.user.username; dirty[it.row] = it;
      logs.push({ khoId: it.khoId, maHang: it.maHang, tenHang: it.tenHang, user: a.user.username, loai: 'hoan_don', before: before, after: it.ton, delta: ap.qty, lyDo: String(data.lyDo || 'Hoan tay don mo coi ' + e.ngay + ' ' + e.sdt), ref: key });
    });
    Object.keys(dirty).forEach(function (rw) { L.sh.getRange(Number(rw), 1, 1, TONKHO_HEADERS.length).setValues([_tonkhoItemToRow_(dirty[rw])]); });
    e.status = 'da_hoan'; e.note = 'Hoan tay boi ' + a.user.username; led.sh.getRange(e.row, 1, 1, TKD_HEADERS.length).setValues([_tkdLedgerRow_(e)]);
    _tonkhoLog_(logs);
    return jsonOut_({ ok: true, restored: e.applied.length });
  });
}

// ── Tu dong (trigger) + chay tay tu Apps Script Editor ──
function tonKhoTruDonTick_() {
  if (_tkdCfg_().mode !== 'on') return;
  var lock = LockService.getScriptLock();
  try { lock.waitLock(10000); } catch (e) { return; }
  try { var r = _tkdRun_({ apply: true }); Logger.log('tonKhoTruDonTick_: ' + JSON.stringify({ deducted: r.deducted, reversed: r.reversed, held: r.held, error: r.error })); }
  catch (e2) { Logger.log('tonKhoTruDonTick_ loi: ' + String(e2 && e2.message || e2)); }
  finally { try { lock.releaseLock(); } catch (e3) {} }
}
function tonKhoTruDonCaiTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'tonKhoTruDonTick_') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('tonKhoTruDonTick_').timeBased().everyMinutes(10).create();
  Logger.log('Da cai trigger tru ton moi 10 phut (chi chay that khi KhoCauHinh.mode = on).');
}
function tonKhoTruDonGoTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'tonKhoTruDonTick_') ScriptApp.deleteTrigger(t); });
  Logger.log('Da go trigger tru ton.');
}
function tonKhoTruDonXemTruocTay() { Logger.log(JSON.stringify(_tkdRun_({ apply: false }), null, 2)); }

// ── TON KHO: LAY SO TON TU LINK DRIVE (Duyen 29/11/2026: "kho san xuat lay truc tiep tu link"; o "Cuoi ky" TRONG = 0) ──
// File .xlsx Pos "Tong hop ton kho" (hoac Google Sheet) tren Drive. Link luu o KhoCauHinh khoa 'link:<khoId>' — KHONG ghi link vao code (repo cong khai).
// Dong bo = dat ton DUNG theo file. Tu cap nhat (trigger moi gio) CHI ghi khi du lieu file DOI (so dau van tay) => giua 2 lan sua file, so CRM da tru / sua tay giu nguyen.
// Chot an toan (_tkLinkGuard_): khong co dong, qua nua o trong, ten kho trong file khac kho, file thieu qua nua mat hang dang co => KHONG ghi gi.
// POST tonKhoLink {khoId, op: info|preview|sync|off, link, auto}: doi link / bat-tat tu cap nhat = admin; xem + lay theo link da luu = leader kho.
var TKLINK_TICK_FN_ = 'tonKhoLinkTick';
var TKLINK_MAX_BLANK_ = 0.5;
var TKLINK_MAX_BYTES_ = 10 * 1024 * 1024;

function _tkLinkId_(s) {
  var t = String(s == null ? '' : s).trim(), m;
  if (/^[A-Za-z0-9_-]{25,}$/.test(t)) return t;
  if (!/^https:\/\/(docs|drive)\.google\.com\//i.test(t)) return '';
  m = t.match(/\/d\/([A-Za-z0-9_-]{20,})/) || t.match(/[?&]id=([A-Za-z0-9_-]{20,})/);
  return m ? m[1] : '';
}
function _tkLinkNorm_(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim(); }
function _tkXmlText_(s) {
  return String(s || '').replace(/&#x([0-9a-fA-F]+);/g, function (_, h) { return String.fromCodePoint(parseInt(h, 16)); }).replace(/&#(\d+);/g, function (_, d) { return String.fromCodePoint(Number(d)); })
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}
function _tkXmlRuns_(xml) {   // ghep chu cua moi <t> (bo phien am <rPh>)
  var x = String(xml || '').replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), re = /<(?:\w+:)?t(?:\s[^>]*?)?(?<!\/)>([\s\S]*?)<\/(?:\w+:)?t>/g, m, out = '';
  while ((m = re.exec(x))) out += m[1];
  return _tkXmlText_(out);
}
function _tkXmlAttr_(attrs, name) { var m = String(attrs || '').match(new RegExp('(?:^|\\s)' + name + '="([^"]*)"')); return m ? m[1] : ''; }
// files = { 'xl/...xml': noi dung } cua 1 file .xlsx -> mang dong (nhu sheet_to_json header:1) cua sheet DAU TIEN theo thu tu trong workbook.
function _tkXlsxRows_(files) {
  var path = 'xl/worksheets/sheet1.xml', first = String(files['xl/workbook.xml'] || '').match(/<(?:\w+:)?sheet\b([^>]*?)\/?>/);
  var rid = first ? _tkXmlAttr_(first[1], 'r:id') : '', re = /<Relationship\b([^>]*?)\/?>/g, m;
  while (rid && (m = re.exec(String(files['xl/_rels/workbook.xml.rels'] || '')))) {
    if (_tkXmlAttr_(m[1], 'Id') !== rid) continue;
    var t = _tkXmlAttr_(m[1], 'Target').replace(/^\//, ''); path = t.indexOf('xl/') === 0 ? t : 'xl/' + t; break;
  }
  var sheet = files[path]; if (!sheet) throw new Error('Không đọc được sheet đầu tiên trong file Excel.');
  var shared = [], reS = /<(?:\w+:)?si\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g;
  while ((m = reS.exec(String(files['xl/sharedStrings.xml'] || '')))) shared.push(_tkXmlRuns_(m[1]));
  var rows = [], reR = /<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g, r;
  while ((r = reR.exec(sheet))) {
    var ri = (parseInt(_tkXmlAttr_(r[1], 'r'), 10) || rows.length + 1) - 1, row = [], reC = /<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g, c, col = 0;
    if (ri > 100000) throw new Error('File Excel quá lớn.');
    while ((c = reC.exec(r[2] || ''))) {
      var ref = _tkXmlAttr_(c[1], 'r').match(/^[A-Z]+/);
      if (ref) { col = 0; for (var k = 0; k < ref[0].length; k++) col = col * 26 + ref[0].charCodeAt(k) - 64; col--; }
      var type = _tkXmlAttr_(c[1], 't'), body = c[2] || '', vm = body.match(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/), v = vm ? _tkXmlText_(vm[1]) : '', val;
      if (type === 'inlineStr') val = _tkXmlRuns_(body);
      else if (!vm) val = /<(?:\w+:)?f\b/.test(body) ? '#CHUA_TINH' : '';   // cong thuc chua co ket qua: KHONG coi la trong (tranh dua ton ve 0)
      else if (type === 's') val = shared[Number(v)] || '';
      else if (type === 'str' || type === 'e' || type === 'b' || type === 'd') val = v;
      else val = v === '' ? '' : Number(v);
      row[col] = val; col++;
    }
    for (var j = 0; j < row.length; j++) if (row[j] === undefined) row[j] = '';
    while (rows.length < ri) rows.push([]);
    rows[ri] = row;
  }
  return rows;
}
// Cung quy tac voi _tkParseSheet cua web (js/46): tim dong tieu de "Ma hang" + "Cuoi ky"; o ton TRONG = 0.
function _tkLinkParse_(rows) {
  var h = -1, cMa = -1, cTen = -1, cTon = -1, cKho = -1;
  for (var i = 0; i < Math.min(rows.length, 30) && h < 0; i++) {
    var r = rows[i] || [], ma = -1, ton = -1, ten = -1, kho = -1;
    for (var c = 0; c < r.length; c++) {
      var t = _tkLinkNorm_(r[c]);
      if (/^ma (hang|sp|san pham|hang hoa)$|^ma$/.test(t)) ma = c;
      else if (/^ten (hang|san pham|hang hoa)$/.test(t)) ten = c;
      else if (/cuoi ky|^ton cuoi|^ton kho$|^ton$|^so luong$/.test(t)) ton = ton < 0 ? c : ton;
      else if (/^ten kho$|^kho$/.test(t)) kho = c;
    }
    if (ma >= 0 && ton >= 0) { h = i; cMa = ma; cTen = ten; cTon = ton; cKho = kho; }
  }
  if (h < 0) return { error: 'Không thấy dòng tiêu đề có "Mã hàng" và "Cuối kỳ" ở sheet đầu tiên.' };
  var items = [], khos = {}, blank = 0;
  for (var j = h + 1; j < rows.length; j++) {
    var row = rows[j] || [], code = String(row[cMa] == null ? '' : row[cMa]).trim();
    if (!code || /^(tong|cong|total)\b/i.test(_tkLinkNorm_(code))) continue;
    if (cKho >= 0 && row[cKho]) khos[String(row[cKho]).trim()] = true;
    var q = row[cTon];
    if (q == null || String(q).trim() === '') { q = 0; blank++; }
    items.push({ maHang: code, tenHang: cTen >= 0 ? String(row[cTen] == null ? '' : row[cTen]).trim() : '', ton: q });
  }
  return { items: items, khos: Object.keys(khos), blank: blank };
}
function _tkLinkGuard_(p, kho, existing) {
  if (p.error) return p.error;
  if (!p.items.length) return 'File không có dòng hàng nào — không cập nhật.';
  if (p.blank / p.items.length > TKLINK_MAX_BLANK_) return 'File có ' + p.blank + '/' + p.items.length + ' dòng trống số tồn (quá nửa) — có thể chưa điền xong nên không cập nhật.';
  var other = p.khos.filter(function (n) { return _tkLinkNorm_(n) !== _tkLinkNorm_(kho.name); });
  if (other.length) return 'File ghi kho "' + other.slice(0, 3).join(', ') + '" khác kho "' + kho.name + '" — không cập nhật.';
  if (existing.length >= 20) {
    var inFile = {}; p.items.forEach(function (x) { inFile[_tonkhoCode_(x.maHang).toUpperCase()] = 1; });
    var hit = existing.filter(function (x) { return inFile[_tonkhoCode_(x.maHang).toUpperCase()]; }).length;
    if (hit < existing.length * 0.5) return 'File chỉ có ' + hit + '/' + existing.length + ' mặt hàng đang có trong kho — kiểm tra lại link, không cập nhật.';
  }
  return '';
}
function _tkLinkPlan_(p, existing) {
  var by = {}, seen = {}, o = { total: p.items.length, blank: p.blank, created: 0, changed: 0, unchanged: 0, invalid: 0, toZero: 0, notInFile: 0, samples: [] };
  existing.forEach(function (x) { by[_tonkhoCode_(x.maHang).toUpperCase()] = x; });
  p.items.forEach(function (x) {
    var key = _tonkhoCode_(x.maHang).toUpperCase(), q = _khoNum_(x.ton), it = by[key];
    if (seen[key]) { o.invalid++; return; }
    seen[key] = 1;
    if (isNaN(q) || q < 0) { o.invalid++; return; }
    if (!it) { o.created++; return; }
    if (it.ton === q) { o.unchanged++; return; }
    o.changed++; if (q === 0) o.toZero++;
    if (o.samples.length < 10) o.samples.push({ maHang: it.maHang, before: it.ton, after: q });
  });
  o.notInFile = Object.keys(by).filter(function (k) { return !seen[k]; }).length;
  return o;
}
function _tkLinkHash_(items) {   // dau van tay du lieu file (khong phu thuoc thu tu dong / dinh dang)
  var s = items.map(function (x) { return _tonkhoCode_(x.maHang).toUpperCase() + '\u0001' + String(x.ton) + '\u0001' + x.tenHang; }).sort().join('\u0002'), h = 2166136261;
  for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return items.length + '-' + h.toString(16);
}
// Google Sheet nhieu tab: neu cac tab dat ten NGAY ("1.12", "2.12", "3.12" - bang ton kho Quay) thi lay tab NGAY MOI NHAT (so "Cuoi ky" cua ngay do = ton hien tai).
// Khong co tab nao ten ngay -> tab dau tien nhu cu. Qua nam (12 -> 1): thang 1-2 tinh la sau thang 11-12.
function _tkPickTab_(sheets) {
  var days = [], hasLate = false;
  sheets.forEach(function (sh) {
    var m = String(sh.getName() || '').trim().match(/^(\d{1,2})[.\/-](\d{1,2})(?:[.\/-]\d{2,4})?$/);
    if (m && +m[1] >= 1 && +m[1] <= 31 && +m[2] >= 1 && +m[2] <= 12) { days.push({ sh: sh, d: +m[1], mo: +m[2] }); if (+m[2] >= 11) hasLate = true; }
  });
  if (!days.length) return sheets[0];
  days.forEach(function (x) { x.k = ((hasLate && x.mo <= 2) ? x.mo + 12 : x.mo) * 100 + x.d; });
  return days.reduce(function (a, b) { return b.k > a.k ? b : a; }).sh;
}
function _tkLinkRead_(fileId) {
  var blob = null;
  try {
    var f = DriveApp.getFileById(fileId);
    if (f.getMimeType() === 'application/vnd.google-apps.spreadsheet') return _tkPickTab_(SpreadsheetApp.openById(fileId).getSheets()).getDataRange().getValues();
    blob = f.getBlob();
  } catch (e) {}
  if (!blob) {   // file chia se "ai co link" nhung tai khoan chay script chua mo bao gio
    var res = UrlFetchApp.fetch('https://drive.google.com/uc?export=download&id=' + encodeURIComponent(fileId), { muteHttpExceptions: true });
    if (res.getResponseCode() === 200) blob = res.getBlob();
  }
  if (!blob) throw new Error('Không mở được file. Chia sẻ file cho tài khoản chạy CRM (hoặc "Ai có đường liên kết đều xem được").');
  var b = blob.getBytes();
  if (b.length > TKLINK_MAX_BYTES_) throw new Error('File quá lớn (trên 10 MB).');
  if (!(b.length > 4 && b[0] === 80 && b[1] === 75)) throw new Error('Link không trả về file Excel (.xlsx) — kiểm tra quyền xem của file.');
  var files = {};
  Utilities.unzip(blob.setContentType('application/zip')).forEach(function (part) {
    var n = part.getName();
    if (/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^\/]+\.xml)$/.test(n)) files[n] = part.getDataAsString('UTF-8');
  });
  return _tkXlsxRows_(files);
}
function _tkLinkCfgAll_() {
  var sh = getSheet_(SH_KHOCFG, KHOCFG_HEADERS), last = sh.getLastRow(), out = {};
  if (last >= 2) sh.getRange(2, 1, last - 1, 2).getValues().forEach(function (r) {
    var k = String(r[0] || ''); if (k.indexOf('link:') !== 0) return;
    try { var v = JSON.parse(r[1] || '{}'); if (v && typeof v === 'object') out[k.slice(5)] = v; } catch (e) {}
  });
  return out;
}
function _tkLinkCfgSet_(khoId, cfg) { _tkdCfgSet_('link:' + khoId, JSON.stringify(cfg)); }
// Doc file (ngoai khoa) roi kiem tra + ghi so ton + ghi cau hinh trong CUNG 1 khoa. tick = chay tu cap nhat; setup(cfg) = chinh cau hinh khi lay tay.
// Tra { ok, result, cfg } | { ok, same } | { error } | { busy: response }.
function _tkLinkRun_(kho, fileId, user, tick, setup) {
  var p;
  try { p = _tkLinkParse_(_tkLinkRead_(fileId)); } catch (e) { p = { error: String(e && e.message || e) }; }
  var hash = p.error ? '' : _tkLinkHash_(p.items), out = null;
  var busy = _khoWithLock_(function () {
    var cfg = _tkLinkCfgAll_()[kho.id] || {}, now = _khoNowIso_();
    if (tick && (!cfg.auto || cfg.fileId !== fileId)) { out = { ok: true, same: true }; return null; }   // vua bi tat / doi link
    if (tick && hash && cfg.hash === hash) { cfg.checkedAt = now; cfg.error = ''; _tkLinkCfgSet_(kho.id, cfg); out = { ok: true, same: true }; return null; }
    var existing = readTonKho_(kho.id), why = _tkLinkGuard_(p, kho, existing);
    if (why) { if (tick) { cfg.checkedAt = now; cfg.error = why; _tkLinkCfgSet_(kho.id, cfg); } out = { error: why }; return null; }
    var plan = _tkLinkPlan_(p, existing), r = _tonkhoImportApply_(kho.id, p.items, 'set', user, 'Lấy từ link Drive');
    if (setup) setup(cfg);
    cfg.fileId = fileId; cfg.hash = hash; cfg.at = cfg.checkedAt = now; cfg.by = user; cfg.error = '';
    cfg.result = { total: r.total, created: r.created, updated: r.updated, unchanged: r.unchanged, blank: p.blank, skipped: r.skippedCount, toZero: plan.toZero, notInFile: plan.notInFile };
    _tkLinkCfgSet_(kho.id, cfg);
    out = { ok: true, result: cfg.result, cfg: cfg };
    return null;
  });
  return out || { busy: busy };
}
function _tkLinkTrigger_() {   // co kho bat tu cap nhat -> dam bao co 1 trigger moi gio; khong con -> go
  var all = _tkLinkCfgAll_(), want = Object.keys(all).some(function (k) { return all[k].auto; });
  var have = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === TKLINK_TICK_FN_; });
  if (want && !have.length) ScriptApp.newTrigger(TKLINK_TICK_FN_).timeBased().everyHours(1).create();
  if (!want) have.forEach(function (t) { ScriptApp.deleteTrigger(t); });
}
function tonKhoLinkTick() {
  var all = _tkLinkCfgAll_();
  Object.keys(all).forEach(function (id) {
    var c = all[id], kho = _khoById_(id);
    if (c.auto && c.fileId && kho && kho.active) _tkLinkRun_(kho, c.fileId, TKD_SYSTEM_USER_, true);
  });
}
function _tkLinkInfo_(c) { c = c || {}; return { link: c.link || '', auto: !!c.auto, at: c.at || '', by: c.by || '', checkedAt: c.checkedAt || '', result: c.result || null, error: c.error || '' }; }
function tonKhoLink_(data) {
  var g = _khoGate_(data, 'manage'); if (g.err) return g.err;
  var op = String(data.op || 'info'), admin = g.level === 'admin', id = g.kho.id, cfg = _tkLinkCfgAll_()[id] || {};
  if (op === 'info') return jsonOut_({ ok: true, info: _tkLinkInfo_(cfg) });
  if (op === 'off') {
    if (!admin) return jsonOut_({ error: 'Chỉ admin mới bật/tắt tự cập nhật.', code: 'FORBIDDEN' });
    return _khoWithLock_(function () { var c = _tkLinkCfgAll_()[id] || {}; c.auto = false; _tkLinkCfgSet_(id, c); try { _tkLinkTrigger_(); } catch (e) {} return jsonOut_({ ok: true, info: _tkLinkInfo_(c) }); });
  }
  if (op !== 'preview' && op !== 'sync') return jsonOut_({ error: 'Thao tác không hợp lệ.' });
  var link = String(data.link || '').trim() || cfg.link || '', fileId = _tkLinkId_(link);
  if (!fileId) return jsonOut_({ error: link ? 'Link không đúng. Dán link Google Drive / Google Sheet của file tồn kho.' : 'Kho này chưa có link. Admin dán link rồi bấm xem trước.' });
  if (!admin && fileId !== cfg.fileId) return jsonOut_({ error: 'Chỉ admin mới đổi link.', code: 'FORBIDDEN' });
  if (op === 'preview') {
    var p; try { p = _tkLinkParse_(_tkLinkRead_(fileId)); } catch (e) { return jsonOut_({ error: String(e && e.message || e) }); }
    if (p.error) return jsonOut_({ error: p.error });
    var existing = readTonKho_(id);
    return jsonOut_({ ok: true, preview: _tkLinkPlan_(p, existing), blocked: _tkLinkGuard_(p, g.kho, existing) });
  }
  var run = _tkLinkRun_(g.kho, fileId, g.user.username, false, function (c) {
    if (admin) { c.link = link; if (data.auto !== undefined) c.auto = data.auto === true; }
  });
  if (run.busy) return run.busy;
  if (!run.ok) return jsonOut_({ error: run.error });
  var warning = '';
  try { _tkLinkTrigger_(); } catch (e) {
    warning = 'Đã cập nhật số tồn nhưng chưa bật được tự cập nhật: ' + (e && e.message || e);
    _khoWithLock_(function () { var c = _tkLinkCfgAll_()[id] || {}; c.auto = false; _tkLinkCfgSet_(id, c); run.cfg = c; return null; });
  }
  return jsonOut_({ ok: true, result: run.result, info: _tkLinkInfo_(run.cfg), warning: warning });
}

// ── GAN SAN FILE KHO SAN XUAT (Duyen 29/11: "chi co link nay, lay luon, dung hoi dan link nua") ──
// Repo CONG KHAI nen KHONG ghi link/ID: code chi giu dau van tay SHA-256 cua ID file; script tu tim trong Drive cua tai khoan chay no va chi nhan DUNG file do.
// Chi lam khi kho chua gan link nao (admin da gan / da tat tu cap nhat thi giu nguyen). Moi tai khoan da dang nhap goi duoc: khong nhan tham so nao.
var TKLINK_AUTO_ = { kho: 'KHO SẢN XUẤT', idHash: '465006a38a93657cebe39df11ab49c7a99290e5a5d484a33f816c845a122a13d', titles: ['TỔNG HỢP TỒN KHO'] };
var TKLINK_AUTO_CACHE_ = 'tklink_auto';
TKLINK_AUTO_.group = 'online'; TKLINK_AUTO_.kind = 'sanxuat'; TKLINK_AUTO_.cache = TKLINK_AUTO_CACHE_;
// Kho QUAY (Duyen 5/12: "link bang ton kho cua quay, dua vao bao cao ton kho, hoi AI ra duoc"). Google Sheet nhieu tab ngay; lay tab ngay moi nhat.
var TKLINK_AUTO_QUAY_ = { kho: 'KHO QUẦY', idHash: '17b4edcb7335217be1249db02cbcb0fdcad044d779787ba313eba4a9e949b90b', titles: ['TỒN KHO'], group: 'quay', kind: '', cache: 'tklink_auto_quay' };
function _tkLinkSha_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function _tkLinkFind_(def) {
  def = def || TKLINK_AUTO_;
  var queries = def.titles.map(function (t) { return 'title contains "' + t + '" and trashed = false'; });
  queries.push('mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" and trashed = false', 'mimeType = "application/vnd.google-apps.spreadsheet" and trashed = false');
  for (var i = 0; i < queries.length; i++) {
    var it = DriveApp.searchFiles(queries[i]);
    for (var n = 0; n < 500 && it.hasNext(); n++) { var id = it.next().getId(); if (_tkLinkSha_(id) === def.idHash) return id; }
  }
  return '';
}
function _tkLinkAutoKho_(def) { var want = _tkLinkNorm_((def || TKLINK_AUTO_).kho); return readKho_().filter(function (k) { return _tkLinkNorm_(k.name) === want; })[0] || null; }
function _tkLinkAutoTrigger_(khoId) {   // cai trigger; loi -> danh dau de lan sau thu lai
  var err = '';
  try { _tkLinkTrigger_(); } catch (e) { err = String(e && e.message || e); }
  _khoWithLock_(function () { var c = _tkLinkCfgAll_()[khoId]; if (c) { c.needTrigger = !!err; _tkLinkCfgSet_(khoId, c); } return null; });
  return err;
}
// Kho sản xuất chưa có nhóm → đặt 'Kho Online / Kho Sản xuất' (để điều phối đơn Online lấy được hàng ở đây). Đã có nhóm (admin tự chọn) thì KHÔNG đụng.
function _tkLinkAutoGroup_(kho, def) {
  def = def || TKLINK_AUTO_;
  if (!kho || kho.group) return;
  try { _khoWithLock_(function () {
    var sh = getSheet_(SH_KHO, KHO_HEADERS), last = sh.getLastRow(); if (last < 2) return null;
    var ids = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === kho.id) { var rg = sh.getRange(i + 2, 9, 1, 2), cur = rg.getValues()[0]; if (!cur[0]) rg.setValues([[def.group, cur[1] || def.kind]]); break; }
    return null;
  }); } catch (e) {}
}
function _tkLinkAuto_(def) {
  def = def || TKLINK_AUTO_;
  var kho = _tkLinkAutoKho_(def), cfg = kho ? _tkLinkCfgAll_()[kho.id] : null;
  _tkLinkAutoGroup_(kho, def);
  if (kho && !kho.active) return { ok: true, changed: false };
  if (cfg && cfg.fileId) { if (cfg.auto && cfg.needTrigger) _tkLinkAutoTrigger_(kho.id); return { ok: true, changed: false }; }
  var cache = null; try { cache = CacheService.getScriptCache(); var wait = cache.get(def.cache); if (wait) return { ok: true, changed: false, error: wait === '1' ? '' : wait }; cache.put(def.cache, '1', 120); } catch (e0) {}
  var fail = function (msg) { try { cache.put(def.cache, msg, 600); } catch (e) {} return { ok: true, changed: false, error: msg }; };
  var fileId = '';
  try { fileId = _tkLinkFind_(def); } catch (e1) { return fail('Không tìm được file tồn kho trong Drive: ' + (e1 && e1.message || e1)); }
  if (!fileId) return fail('CRM chưa thấy file tồn kho (' + def.kho + ') trong Drive của tài khoản chạy CRM. Mở link file bằng đúng tài khoản đó (hoặc chia sẻ file cho tài khoản đó), đợi 10 phút rồi mở lại Tồn kho.');
  var made = _khoWithLock_(function () {
    kho = _tkLinkAutoKho_(def); if (kho) return null;
    var sh = getSheet_(SH_KHO, KHO_HEADERS), id = _khoNewId_('K');
    sh.getRange(sh.getLastRow() + 1, 1, 1, KHO_HEADERS.length).setValues([[id, def.kho, '[]', '[]', true, 'Tự tạo để lấy tồn từ file Drive', _khoNowIso_(), TKD_SYSTEM_USER_, def.group, def.kind]]);   // đủ KHO_HEADERS.length cột (thiếu cột → setValues lỗi lệch kích thước)
    kho = _tkLinkAutoKho_(def); return null;
  });
  if (made || !kho || !kho.active) return fail('Hệ thống bận, thử lại sau.');
  var link = 'https://drive.google.com/open?id=' + fileId, setup = function (c) { c.link = link; c.auto = true; };
  var run = _tkLinkRun_(kho, fileId, TKD_SYSTEM_USER_, false, setup);
  if (run.busy) return fail('Hệ thống bận, thử lại sau.');
  if (!run.ok) _khoWithLock_(function () { var c = _tkLinkCfgAll_()[kho.id] || {}; setup(c); c.fileId = fileId; c.checkedAt = _khoNowIso_(); c.error = run.error; _tkLinkCfgSet_(kho.id, c); return null; });   // van gan link de trigger thu lai
  var warn = _tkLinkAutoTrigger_(kho.id);
  try { cache.remove(def.cache); } catch (e2) {}
  return { ok: true, changed: true, khoId: kho.id, result: run.result || null, error: run.ok ? '' : run.error, warning: warn };
}
function tonKhoLinkAuto_(data) {
  var a = _khoAuth_(data); if (a.err) return a.err;
  var r1 = _tkLinkAuto_(TKLINK_AUTO_), r2 = _tkLinkAuto_(TKLINK_AUTO_QUAY_);   // 2 file: Kho Sản xuất + Kho Quầy (loi 1 file khong chan file kia)
  var out = { ok: true, changed: !!(r1.changed || r2.changed), error: r1.error || r2.error || '', warning: r1.warning || r2.warning || '' };
  out.khoId = (r2.changed && r2.khoId) || r1.khoId || r2.khoId || '';
  if (r1.result) out.result = r1.result;
  return jsonOut_(out);
}

// ── AI TRA TON KHO (Duyen 29/11: "cho AI check ton kho nua") ──
// Goi y tra loi khach: chi dua CON/HET (khong dua so). Nhan vien (tro ly CRM, "Hoi AI" gia): dua so luong. Chi doc kho khi cau co y hoi ton hoac co ma hang.
var TKAI_MAX_ = 15;
var TKAI_WEAK_ = { charm: 1, hat: 1, vong: 1, tay: 1, co: 1, trang: 1, suc: 1, mat: 1, da: 1, mau: 1, size: 1, so: 1, day: 1, ngoc: 1, la: 1 };
var TKAI_SKIP_ = { con: 1, hang: 1, khong: 1, ko: 1, k: 1, shop: 1, chi: 1, em: 1, anh: 1, a: 1, nhe: 1, vay: 1, oi: 1, cho: 1, minh: 1, hoi: 1, bao: 1, nhieu: 1, san: 1, het: 1, ton: 1, kho: 1, check: 1, kiem: 1, tra: 1, gia: 1 };
var TKAI_KINDS_ = ['vong tay', 'vong co', 'day chuyen', 'mat co', 'charm', 'hat', 'nhan'];
var TKAI_STRONG_ = { ruby: 1, saphia: 1, citrin: 1, opal: 1, moon: 1, aqua: 1, jade: 1, diopside: 1, tour: 1 };
var TKAI_ALIAS_ = { sapphire: 'saphia', sapphia: 'saphia', rubi: 'ruby', citrine: 'citrin' };
function _tkAiWords_(s) {
  var t = String(s || '').normalize('NFC').toLowerCase().replace(/(\d)\s+li(?![a-zà-ỹ])/g, '$1li');
  return (t.match(/[a-z0-9À-ɏḀ-ỿ]+/g) || []).map(function (w) { return TKAI_ALIAS_[w] || w; });
}
function _tkAiIntent_(line) {
  var raw = String(line || '').normalize('NFC').toLowerCase(), t = _tkLinkNorm_(line);
  if (/(^|[^a-z])(con hang|con khong|con ko|het hang|het chua|ton kho|ton bao nhieu|con bao nhieu|con may|co san|san hang|hang san|con san|con size|con mau|con ni|check kho|check ton|kiem kho|kiem tra kho|size nao|mau nao|loai nao|may size|may mau|nhung size|nhung mau|cac size|cac mau|co size|co mau|con nhung|con cac|hien co|con loai|con da)([^a-z]|$)/.test(t)) return true;   // kể cả hỏi tự nhiên: 'nhẫn tỳ hưu thiên lộc còn những size nào'
  return /còn[^.?!\n]{0,60}[\s](không|ko|k|hok|hông|chưa|hả)([^a-zà-ỹ]|$)/.test(raw);
}
// Tach phan "cau hoi" khoi prompt cua web / extension -> { lines (do mat hang), ask (do y hoi ton: bo dong cua CS) }.
function _tkAiSegment_(userMsg) {
  var s = String(userMsg || ''), m, body = '';
  if ((m = s.match(/\[TN khách\]([\s\S]*?)(\n\[Giọng văn\]|$)/))) body = m[1];
  else if ((m = s.match(/\[Yêu cầu\]([^\n]*)/))) body = m[1];
  else if (s.lastIndexOf('CÂU HỎI:') >= 0) body = s.slice(s.lastIndexOf('CÂU HỎI:') + 8);
  else if (s.length <= 600 && !/\[(KH|Giọng văn)\]/.test(s)) body = s;
  var lines = body.split(/\n|---/).map(function (x) { return x.trim(); }).filter(Boolean).slice(-8);
  var ask = lines.filter(function (x) { return !/^CS\s*:/.test(x); }).map(function (x) { return x.replace(/^(Khách|\?)\s*:\s*/, ''); });
  var ctx = s.match(/Ngữ cảnh: ([^|\n]+)/);
  if (ctx && body) lines.push(ctx[1].trim());
  return { lines: lines.map(function (x) { return x.replace(/^(CS|Khách|\?)\s*:\s*/, ''); }), ask: ask };
}
// Cau chi co DUNG 1 loai hang (vd "nhan", "cac loai nhan", "vong tay") → tra ve loai do ('nhan'...), nguoc lai ''. Chi dung khi force (tab Ton kho web CRM). Duyen 12/12/2026: "nhan dung rieng van phai ra tat ca cac loai nhan"
function _tkAiKindOnly_(line) {
  var fill = { cac: 1, loai: 1, tat: 1, ca: 1, nhung: 1, mon: 1, kieu: 1 };
  var ws = _tkAiWords_(line).map(function (w) { return _tkLinkNorm_(w); }).filter(function (w) { return w && !TKAI_SKIP_[w] && !fill[w]; });
  var k = ws.join(' ');
  return TKAI_KINDS_.indexOf(k) >= 0 ? k : '';
}
// items = [{code,name,...}]. Uu tien ma hang; khong co ma -> cham diem tu trong ten (co dau thi phai dung dau).
function _tkAiMatch_(lines, items, force) {   // force (TUY CHON, mac dinh false): tab Ton kho web — cau chi la 1 loai hang ("nhan") thi lay MOI mon cua loai do
  var picked = [], seen = {};
  var add = function (it) { if (!seen[it.code]) { seen[it.code] = 1; picked.push(it); } };
  var up = ' ' + lines.join(' \n ').toUpperCase().replace(/[ \t]+/g, ' ') + ' ';
  items.forEach(function (it) {
    var c = it.code.toUpperCase(); if (c.length < 4 || !/[-0-9]/.test(c)) return;
    for (var i = up.indexOf(c); i >= 0; i = up.indexOf(c, i + 1)) if (!/[A-Z0-9-]/.test(up.charAt(i - 1)) && !/[A-Z0-9-]/.test(up.charAt(i + c.length))) { add(it); return; }
  });
  if (!picked.length) (up.match(/[A-Z0-9]+(-[A-Z0-9]+)+/g) || []).forEach(function (part) {   // go thieu duoi ma (vd CTHTL-TOUR)
    if (part.length >= 5) items.forEach(function (it) { if (it.code.toUpperCase().indexOf(part + '-') === 0) add(it); });
  });
  if (picked.length) return picked;
  var prep = items.map(function (it) {
    var ws = _tkAiWords_(it.name).map(function (w) { return w === 'ng' ? 'ngọc' : w === 'vg' ? 'vàng' : w; }), size = String(it.name).match(/SIZE\s*(\d+)/i);
    return { it: it, name: _tkLinkNorm_(it.name).replace(/[^a-z0-9]+/g, ' ').trim(), size: size ? size[1] : '', words: ws.map(function (w) { return { w: w, f: _tkLinkNorm_(w) }; }) };
  });
  lines.forEach(function (line) {
    var q = _tkAiWords_(line).filter(function (w) { return !TKAI_SKIP_[_tkLinkNorm_(w)] || w === 'đá'; });
    if (!q.length) return;
    if (force) { var kOnly = _tkAiKindOnly_(line); if (kOnly) { prep.forEach(function (p) { if ((' ' + p.name + ' ').indexOf(' ' + kOnly + ' ') >= 0) add(p.it); }); return; } }
    var plainLine = _tkLinkNorm_(line), qSize = plainLine.match(/size\s*(\d+)/), hits = [];
    prep.forEach(function (p) {
      if (qSize && p.size && p.size !== qSize[1]) return;
      var used = {}, strong = 0, weak = 0, num = 0, single = false;
      q.forEach(function (w) {
        var f = _tkLinkNorm_(w), plain = f === w;
        for (var i = 0; i < p.words.length; i++) {
          var n = p.words[i];
          if (used[i] || !(n.w === w || (plain && n.f === w))) continue;
          used[i] = 1;
          if (/^\d+$/.test(f)) num++; else if (TKAI_WEAK_[f]) weak++; else { strong++; if (TKAI_STRONG_[f]) single = true; }
          break;
        }
      });
      if (strong >= 2 || (strong >= 1 && strong * 2 + weak >= 3) || single) hits.push({ it: p.it, name: p.name, strong: strong, num: num });
    });
    // Khach noi ro loai (vong tay / hat / charm...) va co mon dung loai -> chi lay loai do; sau do lay mon khop NHIEU tu rieng nhat.
    TKAI_KINDS_.forEach(function (k) {
      if ((' ' + plainLine + ' ').indexOf(' ' + k + ' ') < 0) return;
      var same = hits.filter(function (h) { return (' ' + h.name + ' ').indexOf(' ' + k + ' ') >= 0; });
      if (same.length) hits = same;
    });
    // Khách nói rõ ĐÁ (aqua, ruby, moon...) → chỉ lấy món có đúng đá đó; không có thì báo KHÔNG có (không đưa món khác đá để khách tưởng còn).
    var stones = Object.keys(TKAI_STRONG_).filter(function (st) { return (' ' + plainLine + ' ').indexOf(' ' + st + ' ') >= 0; });
    if (stones.length && hits.length) {
      var withStone = hits.filter(function (h) { return stones.every(function (st) { return (' ' + h.name + ' ').indexOf(' ' + st + ' ') >= 0; }); });
      if (!withStone.length) { picked.miss = picked.miss || { stones: stones, near: hits.map(function (h) { return h.it; }) }; return; }
      hits = withStone;
    }
    ['strong', 'num'].forEach(function (key) {
      var top = hits.reduce(function (m, h) { return Math.max(m, h[key]); }, 0);
      hits = hits.filter(function (h) { return h[key] === top; });
    });
    hits.forEach(function (h) { add(h.it); });
  });
  return picked;
}
// Tra { ask: co y hoi ton, items: [{code,name,total,by:[{kho,ton}]}] } | null (khong lien quan / chua co du lieu ton).
function _tkAiLookup_(userMsg, force) {   // force (tham so TUY CHON, mac dinh false): tab Ton kho cua web CRM — NGUOI DUNG DA CHON ngay muc dich hoi ton nen khong doi tu "con hang/ton kho"
  var seg = _tkAiSegment_(userMsg);
  var ask = seg.ask.some(_tkAiIntent_), codey = seg.lines.some(function (x) { return /[A-Za-z0-9]{2,}-[A-Za-z0-9]{2,}/.test(x); });
  if (!ask && !codey && !force) return null;
  try { _tkLinkAuto_(TKLINK_AUTO_QUAY_); _tkLinkAuto_(TKLINK_AUTO_); } catch (eAuto) {}   // chua ai mo tab Ton kho -> hoi AI van tu gan file (nhanh: da gan thi thoat ngay; loi thi nghi 10 phut)
  var khos = {}; readKho_().forEach(function (k) { if (k.active) khos[k.id] = k.name; });
  var by = {}, items = [];
  readTonKho_('').forEach(function (r) {
    if (!khos[r.khoId]) return;
    var key = _tonkhoCode_(r.maHang).toUpperCase(), it = by[key];
    if (!it) { it = by[key] = { code: _tonkhoCode_(r.maHang), name: r.tenHang, total: 0, by: [] }; items.push(it); }
    it.total += r.ton; it.by.push({ kho: khos[r.khoId], ton: r.ton });
  });
  if (!items.length) return null;
  var found = _tkAiMatch_(seg.lines, items, force);
  if (!found.length && !found.miss) { var viaPos = _tkAiPosMatch_(seg.lines, items); if (viaPos.length) found = viaPos; }   // ten trong bang ton khong khop -> noi qua TEN SP tren POS -> MA HANG -> ton
  if (!ask && !found.length && !force) return null;
  return { ask: ask, items: found, miss: found.miss || null };
}
function _tkAiStaffLines_(r) {
  var out = r.items.slice(0, TKAI_MAX_).map(function (it) {
    return '- ' + (it.name || it.code) + ' [' + it.code + ']: ' + it.by.map(function (b) { return b.kho + ' ' + (b.ton > 0 ? b.ton : 'hết hàng'); }).join(', ');
  });
  if (r.items.length > TKAI_MAX_) out.push('(Còn ' + (r.items.length - TKAI_MAX_) + ' mặt hàng khác cũng khớp — gõ rõ chất liệu / size hoặc mã hàng.)');
  return out.join('\n');
}
// Khoi noi them vao prompt he thong. staff = true: kem so luong.
function _tkAiBlock_(userMsg, staff) {
  var r = _tkAiLookup_(userMsg); if (!r) return '';
  if (r.miss && !r.items.length) return '\n\nTỒN KHO (số liệu thật): KHÔNG có mẫu nào đúng đá ' + r.miss.stones.join(' + ') + ' cho loại khách hỏi. ' + (staff ? 'Các mẫu cùng loại đang có:\n' + _tkAiStaffLines_({ items: r.miss.near }) : 'Nói thật là mẫu đá đó hiện không có, gợi ý các đá khác cùng loại: ' + r.miss.near.slice(0, 6).map(function (it) { return it.name || it.code; }).join('; ') + '. KHÔNG nêu số lượng, KHÔNG nêu mã hàng.');
  if (!r.items.length) return '\n\nTỒN KHO: CHƯA xác định được mặt hàng nào trong dữ liệu kho. Nếu câu hỏi là về còn hàng / hết hàng: TUYỆT ĐỐI KHÔNG tự khẳng định còn hay hết; ' +
    (staff ? 'nói rõ chưa tìm thấy và đề nghị gõ mã hàng hoặc tên đầy đủ.' : 'hỏi lại khách mẫu / chất liệu / size, hoặc hẹn kiểm tra rồi báo lại.');
  if (staff) return '\n\nTỒN KHO (số liệu thật của hệ thống, được dùng để trả lời; chỉ dùng đúng các số này):\n' + _tkAiStaffLines_(r);
  return '\n\nTỒN KHO (số liệu thật của hệ thống, chỉ dùng khi khách hỏi còn hàng / hết hàng):\n' +
    r.items.slice(0, TKAI_MAX_).map(function (it) { return '- ' + (it.name || it.code) + ' [' + it.code + ']: ' + (it.total > 0 ? 'CÒN HÀNG' : 'HẾT HÀNG'); }).join('\n') +
    (r.items.length > TKAI_MAX_ ? '\n(còn mặt hàng khác cũng khớp, chưa liệt kê)' : '') +
    '\nQUY TẮC TỒN KHO: chỉ nói còn / hết theo danh sách trên, KHÔNG nêu số lượng tồn, KHÔNG nêu mã hàng cho khách. Nhiều mẫu khớp mà khách chưa nói rõ chất liệu / size thì hỏi lại. Mẫu không có trong danh sách thì không khẳng định, hẹn kiểm tra lại.';
}
// Tra loi ton cho nhan vien (o "Hoi AI" gia cua 2 extension): so lay thang tu kho, khong qua AI. '' neu cau khong hoi ton.
// Gom theo TEN san pham -> tung KHO (Quay truoc) -> tung SIZE -> cac loai da. Vd "Quầy: size 1: 1 cẩm thạch, 1 aqua; Sản xuất: size 1: 2 tóc vàng, 3 cẩm thạch".
// Duyen 5/12: "hoi theo ten san pham, tra loi phai co ton kho quay + ton kho san xuat". Chi dung khi khop >= 2 mat hang (hoi theo ma thi giu dang dong cu).
function _tkAiGrouped_(items, q, pretty, bold) {   // bold (chi co nghia khi pretty): chen **...** quanh SIZE va SO LUONG — chi web CRM (md=1) hien thi duoc; extension Pancake/Zalo hien chu thuong nen KHONG bat   // pretty (TUY CHON, mac dinh false): kieu DE DOC cho tab Ton kho cua web CRM — moi kho 1 khoi, moi size 1 dong, co tong (Duyen 11/12/2026). false = kieu gon cu (Zalo AI / test cu khong doi)
  var qset = {}; _tkAiWords_(q).forEach(function (w) { qset[_tkLinkNorm_(w)] = 1; });
  var kindW = { charm: 1, nhan: 1, mat: 1, co: 1, vong: 1, tay: 1, day: 1, chuyen: 1, hat: 1 }, skip = { trang: 1, suc: 1 };
  var kindOnly = !!(pretty && _tkAiKindOnly_(q));   // chi hoi 1 loai ("nhan") → moi MAU 1 nhom (neu khong tat ca nhan don thanh 1 dong dai)
  var groups = {}, order = [];
  items.forEach(function (it) {
    var name = String(it.name || it.code), sm = name.match(/SIZE\s*(\d+)/i) || String(it.code).match(/SIZE\s*(\d+)/i), size = sm ? sm[1] : '';
    var toks = name.replace(/SIZE\s*\d+/i, ' ').split(/\s+/).filter(Boolean), base = [], variant = [], stones = [];
    toks.forEach(function (t0, ti) {
      var t = pretty ? t0.replace(/[()\[\]]/g, '') : t0;   // ten SP co (CẨM THẠCH) → bo ngoac khi hien kieu de doc (Duyen 12/12/2026)
      if (!t) return;
      var n = _tkLinkNorm_(t), nx = toks[ti + 1] ? _tkLinkNorm_(toks[ti + 1].replace(/[()\[\]]/g, '')) : '', pv = ti ? _tkLinkNorm_(toks[ti - 1].replace(/[()\[\]]/g, '')) : '';
      // chi bo cum "TRANG SỨC" (di lien nhau); "trắng" dung rieng (TA TRẮNG, ĐÁ TRẮNG) la ten da → PHAI giu (truoc day bi nuot thanh "3 ta")
      if ((n === 'trang' && nx === 'suc') || (n === 'suc' && pv === 'trang')) return;
      if (qset[n] || kindW[n] || kindOnly) { base.push(t); if (TKAI_STRONG_[n]) stones.push(t.toLowerCase()); } else variant.push(t === 'VG' ? 'vàng' : t === 'NG' ? 'ngọc' : t.toLowerCase());
    });
    var bk = base.join(' ').toUpperCase() || name.toUpperCase(), g = groups[bk];
    if (!g) { g = groups[bk] = { title: bk, khos: {} }; order.push(bk); }
    it.by.forEach(function (b) {
      var kk = g.khos[b.kho] = g.khos[b.kho] || {}, sk = kk[size] = kk[size] || {}, v = variant.join(' ') || '';
      if (pretty && stones.length) v = (v ? v + ' ' : '') + stones.join(' ');   // hoi 'nhan tour' → moi dong ghi ro 'ty huu thien loc tour' de thay dong nao cung la TOUR (Duyen 12/12/2026)
      sk[v] = (sk[v] || 0) + b.ton;
    });
  });
  var short = function (n) { var t = String(n).replace(/^kho\s+/i, '').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
  return order.map(function (bk) {
    var g = groups[bk], names = Object.keys(g.khos).sort(function (a, b) { var qa = /qu[aầ]y/i.test(_tkLinkNorm_(a)) ? 0 : 1, qb = /qu[aầ]y/i.test(_tkLinkNorm_(b)) ? 0 : 1; return qa - qb || (a < b ? -1 : 1); });
    if (pretty) {
      var icon = function (n) { var k = _tkLinkNorm_(n); return /qu[aầ]y/i.test(k) ? '🏪' : /s.{0,2}n\s*xu.{0,2}t/i.test(k) ? '🏭' : '🏬'; };
      var B = function (x) { return bold ? '**' + x + '**' : String(x); };
      var blocks = names.map(function (kn) {
        var sizes = Object.keys(g.khos[kn]).sort(function (a, b) { return (+a || 0) - (+b || 0); }), total = 0, rows = [];
        sizes.forEach(function (sz) {
          var vs = g.khos[kn][sz], keys = Object.keys(vs).filter(function (v) { return vs[v] > 0; });
          if (!keys.length) return;
          keys.forEach(function (v) { total += vs[v]; });
          rows.push('▸ ' + B(sz ? 'Size ' + sz : 'Không size') + ': ' + keys.map(function (v) { return B(vs[v]) + (v ? ' ' + v : ''); }).join(' · '));
        });
        return icon(kn) + ' ' + short(kn).toUpperCase() + (total > 0 ? ' — tổng ' + B(total) : ' — hết hàng') + (rows.length ? '\n' + rows.join('\n') : '');
      });
      return '📦 ' + (/\s/.test(g.title) ? g.title.charAt(0) + g.title.slice(1).toLowerCase() : g.title) + '\n\n' + blocks.join('\n\n');   // tên có chữ → viết thường kiểu câu; chỉ là MÃ (không dấu cách) → giữ NGUYÊN
    }
    var lines = names.map(function (kn) {
      var sizes = Object.keys(g.khos[kn]).sort(function (a, b) { return (+a || 0) - (+b || 0); });
      var parts = sizes.map(function (sz) {
        var vs = g.khos[kn][sz], list = Object.keys(vs).filter(function (v) { return vs[v] > 0; }).map(function (v) { return vs[v] + (v ? ' ' + v : ''); });
        return list.length ? (sz ? 'size ' + sz + ': ' : '') + list.join(', ') : '';
      }).filter(Boolean);
      return '• ' + short(kn) + ': ' + (parts.join('; ') || 'hết hàng');
    });
    return '📦 ' + g.title.charAt(0) + g.title.slice(1).toLowerCase() + '\n' + lines.join('\n');
  }).join('\n\n');
}
// ── TEN SP POS → MA HANG → TON KHO (Duyen 11/12/2026: "bang ton kho co ma SP, ten SP khop ma tren POS thi go ten phai ra") ──
// Doc sheet "du lieu don" (N dong cuoi): cot I = ten SP (cach nhau dau phay), cot J = ma SP (cach nhau dau ;). Chi ghep khi SO TEN = SO MA (khong doan). Cache 10 phut.
function _posNameCodeList_() {
  var ck = 'pos_name_code_v1' + (_posSourceCfg_().on ? '_pos' : ''), cached = _cacheGetBig_(ck);
  if (cached) { try { return JSON.parse(cached); } catch (e0) {} }
  var sh = getDTSS_().getSheetByName(DON_CHITIET_SHEET), vals = [], seen = {}, out = [];
  if (sh && sh.getLastRow() >= 2) { var last = sh.getLastRow(), first = Math.max(2, last - POS_PRICE_MAX_ROWS_ + 1); vals = sh.getRange(first, 9, last - first + 1, 2).getValues(); }   // sheet cu rong/khong co → KHONG thoat som, van doc sheet pos
  vals = vals.concat(_posSheetTail_(9, 2, POS_PRICE_MAX_ROWS_));   // + sheet 'pos' khi bat POS_SOURCE (B5)
  for (var i = 0; i < vals.length; i++) {
    var names = splitMulti_(vals[i][0] ? String(vals[i][0]) : '', ','), codes = splitMulti_(vals[i][1] ? String(vals[i][1]) : '', ';');
    if (!names.length || names.length !== codes.length) continue;
    for (var k = 0; k < names.length; k++) {
      var nm = String(names[k] || '').trim(), cd = String(codes[k] || '').trim(); if (!nm || !cd) continue;
      var key = _stripVN_(nm) + '|' + cd.toLowerCase().replace(/\s+/g, ''); if (seen[key]) continue; seen[key] = 1; out.push({ n: nm, c: cd });
    }
  }
  try { _cachePutBig_(ck, JSON.stringify(out), 600); } catch (e1) {}
  return out;
}
// Cau hoi (da bo chu \"con hang\"...) phai co >= 2 tu va MOI tu deu nam trong TEN SP POS (khong can dung thu tu); ma cua SP do phai co trong bang ton. Qua chung chung (> 40 ma) → bo.
function _tkAiPosMatch_(lines, items) {
  var picked = [], seen = {}, byCode = {};
  items.forEach(function (it) { var k = String(it.code).toUpperCase().replace(/\s+/g, ''); if (k) byCode[k] = it; });
  var list; try { list = _posNameCodeList_(); } catch (e) { return picked; }
  if (!list || !list.length) return picked;
  lines.forEach(function (line) {
    var toks = _posTokens_(_tkAiStripIntent_(line)).filter(function (w) { return !TKAI_SKIP_[w]; });
    if (toks.length < 2) return;
    var hit = {}, n = 0;
    list.forEach(function (e) { if (_posAllHit_(_posWordsOf_(e.n), toks)) { var k = String(e.c).toUpperCase().replace(/\s+/g, ''); if (byCode[k] && !hit[k]) { hit[k] = 1; n++; } } });
    if (!n || n > 40) return;
    Object.keys(hit).forEach(function (k) { var it = byCode[k]; if (!seen[it.code]) { seen[it.code] = 1; picked.push(it); } });
  });
  return picked;
}
function _tkAiAnswer_(q, force, bold) {
  var r = _tkAiLookup_(q, force);
  if (!r) return force ? '📦 Tồn kho: chưa tìm thấy mặt hàng nào khớp "' + String(q || '').slice(0, 60) + '" — gõ thêm tên sản phẩm (vd: nhẫn tỳ hưu thiên lộc) hoặc mã hàng.' : '';
  if (r.miss && !r.items.length) return '📦 Tồn kho: KHÔNG có mẫu nào đúng đá ' + r.miss.stones.join(' + ') + '. Các mẫu cùng loại đang có:\n' + _tkAiStaffLines_({ items: r.miss.near });
  if (!r.items.length) return '📦 Tồn kho: chưa xác định được mặt hàng — gõ mã hàng hoặc tên đầy đủ.';
  if (r.items.length > 1 || force) { var gr = ''; try { gr = _tkAiGrouped_(r.items, q, !!force, !!bold); } catch (eG) {} if (gr) return gr; }
  var out = '📦 Tồn kho:\n' + _tkAiStaffLines_(r);
  if (r.items.length > 1) {   // hỏi 'còn những size nào' → gom sẵn còn / hết
    var has = r.items.filter(function (it) { return it.total > 0; }), none = r.items.filter(function (it) { return !(it.total > 0); }), nm = function (it) { return (it.name || it.code); };
    out += '\n✅ Còn hàng (' + has.length + '): ' + (has.map(function (it) { return nm(it) + ' (' + it.total + ')'; }).join('; ') || 'không có') + '\n❌ Hết hàng (' + none.length + '): ' + (none.map(nm).join('; ') || 'không có');
  }
  return out;
}
function _tkAiStripIntent_(q) {   // bo cum hoi ton de tra gia khong bi nhieu
  var s = String(q || '').normalize('NFC').replace(/(còn hàng|còn không|còn ko|hết hàng|tồn kho|còn bao nhiêu|có sẵn|còn sẵn|check kho|check tồn|con hang|ton kho|còn|không\s*\??$)/gi, ' ').replace(/\s+/g, ' ').trim();
  return s || String(q || '');
}


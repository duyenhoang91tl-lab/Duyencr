// ════════════════════════════════════════════════════════════════════
//  CÀI ĐẶT PHÒNG BAN (yêu cầu Duyên 2026-10-11; 2026-10-14: thành TRANG RIÊNG toàn màn hình, sửa lỗi lưu) — admin chia người vào phòng.
//  TÁCH RIÊNG khỏi "đội" Online/Văn phòng/Thử việc (SALE_GROUPS/SALE_CHANNELS dùng cho Chương trình thưởng) nên gán phòng KHÔNG ảnh hưởng thưởng.
//  Lưu ở Settings: deptList = [{key,label}], saleDepts = {tênNgười: keyPhòng} (GAS orgOverview_ đọc: readDeptList_, readSaleDepts_, _orgApplyDepts_).
//
//  NGUYÊN NHÂN GỐC lỗi "bấm cài không được" (bản modal cũ): (1) nút Lưu nằm ở cuối hộp thoại cuộn dài nên dễ không thấy; (2) mở phải ĐỢI màn Tổng quan
//  tải xong (cần _ov.data — màn này nặng 20–60 giây, khi GAS lỗi thì không mở được); (3) lỗi chỉ hiện 1 toast thoáng qua, và nếu máy chủ trả về trang HTML
//  (GAS chưa deploy/hết hạn mức) thì r.json() bị nuốt thành {} → coi như "lưu OK" dù KHÔNG lưu; (4) lưu 2 key liên tiếp, key thứ 2 lỗi thì không báo gì.
//  Giờ: trang riêng (mở từ Settings → 🏢 Phòng ban hoặc nút ⚙ Cài đặt phòng ở Tổng quan), tự đọc cấu hình trực tiếp từ máy chủ (không cần Tổng quan),
//  nút Lưu luôn ở thanh trên, mọi lỗi hiện nguyên văn ngay trên trang + gợi ý, lưu xong ĐỌC LẠI từ máy chủ để xác nhận thật sự đã lưu.
// ════════════════════════════════════════════════════════════════════
var DEPT_DEFAULT = [
  { key:'marketing', label:'Marketing' }, { key:'sale', label:'Sale' }, { key:'cuahang', label:'Cửa hàng' },
  { key:'sanxuat', label:'Sản xuất' }, { key:'thanhpham', label:'Thành phẩm' }, { key:'nguon', label:'Nguồn' },
  { key:'ketoan', label:'Kế toán' }, { key:'hr', label:'HR' }, { key:'media', label:'Media' }
];
var DEPT_LIST = DEPT_DEFAULT.slice();   // cập nhật theo d.deptList mỗi lần tải Tổng quan (js/31) — form tài khoản Quản lý (js/15) dùng danh sách này
var _DP_ROLES = [['truong','Trưởng phòng'],['pho','Phó phòng'],['leader','Leader']];   // chức vụ trong phòng (Duyên 2026-12-18); không chọn = thành viên
var _dp = { list: [], map: {}, roles: {}, open: {}, tm: null, tmOpen: {}, tmDirty: false, q: '', f: '', sec: 'rooms', dirty: false, err: '', ok: '', busy: false, csNames: null };
var _DP_SECS = [['rooms', '🏢 Danh sách phòng'], ['teams', '👥 Gán theo team'], ['people', '🧑‍💼 Từng người']];

// ── mạng: có hạn chờ, đọc JSON chặt chẽ (không nuốt lỗi) ──
async function _dpFetch(url, opts){
  var ac = (typeof AbortController !== 'undefined') ? new AbortController() : null, timer = ac ? setTimeout(function(){ ac.abort(); }, 25000) : null;
  try { return await fetch(url, Object.assign({ redirect: 'follow' }, opts || {}, ac ? { signal: ac.signal } : {})); }
  catch (e) { throw new Error(e && e.name === 'AbortError' ? 'Quá thời gian chờ máy chủ (25 giây)' : ('Không kết nối được máy chủ: ' + (e && e.message || e))); }
  finally { if (timer) clearTimeout(timer); }
}
async function _dpJson(r){
  var t = await r.text(), j = null;
  try { j = JSON.parse(t); } catch (e) {}
  if (j === null || typeof j !== 'object')
    throw new Error('Máy chủ trả về trang không phải dữ liệu (HTTP ' + r.status + '): "' + String(t).replace(/\s+/g, ' ').slice(0, 110) + '…" — thường do Apps Script chưa deploy đúng, hết hạn mức hoặc mất mạng.');
  return j;
}
async function _dpGet(key){
  var sep = gsUrl.indexOf('?') > -1 ? '&' : '?';
  var j = await _dpJson(await _dpFetch(gsUrl + sep + 'action=getSetting&key=' + encodeURIComponent(key) + '&_t=' + Date.now()));   // _t: tránh bản cache
  if (j.error) throw new Error(j.error);
  return j;
}
async function _dpPost(key, val){
  var d = await _dpJson(await _dpFetch(gsUrl, { method: 'POST', body: JSON.stringify({ action: 'setSetting', key: key, value: JSON.stringify(val) }) }));
  if (d.error) throw new Error(d.error);
  if (d.ok !== true) throw new Error('Máy chủ phản hồi lạ: ' + JSON.stringify(d).slice(0, 120));
}
function _dpParse(j){ try { return (j && j.value) ? JSON.parse(j.value) : null; } catch (e) { return null; } }
function _dpSortKeys(o){ var r = {}; Object.keys(o || {}).sort().forEach(function(k){ r[k] = o[k]; }); return r; }

// ── mở / đóng trang ──
async function openDeptSettings(){
  if (!currentUser || currentUser.role !== 'admin'){ toast('Chỉ Admin mới cài đặt phòng.'); return; }
  var ov = document.getElementById('dp-page');
  if (!ov){ ov = document.createElement('div'); ov.id = 'dp-page'; ov.className = 'rs-page'; document.body.appendChild(ov); }
  ov.classList.add('open'); document.body.classList.add('rs-open');
  _dp = { list: [], map: {}, roles: {}, open: {}, tm: null, tmOpen: {}, tmDirty: false, q: '', f: '', sec: 'rooms', dirty: false, err: '', ok: '', busy: false, csNames: null };   // csNames: tên Sale trong đơn, tính lười ở _dpNames
  ov.innerHTML = '<div class="rs-loading">Đang tải cấu hình phòng…</div>';
  if (!gsUrl){ _dpLoadFail('Chưa kết nối Google Apps Script (chưa có link GAS).'); return; }
  try {
    var dl = _dpParse(await _dpGet('deptList')), sd = _dpParse(await _dpGet('saleDepts')), rl = _dpParse(await _dpGet('deptRoles'));
    var base = (Array.isArray(dl) && dl.length) ? dl : ((typeof _ov !== 'undefined' && _ov && _ov.data && _ov.data.deptList && _ov.data.deptList.length) ? _ov.data.deptList : DEPT_DEFAULT);
    _dp.list = base.map(function(g){ return { key: g.key, label: g.label }; });
    _dp.map = (sd && typeof sd === 'object' && !Array.isArray(sd)) ? Object.assign({}, sd) : {};
    try { _dp.tm = (typeof teams !== 'undefined' && Array.isArray(teams)) ? JSON.parse(JSON.stringify(teams)) : null; } catch (eT) { _dp.tm = null; }   // bản NHÁP team: sửa thành viên ở đây, chỉ ghi vào team thật khi bấm Lưu phòng
    _dp.roles = (rl && typeof rl === 'object' && !Array.isArray(rl)) ? Object.assign({}, rl) : {};
    // Tải Khớp tên Pancake (nếu chưa) để hiện tên gốc theo Pancake — không chặn mở trang, xong thì vẽ lại nếu trang còn mở
    try { if (typeof _pkState !== 'undefined' && !_pkState.nameMapLoaded && typeof _pkLoadNameMap === 'function') Promise.resolve(_pkLoadNameMap()).then(function(){ var o = document.getElementById('dp-page'); if (o && o.classList.contains('open') && !_dp.busy) _dpRender(); }); } catch (e) {}
    _dpRender();
  } catch (e) { _dpLoadFail(e && e.message || String(e)); }
}
function _dpLoadFail(msg){
  var ov = document.getElementById('dp-page'); if (!ov) return;
  ov.innerHTML = '<div class="rs-head"><button class="btn secondary sm" onclick="closeDeptSettings(true)">← Quay lại</button><div class="rs-title">🏢 Phòng ban</div></div>' +
    '<div class="rs-main"><div class="dpg-banner err"><b>Không tải được cấu hình phòng.</b><br>' + esc(msg) + '<br><span style="font-size:12px">Thử mở <code>' + esc((gsUrl || '') + (String(gsUrl || '').indexOf('?') > -1 ? '&' : '?') + 'action=count') + '</code> trong tab mới: phải thấy dữ liệu dạng <code>{"orderRows":…,"ver":"…"}</code>. Nếu không, GAS chưa deploy đúng / hết hạn mức.</span></div>' +
    '<button class="btn primary" onclick="openDeptSettings()">↻ Thử lại</button></div>';
}
function closeDeptSettings(force){
  if (!force && _dp.dirty && !confirm('Có thay đổi CHƯA LƯU. Đóng và bỏ thay đổi?')) return;
  var ov = document.getElementById('dp-page'); if (ov) ov.classList.remove('open');
  document.body.classList.remove('rs-open');
}
// Dat ten _dpMarkDirty (KHONG phai _dpDirty): js/06 da co `let _dpDirty` (co 'dang go do trong ho so khach') — trung ten la SyntaxError
// 'Identifier has already been declared', ca file nay khong chay duoc (trang Phong ban + DEPT_LIST mac dinh deu mat).
function _dpMarkDirty(){
  _dp.dirty = true; _dp.ok = '';
  var b = document.getElementById('dp-save'); if (b){ b.disabled = false; b.textContent = '💾 Lưu phòng'; }
  var h = document.getElementById('dp-dirty'); if (h) h.style.display = '';
  var o = document.getElementById('dp-okbar'); if (o) o.style.display = 'none';
  var st = document.getElementById('dp-stats'); if (st) st.innerHTML = _dpStatsInner_();   // R9b: thẻ số theo kịp thay đổi chưa lưu
}
function _dpSetSec(s){ _dp.sec = s; _dpRender(); }

// ── dữ liệu phụ ──
function _dpOpts(sel, blank){
  return '<option value="">' + blank + '</option>' + _dp.list.filter(function(g){ return String(g.label || '').trim(); }).map(function(g){
    return '<option value="' + esc(g.key) + '"' + (sel === g.key ? ' selected' : '') + '>' + esc(g.label) + '</option>'; }).join('');
}
// Người "chưa phân phòng" = chưa có phòng HOẶC phòng đã gán đã bị xóa/để trống tên (cùng cách đếm với thẻ số _dpStatsInner_ — hai chỗ phải khớp nhau).
function _dpIsAssigned_(n){
  var k = _dp.map[n]; if (!k) return false;
  return _dp.list.some(function(g){ return g.key === k && String(g.label || '').trim(); });
}
// MỖI NGƯỜI = 1 DÒNG (Duyên 26/11: yennth + yenNTH2004 là 1 người nhưng hiện thành 2 dòng, đếm 2 người).
// NGUYÊN NHÂN GỐC: _dpNames() chỉ gộp trùng khi 2 tên GIỐNG HỆT (khác hoa/thường), không dùng nhóm "cùng 1 người" mà hệ thống đã có sẵn
// (tài khoản nhiều tên + "Khớp sale" salePersonTags — _groupNamesByPerson, js/08+js/50). Nay gom theo nhóm đó; tên chính (tên gốc) = tên chính của nhóm.
function _dpGroups_(){
  var names = _dpNames(), gs;
  try { if (typeof _groupNamesByPerson === 'function') gs = _groupNamesByPerson(names); } catch (e) {}
  if (!gs) gs = names.map(function(n){ return { names: [n], primary: n }; });
  // TÊN GỐC = TÊN TRÊN PANCAKE (Duyên 26/11): hồ sơ chuẩn (js/97) → không có thì Khớp tên Pancake (js/15 _pkOrigNameOf_). Tên Pancake được thêm vào nhóm
  // (không thêm dòng mới) nên gán phòng cũng ghi cho tên Pancake — báo cáo Pancake tra theo tên đó. Không có tên Pancake → giữ tên chính cũ.
  var fixed = gs.map(function(g){
    var pk = '';
    try { pk = (typeof _staffPancakeOf === 'function' && _staffPancakeOf(g.names)) || (typeof _pkOrigNameOf_ === 'function' && _pkOrigNameOf_(g.names)) || ''; } catch (e) { pk = ''; }
    if (!pk) return g;
    var f = pk.toLowerCase();
    return { names: [pk].concat(g.names.filter(function(n){ return String(n).trim().toLowerCase() !== f; })), primary: pk };
  });
  // Tên Pancake có thể đã nằm sẵn trong danh sách như 1 dòng riêng (đã từng được gán phòng) → gộp vào đúng người, không để 1 người thành 2 dòng
  var out = [], at = {};
  fixed.forEach(function(g){
    var hit = -1;
    g.names.some(function(n){ var k = String(n).trim().toLowerCase(); if (at[k] !== undefined){ hit = at[k]; return true; } return false; });
    if (hit < 0){ out.push({ names: g.names.slice(), primary: g.primary }); hit = out.length - 1; }
    else {
      var cur = out[hit], have = {}; cur.names.forEach(function(n){ have[String(n).trim().toLowerCase()] = 1; });
      g.names.forEach(function(n){ if (!have[String(n).trim().toLowerCase()]) cur.names.push(n); });
    }
    out[hit].names.forEach(function(n){ at[String(n).trim().toLowerCase()] = hit; });
  });
  return out;
}
function _dpGroupOf_(n){
  var f = String(n || '').trim().toLowerCase(), gs = _dpGroups_();
  for (var i = 0; i < gs.length; i++) if (gs[i].names.some(function(x){ return String(x).trim().toLowerCase() === f; })) return gs[i];
  return { names: [n], primary: n };
}
// Phòng của 1 người: tên chính có phòng hợp lệ thì lấy, không thì tên phụ đầu tiên có phòng hợp lệ ('' = chưa phân phòng)
function _dpRoomOfGroup_(g){
  for (var i = 0; i < g.names.length; i++) if (_dpIsAssigned_(g.names[i])) return _dp.map[g.names[i]];
  return '';
}
// Chức vụ của 1 người (ghi cho MỌI tên của người đó, như phòng): '' = thành viên
function _dpRoleOfGroup_(g){
  for (var i = 0; i < g.names.length; i++){ var r = (_dp.roles || {})[g.names[i]]; if (r) return r; }
  return '';
}
function _dpRoleOpts_(sel){
  return '<option value="">Thành viên</option>' + _DP_ROLES.map(function(r){ return '<option value="' + r[0] + '"' + (sel === r[0] ? ' selected' : '') + '>' + r[1] + '</option>'; }).join('');
}
function _dpSetRole(n, role){
  _dpGroupOf_(n).names.forEach(function(x){ if (role) _dp.roles[x] = role; else delete _dp.roles[x]; });
  _dpMarkDirty();
}
function _dpToggleRoom(key){ _dp.open[key] = !_dp.open[key]; _dpRender(); }
function _dpRemoveFromRoom(n){   // bỏ người khỏi phòng (cũng bỏ chức vụ)
  _dpGroupOf_(n).names.forEach(function(x){ delete _dp.map[x]; delete _dp.roles[x]; });
  _dpMarkDirty(); _dpRender();
}
// Tên hiển thị của 1 phòng theo key ('' nếu không có/để trống tên).
function _dpRoomLabelOf_(key){ var g = _dp.list.filter(function(x){ return x.key === key; })[0]; return g ? String(g.label || '').trim() : ''; }
// CHUYỂN NGƯỜI SANG PHÒNG KHÁC (Duyên 2026-12-18): ghi phòng mới cho MỌI tên của người đó; chức vụ cũ thuộc phòng cũ nên XOÁ (về Thành viên — chọn lại ở phòng mới nếu cần). Cùng phòng/không chọn = không làm gì. Dùng chung cho: cột "Chuyển sang phòng", ô thêm thành viên, mục Từng người.
function _dpMoveGroup_(n, key){
  var g = _dpGroupOf_(n), from = _dpRoomOfGroup_(g);
  if (!key || from === key) return { moved: false, from: from, name: g.primary };
  g.names.forEach(function(x){ _dp.map[x] = key; delete _dp.roles[x]; });
  return { moved: true, from: from, name: g.primary };
}
function _dpMovedMsg_(r, key){
  return 'Đã chuyển ' + r.name + (r.from ? ' từ "' + _dpRoomLabelOf_(r.from) + '"' : '') + ' sang "' + _dpRoomLabelOf_(key) + '" — chức vụ về Thành viên, chọn lại nếu cần. Nhớ bấm 💾 Lưu phòng.';
}
function _dpMoveToRoom(n, key){
  var r = _dpMoveGroup_(n, key); if (!r.moved){ _dpRender(); return; }
  _dp.open[key] = true; _dpMarkDirty(); _dpRender(); toast(_dpMovedMsg_(r, key));
}
function _dpMoveOpts_(exceptKey){
  return '<option value="">Chuyển sang…</option>' + _dp.list.filter(function(g){ return g.key !== exceptKey && String(g.label || '').trim(); }).map(function(g){ return '<option value="' + esc(g.key) + '">' + esc(g.label) + '</option>'; }).join('');
}
function _dpAddToRoom(key){
  var el = document.getElementById('dp-add-' + key), v = ((el && el.value) || '').trim(); if (!v) return;
  var low = v.toLowerCase(), hit = _dpNames().filter(function(n){ return n.toLowerCase() === low; })[0];
  if (!hit){ var part = _dpNames().filter(function(n){ return n.toLowerCase().indexOf(low) !== -1; }); if (part.length === 1) hit = part[0]; }
  if (!hit){ toast('Không tìm thấy "' + v + '" — gõ đúng tên hoặc thêm người mới ở mục "Từng người"'); return; }
  var r = _dpMoveGroup_(hit, key);
  if (!r.moved){ toast(r.name + ' đã ở phòng này rồi'); return; }
  _dpMarkDirty(); _dpRender(); if (r.from) toast(_dpMovedMsg_(r, key));   // đang ở phòng khác → thêm vào đây = CHUYỂN phòng, báo rõ
}
var _DP_RANK = { truong: 0, pho: 1, leader: 2 };
function _dpRoomMembers_(key){
  return _dpGroups_().filter(function(g){ return _dpRoomOfGroup_(g) === key; }).sort(function(a, b){
    var ra = _DP_RANK[_dpRoleOfGroup_(a)], rb = _DP_RANK[_dpRoleOfGroup_(b)]; ra = ra === undefined ? 9 : ra; rb = rb === undefined ? 9 : rb;
    return ra - rb || a.primary.localeCompare(b.primary, 'vi'); });
}
function _dpRoleSummary_(key){   // "Trưởng phòng: A · Phó phòng: B · Leader: C, D" cho hàng phòng
  var by = {}; _dpRoomMembers_(key).forEach(function(g){ var r = _dpRoleOfGroup_(g); if (r) (by[r] = by[r] || []).push(g.primary); });
  return _DP_ROLES.filter(function(r){ return by[r[0]]; }).map(function(r){ return r[1] + ': ' + by[r[0]].join(', '); }).join(' · ');
}
function _dpSetFilter(v){ _dp.f = v || ''; _dpPeopleList(); }
function _dpCount(key){   // số NGƯỜI (không phải số tên) đang ở phòng này — cùng nhóm người với danh sách/thẻ số (tên Pancake gốc cũng gộp vào đúng người)
  var c = 0; _dpGroups_().forEach(function(g){ if (_dpRoomOfGroup_(g) === key) c++; });
  return c;
}
function _dpTeams(){
  var t = (_dp.tm && _dp.tm.length) ? _dp.tm : ((typeof teams !== 'undefined' && Array.isArray(teams) && teams.length) ? teams : ((typeof _ov !== 'undefined' && _ov && _ov.data && _ov.data.teams) || []));
  return t.map(function(x){ return { name: x.name || '(chưa đặt tên)', leader: x.leader || '', members: Array.isArray(x.members) ? x.members : [] }; });
}
// Mọi người của team = leader + thành viên (không trùng)
function _dpTeamAll_(t){
  var out = [], seen = {}; [t.leader].concat(t.members || []).forEach(function(n){ var k = String(n || '').trim().toLowerCase(); if (k && !seen[k]){ seen[k] = 1; out.push(String(n).trim()); } });
  return out;
}
function _dpNames(){
  var seen = {}, out = [], src = [];
  _dpTeams().forEach(function(t){ src = src.concat(t.members); });
  if (typeof _ov !== 'undefined' && _ov && _ov.data && _ov.data.people) src = src.concat(_ov.data.people.map(function(p){ return p.name; }));
  if (typeof accounts !== 'undefined' && Array.isArray(accounts)) accounts.forEach(function(a){
    var ns = Array.isArray(a.names) ? a.names : String(a.names || '').split(','); src = src.concat(ns); if (a.name) src.push(a.name); });
  // NGUYÊN NHÂN GỐC lỗi "sale mới có ở Base + POS nhưng không tìm thấy trong cài đặt phòng" (Duyên 19/11, vd nguyetTTA1995): danh sách chỉ gom từ team / Tổng quan / tài khoản /
  // người đã gán — sale mới chỉ xuất hiện trong ĐƠN (chưa có tài khoản, chưa vào team) nên không có tên nào để tìm. Thêm mọi tên Sale thấy trong đơn Base + POS + lịch sử gán
  // (_allCSNames, js/08 — cùng nguồn với modal "Phân loại Sale"). Tính 1 lần mỗi lần mở trang (quét toàn bộ khách nặng, không quét lại mỗi phím gõ).
  if (!_dp.csNames) { try { _dp.csNames = (typeof _allCSNames === 'function') ? _allCSNames() : []; } catch (e) { _dp.csNames = []; } }
  src = src.concat(_dp.csNames);
  src = src.concat(Object.keys(_dp.map));
  src.forEach(function(n){ var k = String(n || '').trim().toLowerCase(); if (!k || seen[k]) return; seen[k] = true; out.push(String(n).trim()); });
  return out.sort(function(a, b){ return a.localeCompare(b, 'vi'); });
}

// ── R9b — phần HIỂN THỊ theo khuôn (thẻ số + chip "N người"); thiếu js/68 → bản cũ từng ký tự. KHÔNG đụng _dpSave/_dpPost/_dpGet/_dpAssignTeam/_dpSetPerson. ──
function _dpStatsInner_(){
  try {
    if (typeof uiStatGrid_ !== 'function') return '';
    var rooms = _dp.list.filter(function(g){ return String(g.label || '').trim(); });
    var ok = {}; rooms.forEach(function(g){ ok[g.key] = true; });
    var gs = _dpGroups_(), assigned = 0;
    gs.forEach(function(g){ if (_dpRoomOfGroup_(g)) assigned++; });   // mỗi NGƯỜI 1 lần (không đếm từng tên phụ)
    var left = gs.length - assigned;
    return uiStatGrid_([
      { icon: '🏢', label: 'Số phòng', value: String(rooms.length), tone: 'brand' },
      { icon: '🧑‍💼', label: 'Đã gán phòng', value: String(assigned), tone: 'success' },
      { icon: '❓', label: 'Chưa phân phòng', value: String(left), tone: left > 0 ? 'warning' : 'neutral', note: left > 0 ? 'gán ở mục “Từng người”' : '' }
    ]);
  } catch (e) { return ''; }
}
function _dpStatsHtml_(){ var h = _dpStatsInner_(); return h ? '<div id="dp-stats">' + h + '</div>' : ''; }
function _dpCntHtml_(n){
  try { if (typeof uiChip_ === 'function') return uiChip_(n + ' người', { tone: n > 0 ? 'info' : 'neutral' }); } catch (e) {}
  return '<span class="dpg-cnt">' + n + ' người</span>';
}

// ── vẽ trang ──
function _dpRender(){
  var ov = document.getElementById('dp-page'); if (!ov) return;
  var body = _dp.sec === 'rooms' ? _dpRoomsHtml() : (_dp.sec === 'teams' ? _dpTeamsHtml() : _dpPeopleHtml());
  var msgs = (_dp.err ? '<div class="dpg-banner err" id="dp-errbar"><b>Chưa lưu được.</b> ' + _dp.err + '</div>' : '') +
             '<div class="dpg-banner ok" id="dp-okbar" style="' + (_dp.ok ? '' : 'display:none') + '">' + esc(_dp.ok) + '</div>';
  ov.innerHTML = '<div class="rs-head"><button class="btn secondary sm" onclick="closeDeptSettings()">← Quay lại</button><div class="rs-title">🏢 Phòng ban</div><span class="rs-sp"></span>' +
    '<span id="dp-dirty" class="rs-dirty" style="' + (_dp.dirty ? '' : 'display:none') + '">● Chưa lưu</span>' +
    '<button id="dp-save" class="btn primary" onclick="_dpSave()"' + ((_dp.dirty && !_dp.busy) ? '' : ' disabled') + '>' + (_dp.busy ? '⏳ Đang lưu…' : '💾 Lưu phòng') + '</button></div>' +
    '<div class="rs-body"><div class="rs-nav">' + _DP_SECS.map(function(s){ return '<button class="rs-navbtn' + (_dp.sec === s[0] ? ' on' : '') + '" onclick="_dpSetSec(\'' + s[0] + '\')">' + s[1] + '</button>'; }).join('') +
    '<div class="rs-note">Phòng ban <b>độc lập</b> với Online / Văn phòng / Thử việc — gán phòng <b>không ảnh hưởng</b> đối tượng thưởng hay các báo cáo khác.<br><br>Chỉnh xong bấm <b>💾 Lưu phòng</b> ở thanh trên.</div></div>' +
    '<div class="rs-main">' + msgs + _dpStatsHtml_() + body + '</div></div>';
}
// ── Team đang thuộc phòng nào (Duyên 17/12: gán team vào phòng "đã lưu" mà không thấy team đâu) ──
// Cùng quy tắc GAS orgOverview_: team thuộc phòng có NHIỀU thành viên của team nhất; hòa → phòng đứng trước trong danh sách; người nhiều tên chỉ đếm 1.
function _dpTeamInfos_(){
  var by = {}; _dpGroups_().forEach(function(g){ g.names.forEach(function(n){ by[String(n).trim().toLowerCase()] = g; }); });   // 1 lần/lượt vẽ
  return _dpTeams().map(function(t, i){
    var cnt = {}, total = 0, seen = {};
    _dpTeamAll_(t).forEach(function(n){
      var g = by[String(n).trim().toLowerCase()] || { names: [n], primary: n }, pk = String(g.primary).trim().toLowerCase(); if (seen[pk]) return; seen[pk] = 1; total++;
      var r = _dpRoomOfGroup_(g); if (r) cnt[r] = (cnt[r] || 0) + 1;
    });
    var best = '', bn = 0; _dp.list.forEach(function(g){ if (String(g.label || '').trim() && cnt[g.key] > bn){ best = g.key; bn = cnt[g.key]; } });
    return { i: i, name: t.name, key: best, n: bn, total: total, cnt: cnt };
  });
}
function _dpRoomTeamsLine_(key, infos){   // "Team A 2/2 · Team B 1/1" ('' nếu phòng chưa có team)
  return infos.filter(function(f){ return f.key === key; }).map(function(f){ return f.name + ' ' + f.n + '/' + f.total; }).join(' · ');
}
function _dpTeamRoomText_(f){   // "HR 2/3 · Sale 1/3" ('' nếu chưa ai trong team có phòng)
  var lbl = {}; _dp.list.forEach(function(g){ lbl[g.key] = g.label; });
  return Object.keys(f.cnt).sort(function(a, b){ return f.cnt[b] - f.cnt[a]; }).map(function(k){ return (lbl[k] || k) + ' ' + f.cnt[k] + '/' + f.total; }).join(' · ');
}
function _dpRoomsHtml(){
  var infos = _dpTeamInfos_();
  var dl = '<datalist id="dp-names">' + _dpNames().map(function(n){ return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>';
  return '<h3>🏢 Danh sách phòng</h3><div class="guide-text" style="font-size:12px;color:var(--muted);margin-bottom:10px">Đặt tên phòng, thêm hoặc xóa tuỳ ý. Bấm <b>👥 Thành viên</b> để thêm / bỏ người trong phòng và chọn <b>Trưởng phòng · Phó phòng · Leader</b>. Phòng để trống tên sẽ bị bỏ khi lưu.</div>' + dl +
    _dp.list.map(function(g, i){
      var open = !!(_dp.open || {})[g.key], sum = _dpRoleSummary_(g.key);
      return '<div class="dpg-room"><div class="dpg-row"><input type="text" value="' + esc(g.label) + '" placeholder="Tên phòng" oninput="_dpRoomLabel(' + i + ',this.value)" class="dpg-in">' +
        _dpCntHtml_(_dpCount(g.key)) +
        '<button class="btn xs secondary" onclick="_dpToggleRoom(this.dataset.k)" data-k="' + esc(g.key) + '">' + (open ? '▾' : '▸') + ' 👥 Thành viên</button>' +
        '<button class="btn xs danger" onclick="_dpDelRoom(' + i + ')" title="Xóa phòng">🗑</button></div>' +
        (sum ? '<div class="dpg-sum" style="font-size:12px;color:var(--muted);margin:-2px 0 6px 4px">' + esc(sum) + '</div>' : '') +
        (_dpRoomTeamsLine_(g.key, infos) ? '<div class="dpg-sum dpg-tsum" style="font-size:12px;color:var(--muted);margin:-2px 0 6px 4px">👥 ' + esc(_dpRoomTeamsLine_(g.key, infos)) + '</div>' : '') +
        (open ? _dpRoomMembersHtml_(g) : '') + '</div>';
    }).join('') + '<button class="btn sm secondary" onclick="_dpAddRoom()">＋ Thêm phòng</button>';
}
function _dpRoomMembersHtml_(g){
  var ms = _dpRoomMembers_(g.key);
  return '<div class="dpg-members" style="margin:0 0 10px 8px;padding:8px;border:1px solid var(--border,#e5e7eb);border-radius:8px">' +
    '<div class="dpg-bar" style="margin-bottom:6px"><input type="text" id="dp-add-' + esc(g.key) + '" list="dp-names" placeholder="＋ Gõ tên người để thêm vào phòng" class="dpg-in" style="min-width:200px" onkeydown="if(event.key===\'Enter\'){_dpAddToRoom(\'' + esc(g.key) + '\')}">' +
    '<button class="btn sm" onclick="_dpAddToRoom(\'' + esc(g.key) + '\')">Thêm</button></div>' +
    (ms.length ? '<table class="dash-table"><thead><tr><th>Tên</th><th style="width:170px">Chức vụ</th><th style="width:190px">Chuyển sang phòng</th><th style="width:44px"></th></tr></thead><tbody>' + ms.map(function(m){
      return '<tr><td>' + esc(m.primary) + (m.names.length > 1 ? ' <span style="font-size:11px;color:var(--muted)">+ ' + m.names.slice(1).map(esc).join(', ') + '</span>' : '') + '</td>' +
        '<td><select data-p="' + esc(m.primary) + '" onchange="_dpSetRole(this.dataset.p,this.value);_dpRender()" style="width:160px">' + _dpRoleOpts_(_dpRoleOfGroup_(m)) + '</select></td>' +
        '<td><select data-mv="' + esc(m.primary) + '" onchange="_dpMoveToRoom(this.dataset.mv,this.value)" style="width:180px" title="Chuyển người này sang phòng khác ngay (chức vụ về Thành viên)">' + _dpMoveOpts_(g.key) + '</select></td>' +
        '<td><button class="btn xs danger" data-n="' + esc(m.primary) + '" onclick="_dpRemoveFromRoom(this.dataset.n)" title="Bỏ khỏi phòng">✕</button></td></tr>'; }).join('') + '</tbody></table>'
      : '<div style="font-size:12px;color:var(--muted)">Phòng chưa có ai.</div>') + '</div>';
}
function _dpRoomLabel(i, v){ if (_dp.list[i]){ _dp.list[i].label = v; _dpMarkDirty(); } }
function _dpAddRoom(){ _dp.list.push({ key: 'd' + Date.now(), label: '' }); _dpMarkDirty(); _dpRender(); }
async function _dpDelRoom(i){
  var g = _dp.list[i]; if (!g) return;
  var n = _dpCount(g.key);
  if (n && !(await uiConfirm('Phòng "' + g.label + '" đang có ' + n + ' người. Xóa phòng thì những người này thành "chưa phân phòng". Xóa?'))) return;
  Object.keys(_dp.map).forEach(function(k){ if (_dp.map[k] === g.key) delete _dp.map[k]; });
  _dp.list.splice(i, 1); _dpMarkDirty(); _dpRender();
}
function _dpTeamsHtml(){
  var ts = _dpTeams();
  if (!ts.length) return '<h3>👥 Gán theo team</h3><div class="dpg-banner">Chưa có team nào. Tạo team ở <b>Cài đặt team</b> rồi quay lại đây (hoặc gán từng người ở mục “Từng người”).</div>';
  var dl = '<datalist id="dp-names">' + _dpNames().map(function(n){ return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>';
  var infos = _dpTeamInfos_();
  return '<h3>👥 Team</h3><div class="guide-text" style="font-size:12px;color:var(--muted);margin-bottom:10px">Bấm <b>👥 Thành viên</b> để thêm / bỏ người trong team và chọn <b>Leader</b>. Cột “Gán vào phòng”: chọn phòng cho team thì tất cả thành viên được gán vào phòng đó (chỉnh lại từng người ở mục “Từng người”). Nhớ bấm <b>💾 Lưu phòng</b>.</div>' + dl +
    '<table class="dash-table"><thead><tr><th>Team</th><th style="width:70px">Người</th><th style="width:130px"></th><th style="width:190px">Gán vào phòng</th></tr></thead><tbody>' +
    ts.map(function(t, i){
      var open = !!(_dp.tmOpen || {})[i], all = _dpTeamAll_(t), f = infos[i], where = _dpTeamRoomText_(f), cur = f.key && f.n === f.total ? f.key : '';
      return '<tr><td>' + esc(t.name) + (t.leader ? ' <span style="font-size:11px;color:var(--muted)">· Leader: ' + esc(t.leader) + '</span>' : '') +
        '<div class="dpg-where" style="font-size:12px;color:var(--muted)">Đang ở phòng: ' + (where ? esc(where) : 'chưa gán') + '</div></td><td>' + all.length + '</td>' +
        '<td><button class="btn xs secondary" onclick="_dpToggleTeam(' + i + ')">' + (open ? '▾' : '▸') + ' 👥 Thành viên</button></td>' +
        '<td><select onchange="_dpAssignTeam(' + i + ',this.value)" style="width:180px">' + _dpOpts(cur, '— chọn phòng —') + '</select></td></tr>' +
        (open ? '<tr><td colspan="4">' + _dpTeamMembersHtml_(t, i) + '</td></tr>' : '');
    }).join('') + '</tbody></table>';
}
function _dpTeamMembersHtml_(t, i){
  var all = _dpTeamAll_(t);
  return '<div class="dpg-members" style="padding:8px;border:1px solid var(--border,#e5e7eb);border-radius:8px">' +
    '<div class="dpg-bar" style="margin-bottom:6px"><input type="text" id="dp-tadd-' + i + '" list="dp-names" placeholder="＋ Gõ tên người để thêm vào team" class="dpg-in" style="min-width:200px" onkeydown="if(event.key===\'Enter\'){_dpAddToTeam(' + i + ')}">' +
    '<button class="btn sm" onclick="_dpAddToTeam(' + i + ')">Thêm</button></div>' +
    (all.length ? '<table class="dash-table"><thead><tr><th>Tên</th><th style="width:210px">Vai trò</th><th style="width:44px"></th></tr></thead><tbody>' + all.map(function(n){
      var isL = String(n).toLowerCase() === String(t.leader || '').toLowerCase();
      return '<tr><td>' + esc(n) + '</td><td>' + (isL ? '<b>⭐ Leader</b> <button class="btn xs secondary" data-t="' + i + '" data-n="' + esc(n) + '" onclick="_dpSetTeamLeader(this.dataset.t,\'\')">bỏ leader</button>'
          : 'Thành viên <button class="btn xs secondary" data-t="' + i + '" data-n="' + esc(n) + '" onclick="_dpSetTeamLeader(this.dataset.t,this.dataset.n)">đặt làm leader</button>') + '</td>' +
        '<td><button class="btn xs danger" data-t="' + i + '" data-n="' + esc(n) + '" onclick="_dpRemoveFromTeam(this.dataset.t,this.dataset.n)" title="Bỏ khỏi team">✕</button></td></tr>'; }).join('') + '</tbody></table>'
      : '<div style="font-size:12px;color:var(--muted)">Team chưa có ai.</div>') + '</div>';
}
function _dpTeamDraft_(i){ return _dp.tm && _dp.tm[i] ? _dp.tm[i] : null; }
function _dpTeamTouch_(){ _dp.tmDirty = true; _dpMarkDirty(); _dpRender(); }
function _dpToggleTeam(i){ _dp.tmOpen[i] = !_dp.tmOpen[i]; _dpRender(); }
function _dpAddToTeam(i){
  var t = _dpTeamDraft_(i); if (!t){ toast('Không sửa được team này'); return; }
  var el = document.getElementById('dp-tadd-' + i), v = ((el && el.value) || '').trim(); if (!v) return;
  var low = v.toLowerCase(), hit = _dpNames().filter(function(n){ return n.toLowerCase() === low; })[0];
  if (!hit){ var part = _dpNames().filter(function(n){ return n.toLowerCase().indexOf(low) !== -1; }); if (part.length === 1) hit = part[0]; }
  if (!hit){ toast('Không tìm thấy "' + v + '" — gõ đúng tên người'); return; }
  t.members = t.members || [];
  var have = {}; _dpTeamAll_(t).forEach(function(n){ have[n.toLowerCase()] = 1; });
  _dpGroupOf_(hit).names.forEach(function(a){ if (a && !have[String(a).toLowerCase()]){ t.members.push(a); have[String(a).toLowerCase()] = 1; } });   // thêm cả các tên khác của CÙNG 1 người (như tab Team)
  _dpTeamTouch_();
}
function _dpRemoveFromTeam(i, n){
  var t = _dpTeamDraft_(+i); if (!t) return;
  var als = _dpGroupOf_(n).names.map(function(x){ return String(x).toLowerCase(); });
  if (als.indexOf(String(t.leader || '').toLowerCase()) !== -1) t.leader = '';
  t.members = (t.members || []).filter(function(m){ return als.indexOf(String(m).toLowerCase()) === -1; });
  _dpTeamTouch_();
}
function _dpSetTeamLeader(i, n){
  var t = _dpTeamDraft_(+i); if (!t) return;
  if (!n){ if (t.leader){ t.members = t.members || []; if (t.members.indexOf(t.leader) === -1) t.members.push(t.leader); } t.leader = ''; _dpTeamTouch_(); return; }
  if (t.leader && t.leader !== n && (t.members || []).indexOf(t.leader) === -1){ t.members = t.members || []; t.members.push(t.leader); }   // leader cũ thành thành viên
  t.members = (t.members || []).filter(function(m){ return m !== n; }); t.leader = n;
  _dpTeamTouch_();
}
function _dpAssignTeam(i, key){
  var t = _dpTeams()[i]; if (!t || !key) return;
  var all = _dpTeamAll_(t);
  all.forEach(function(n){ _dpGroupOf_(n).names.forEach(function(x){ _dp.map[x] = key; }); });
  _dpMarkDirty(); _dp.ok = ''; toast('Đã gán ' + all.length + ' người của team "' + t.name + '" — nhớ bấm Lưu phòng');
  _dpRender();   // vẽ lại NGAY: dòng "Team:" của phòng + "Đang ở phòng" của team + số người cập nhật (trước đây không vẽ lại → tưởng chưa gán)
}
// Ghi bản nháp team vào team thật (theo id, không có id thì theo vị trí + tên) rồi đẩy lên máy chủ
function _dpApplyTeams_(){
  if (!_dp.tmDirty || !_dp.tm || typeof teams === 'undefined' || !Array.isArray(teams)) return false;
  var n = 0;
  _dp.tm.forEach(function(d, i){
    var real = null;
    if (d.id) real = teams.filter(function(x){ return x.id === d.id; })[0];
    else if (teams[i] && teams[i].name === d.name) real = teams[i];
    if (!real) return;
    if (JSON.stringify([real.leader || '', real.members || []]) === JSON.stringify([d.leader || '', d.members || []])) return;
    real.leader = d.leader || ''; real.members = (d.members || []).slice(); n++;
    try { if (typeof logAudit === 'function') logAudit('team', '', '', real.name + ': sửa thành viên/leader (Phòng ban)'); } catch (e) {}
  });
  if (n){ try { if (typeof saveLS === 'function') saveLS('ome_teams', teams); } catch (e) {} try { if (typeof pushTeamsToGS === 'function') pushTeamsToGS(); } catch (e) {} }
  return n;
}
function _dpPeopleHtml(){
  return '<h3>🧑‍💼 Từng người</h3>' +
    '<div class="dpg-bar"><input type="text" placeholder="🔍 Tìm tên…" value="' + esc(_dp.q || '') + '" oninput="_dp.q=this.value;_dpPeopleList()" class="dpg-in" style="min-width:140px">' +
    '<input type="text" id="dp-new-name" placeholder="+ Thêm người (kế toán, HR…)" class="dpg-in" style="min-width:150px">' +
    '<select id="dp-filter" onchange="_dpSetFilter(this.value)" style="width:190px" title="Lọc danh sách theo phòng">' + _dpFilterOpts_() + '</select>' +
    '<select id="dp-new-room" style="width:150px">' + _dpOpts('', '— phòng —') + '</select><button class="btn sm" onclick="_dpAddPerson()">Thêm</button></div>' +
    '<div id="dp-people-list">' + _dpPeopleListHtml() + '</div>';
}
function _dpPeopleListHtml(){
  var q = (_dp.q || '').toLowerCase(), f = _dp.f || '';
  var rows = _dpGroups_().filter(function(g){
    if (q && !g.names.some(function(n){ return n.toLowerCase().indexOf(q) !== -1; })) return false;   // gõ tên nào trong nhóm cũng ra đúng người
    var r = _dpRoomOfGroup_(g);
    if (f === '_none') return !r;
    if (f) return r === f;
    return true;
  });
  var head = (f === '_none' ? '<div class=\"dpg-banner\" style=\"margin-bottom:8px\">Đang lọc <b>chưa phân phòng</b>: ' + rows.length + ' người. Chọn phòng ở cột bên phải — người vừa gán vẫn hiện đến khi bạn đổi bộ lọc (để khỏi nhảy dòng), nhớ bấm <b>💾 Lưu phòng</b>.</div>' : '');
  return head + '<div style=\"max-height:calc(var(--vh,1vh)*60);overflow:auto\"><table class=\"dash-table\"><thead><tr><th>Tên</th><th style=\"width:190px\">Phòng</th><th style=\"width:150px\">Chức vụ</th></tr></thead><tbody>' +
    rows.map(function(g){
      var more = g.names.length > 1 ? ' <span style=\"font-size:11px;color:var(--muted)\" title=\"Cùng 1 người — chọn phòng sẽ áp cho tất cả tên này\">+ ' + g.names.slice(1).map(esc).join(', ') + '</span>' : '';
      return '<tr><td>' + esc(g.primary) + more + '</td><td><select data-n=\"' + esc(g.primary) + '\" onchange=\"_dpSetPerson(this.dataset.n,this.value)\" style=\"width:180px\">' + _dpOpts(_dpRoomOfGroup_(g), '— chưa phân phòng —') + '</select></td><td>' + (_dpRoomOfGroup_(g) ? '<select data-p=\"' + esc(g.primary) + '\" onchange=\"_dpSetRole(this.dataset.p,this.value)\" style=\"width:140px\">' + _dpRoleOpts_(_dpRoleOfGroup_(g)) + '</select>' : '') + '</td></tr>'; }).join('') +
    (rows.length ? '' : '<tr><td colspan=\"3\" style=\"text-align:center;color:var(--muted);padding:12px\">Không có tên nào khớp</td></tr>') + '</tbody></table></div>';
}
function _dpFilterOpts_(){
  var gs = _dpGroups_(), none = gs.filter(function(g){ return !_dpRoomOfGroup_(g); }).length, f = _dp.f || '';
  return '<option value=""' + (f === '' ? ' selected' : '') + '>Tất cả (' + gs.length + ')</option>' +
    '<option value="_none"' + (f === '_none' ? ' selected' : '') + '>❓ Chưa phân phòng (' + none + ')</option>' +
    _dp.list.filter(function(g){ return String(g.label || '').trim(); }).map(function(g){
      return '<option value="' + esc(g.key) + '"' + (f === g.key ? ' selected' : '') + '>' + esc(g.label) + ' (' + _dpCount(g.key) + ')</option>'; }).join('');
}
function _dpPeopleList(){ var el = document.getElementById('dp-people-list'); if (el) el.innerHTML = _dpPeopleListHtml(); }
// Cập nhật ĐÚNG ô Chức vụ của 1 người trong danh sách "Từng người" (chức vụ vừa bị xoá/đổi khi chuyển phòng).
function _dpRefreshRoleCell_(n){
  var g = _dpGroupOf_(n), els = document.querySelectorAll('#dp-people-list select[data-n]');
  Array.prototype.forEach.call(els, function(el){
    if (el.dataset.n !== g.primary) return;
    var td = el.parentNode && el.parentNode.parentNode ? el.parentNode.parentNode.lastElementChild : null; if (!td) return;
    td.innerHTML = _dpRoomOfGroup_(g) ? '<select data-p="' + esc(g.primary) + '" onchange="_dpSetRole(this.dataset.p,this.value)" style="width:140px">' + _dpRoleOpts_(_dpRoleOfGroup_(g)) + '</select>' : '';
  });
}
function _dpSetPerson(n, key){
  // Gán phòng cho NGƯỜI = ghi cho MỌI tên của người đó (báo cáo tra theo tên nào cũng ra đúng phòng); bỏ phòng thì xóa ở mọi tên.
  if (key) _dpMoveGroup_(n, key);   // đổi phòng → chức vụ cũ bị xoá (thuộc phòng cũ)
  else _dpGroupOf_(n).names.forEach(function(x){ delete _dp.map[x]; delete _dp.roles[x]; });
  _dpMarkDirty(); if (!key) _dpPeopleList(); else _dpRefreshRoleCell_(n);   // đổi phòng: chỉ cập nhật ô Chức vụ của dòng đó (không vẽ lại cả danh sách → khỏi nhảy dòng khi đang lọc)
}
function _dpAddPerson(){
  var n = ((document.getElementById('dp-new-name') || {}).value || '').trim(), k = (document.getElementById('dp-new-room') || {}).value;
  if (!n || !k){ toast('Nhập tên và chọn phòng'); return; }
  _dp.map[n] = k; _dp.q = ''; _dpMarkDirty(); _dpRender();
}

// ── lưu: kiểm tra → ghi 2 key → ĐỌC LẠI xác nhận ──
async function _dpSave(){
  if (_dp.busy) return;
  _dp.err = '';
  var list = _dp.list.filter(function(g){ return String(g.label || '').trim(); }).map(function(g){ return { key: g.key, label: g.label.trim() }; });
  if (!list.length){ _dp.err = 'Cần ít nhất 1 phòng có tên.'; _dpRender(); return; }
  var seen = {}, dup = '';
  list.forEach(function(g){ var k = g.label.toLowerCase(); if (seen[k]) dup = g.label; seen[k] = true; });
  if (dup){ _dp.err = 'Hai phòng đang trùng tên “' + esc(dup) + '”. Đổi tên một trong hai rồi lưu lại.'; _dpRender(); return; }
  var ok = {}; list.forEach(function(g){ ok[g.key] = true; });
  var map = {}; Object.keys(_dp.map).forEach(function(n){ if (_dp.map[n] && ok[_dp.map[n]]) map[n] = _dp.map[n]; });
  var roles = {}; Object.keys(_dp.roles || {}).forEach(function(n){ var r = _dp.roles[n]; if (map[n] && _DP_RANK[r] !== undefined) roles[n] = r; });   // chỉ giữ chức vụ của người còn trong 1 phòng
  if (!gsUrl){ _dp.err = 'Chưa kết nối Google Apps Script (chưa có link GAS).'; _dpRender(); return; }
  _dp.busy = true; _dpRender();
  var stage = 'ghi danh sách phòng';
  try {
    await _dpPost('deptList', list);
    stage = 'ghi người thuộc từng phòng'; await _dpPost('saleDepts', map);
    stage = 'ghi chức vụ (trưởng phòng / phó phòng / leader)'; await _dpPost('deptRoles', roles);
    stage = 'đọc lại để xác nhận';
    var b1 = _dpParse(await _dpGet('deptList')), b2 = _dpParse(await _dpGet('saleDepts')), b3 = _dpParse(await _dpGet('deptRoles'));
    if (JSON.stringify(b1) !== JSON.stringify(list) || JSON.stringify(_dpSortKeys(b2 || {})) !== JSON.stringify(_dpSortKeys(map)) || JSON.stringify(_dpSortKeys(b3 || {})) !== JSON.stringify(_dpSortKeys(roles)))
      throw new Error('máy chủ báo đã lưu nhưng đọc lại thấy khác. Tải lại trang (Ctrl+F5) rồi kiểm tra lại.');
    var tmN = 0; try { tmN = _dpApplyTeams_() || 0; } catch (eT) { tmN = 0; }   // ghi thành viên/leader team (nháp → team thật) — sau khi phòng đã lưu & xác nhận
    _dp.tmDirty = false;
    DEPT_LIST = list; _dp.list = list.map(function(g){ return { key: g.key, label: g.label }; }); _dp.map = map; _dp.roles = roles; _dp.dirty = false;
    _dp.ok = '✓ Đã lưu và xác nhận trên máy chủ: ' + list.length + ' phòng, ' + Object.keys(map).length + ' người được gán phòng, ' + Object.keys(roles).length + ' người có chức vụ' + (tmN ? ', ' + tmN + ' team đổi thành viên/leader' : '') + '.';
    toast('✓ Đã lưu phòng');
  } catch (e) {
    var msg = esc(e && e.message || String(e));
    _dp.err = 'Lỗi ở bước “' + stage + '”: ' + msg + (stage !== 'ghi danh sách phòng' && stage !== 'đọc lại để xác nhận' ? '<br>Danh sách phòng đã lưu, nhưng việc gán người CHƯA lưu — bấm 💾 Lưu phòng để thử lại.' : '') + '<br><span style="font-size:12px">Bấm 💾 Lưu phòng để thử lại; nếu vẫn lỗi, mở <code>' + esc(gsUrl) + (gsUrl.indexOf('?') > -1 ? '&' : '?') + 'action=count</code> trong tab mới để kiểm tra GAS có phản hồi không.</span>';
    _dp.dirty = true;
  } finally { _dp.busy = false; _dpRender(); }
  if (_dp.ok){ try { if (typeof _ovAfterRoomChange === 'function') _ovAfterRoomChange(); } catch (e2) {} }   // làm mới Tổng quan nền; lỗi ở đây KHÔNG được báo thành lỗi lưu
}

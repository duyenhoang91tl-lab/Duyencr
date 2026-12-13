// ═══════════════════════════════════════════════════════════════════════════════════════
//  THƯ MỤC HỒ SƠ CHUẨN → CÀI ĐẶT TEAM (yêu cầu Duyên 26/11/2026, bước 3/5)
//  Mỗi nhân viên có hồ sơ chuẩn (họ tên + tên Pancake/CRM/Base/POS, nhập ở Hồ sơ nhân viên js/47). Cài đặt Team chỉ ĐỔI CÁCH HIỂN THỊ
//  + TÌM KIẾM theo hồ sơ: chip hiện họ tên chuẩn (rê chuột thấy tên từng hệ thống), ô chọn nhân viên tìm được theo họ tên / mọi tên hệ thống.
//  KHÔNG đổi cách lưu: t.members vẫn là danh sách TÊN như cũ; thêm 1 người thì addTeamMember thêm mọi tên cùng người nhờ _personAliases
//  (đã gồm 'salePersonTags' mà server gộp từ hồ sơ). Dữ liệu Team cũ chạy nguyên.
//  Dữ liệu: GAS action staffNamesList (admin/quản lý/leader; người khác bị từ chối → thư mục rỗng, Team hiện như cũ).
// ═══════════════════════════════════════════════════════════════════════════════════════
(function(){
  var S = { list: [], idx: {}, loaded: false, loading: false, failAt: 0 };
  var SYS = [ ['pancake', '🥞 Pancake'], ['crm', '🏷️ CRM'], ['base', '📦 Base'], ['pos', '🧾 POS'] ];
  function fold(x){ return String(x == null ? '' : x).replace(/\s+/g, ' ').trim().toLowerCase(); }   // cùng cách chuẩn hoá với _normTxt_ ở GAS
  function build(list){
    S.list = Array.isArray(list) ? list : []; S.idx = {};
    S.list.forEach(function(e){
      [e.username, e.accountName, e.fullName].concat(e.all || []).forEach(function(k){ k = fold(k); if (k && !S.idx[k]) S.idx[k] = e; });
    });
  }
  // Trả Promise<boolean> (true = đã có thư mục). Gọi nhiều lần cùng lúc dùng chung 1 yêu cầu.
  function load(force){
    if (S.loading) return S.p || Promise.resolve(false);
    if (S.loaded && !force) return Promise.resolve(true);
    if (!force && S.failAt && Date.now() - S.failAt < 60000) return Promise.resolve(false);
    if (typeof gsUrl === 'undefined' || !gsUrl || typeof _authAccount === 'undefined' || !_authAccount) return Promise.resolve(false);
    S.loading = true;
    S.p = fetch(gsUrl + (gsUrl.indexOf('?') > -1 ? '&' : '?') + 'action=staffNamesList', { redirect: 'follow' })
      .then(function(r){ return r.json(); }).catch(function(){ return null; })
      .then(function(r){
        S.loading = false;
        if (r && r.ok){ build(r.list); S.loaded = true; S.failAt = 0; rerender(); return true; }
        S.failAt = Date.now();   // chưa đủ quyền / lỗi mạng: thử lại sau 1 phút, Team vẫn hiện như cũ
        return false;
      });
    return S.p;
  }
  function rerender(){
    try { if (document.getElementById('team-wrap') && typeof renderTeamTab === 'function') renderTeamTab(); } catch (e) {}
    try { var dp = document.getElementById('dp-page'); if (dp && dp.classList.contains('open') && typeof _dpRender === 'function') _dpRender(); } catch (e) {}   // trang Phòng ban đang mở: vẽ lại để hiện tên Pancake gốc
  }
  // Hồ sơ khớp với 1 nhóm tên (mảng tên của cùng 1 người) — chỉ trả khi hồ sơ có họ tên chuẩn (nếu không thì giữ cách hiện cũ).
  function entryOf(names){
    for (var i = 0; i < (names || []).length; i++){ var e = S.idx[fold(names[i])]; if (e && e.fullName) return e; }
    return null;
  }
  // { display, title } cho chip; null nếu không có hồ sơ chuẩn.
  window._staffChipInfo = function(names){
    load();
    var e = entryOf(names); if (!e) return null;
    var t = ['Hồ sơ: ' + e.fullName + ' (tài khoản ' + e.username + ')'];
    SYS.forEach(function(s){ var a = (e.names && e.names[s[0]]) || []; if (a.length) t.push(s[1] + ': ' + a.join(', ')); });
    var inTeam = (names || []).filter(function(n){ return fold(n) !== fold(e.fullName); });
    if (inTeam.length) t.push('Tên đang tính cho team: ' + inTeam.join(', '));
    return { display: e.fullName, title: t.join('\n') };
  };
  // Chuỗi phụ để ô tìm khớp theo họ tên + mọi tên hệ thống của người có tên này (không dấu/hoa thường do nơi gọi chuẩn hoá).
  window._staffSearchText = function(name){
    load();
    var e = S.idx[fold(name)]; if (!e) return '';
    return [e.fullName].concat(e.all || []).join(' ');
  };
  // Họ tên chuẩn của 1 tên (để ghi cạnh tên trong danh sách chọn); '' nếu chưa có hồ sơ.
  window._staffDisplayOf = function(name){ var e = S.idx[fold(name)]; return (e && e.fullName) || ''; };
  // Tên tài khoản CS chưa từng xuất hiện trong dữ liệu vẫn chọn được vào Team (vd bạn mới chưa có đơn/khách).
  window._staffExtraNames = function(){
    load();
    return S.list.filter(function(e){ return e.role === 'cs' && e.username; }).map(function(e){ return e.username; });
  };
  // Gộp theo NGƯỜI ngay khi có hồ sơ (không chờ Settings 'salePersonTags' đồng bộ về máy): cùng dữ liệu server đã gộp khi lưu hồ sơ, chỉ khác là áp dụng tức thì.
  // Cùng kiểu với js/50 (bọc _personAliases) nên mọi nơi dùng _groupNamesByPerson / addTeamMember / removeTeamMember tự khớp.
  (function(){
    var base = (typeof _personAliases === 'function') ? _personAliases : function(n){ return [n]; };
    _personAliases = function(name){
      var b = base(name) || [name], e = S.idx[fold(name)];
      if (!e || !(e.all && e.all.length)) return b;
      var seen = {}, out = [];
      b.concat([e.username], e.all).forEach(function(n){ var k = fold(n); if (n && !seen[k]){ seen[k] = 1; out.push(n); } });
      return out;
    };
  })();
  // TÊN PANCAKE (tên gốc theo Duyên 26/11) của người có 1 trong các tên này, theo HỒ SƠ CHUẨN; '' nếu hồ sơ chưa nhập tên Pancake.
  window._staffPancakeOf = function(names){
    load();
    for (var i = 0; i < (names || []).length; i++){ var e = S.idx[fold(names[i])]; if (e && e.names && e.names.pancake && e.names.pancake.length) return e.names.pancake[0]; }
    return '';
  };
  window._staffNamesReload = function(){ S.loaded = false; S.failAt = 0; return load(true); };
  window._staffDirList = function(){ return S.list.slice(); };   // cho công cụ gom tên cũ (js/98)
  window._staffDirState = function(){ return { n: S.list.length, loaded: S.loaded }; };   // dùng cho test
  window._staffDirBuild = build;                                                              // dùng cho test
})();

// ═══ TÊN NGẮN NHÂN VIÊN TRONG BÁO CÁO (Duyên yêu cầu 2026-12-11) — CHỈ ĐỔI CHỮ HIỂN THỊ ═══
// Dữ liệu, bộ lọc, khoá bấm xem đơn (data-drill-key) vẫn dùng tên tài khoản gốc. Test: node tools/test-staff-short-names.js
// Người mới: tự lấy TÊN (chữ cuối họ tên trong Hồ sơ nhân viên); trùng tên với người khác thì thêm họ. Chưa có hồ sơ → giữ tên tài khoản.
var _STAFF_SHORT_ = {
  // Team Tâm
  huyenmaii1990: 'Huyền', anhnp1999: 'Phương Anh NG', ninhltk1984: 'Ninh', phuongthao2000: 'Thảo', thuyha88: 'Hà',
  biichnguyen1993: 'Bích', dungnguyen1995: 'Dung', tuoipham1993: 'Tươi', mainguyen97: 'Mai', minhquach1995: 'Minh Quách',
  // Team Duyên
  thuydinh1995: 'Thủy', ninhnga99: 'Ngà', anhtrinh1995: 'Phương Anh TR', thuongbt: 'Thương', ngocnm: 'Ngọc', nguyettta1995: 'Nguyệt'
};
function _staffGiven_(full){ var w = String(full || '').trim().split(/\s+/); return w[w.length - 1] || ''; }
function _staffShort_(name){
  var raw = String(name == null ? '' : name), key = raw.trim().toLowerCase();
  if (!key) return raw;
  var al = (typeof _personAliases === 'function' ? _personAliases(raw) : null) || [];
  var names = [raw].concat(al), i;
  for (i = 0; i < names.length; i++){
    var k = String(names[i]).trim().toLowerCase();
    if (Object.prototype.hasOwnProperty.call(_STAFF_SHORT_, k)) return _STAFF_SHORT_[k];
  }
  var full = (typeof _staffDisplayOf === 'function') ? _staffDisplayOf(raw) : '';
  // _staffExtraNames() cũng kích hoạt tải thư mục hồ sơ nếu chưa có
  var others = (typeof _staffExtraNames === 'function') ? _staffExtraNames() : [];
  if (!full) return raw;
  var given = _staffGiven_(full), g = given.toLowerCase();
  var dup = Object.keys(_STAFF_SHORT_).some(function(u){ return _STAFF_SHORT_[u].toLowerCase() === g; }) ||
    others.some(function(u){
      var f = _staffDisplayOf(u);
      return f && f !== full && _staffGiven_(f).toLowerCase() === g;
    });
  var parts = full.trim().split(/\s+/);
  return (dup && parts.length > 1) ? parts[0] + ' ' + given : given;
}
// ═══ ÁP TÊN NGẮN CHO MỌI MÀN BÁO CÁO (Duyên yêu cầu 2026-12-11) ═══
// Đổi CHỮ ĐÃ VẼ RA trong các khung báo cáo (kể cả báo cáo thêm sau này), không sửa dữ liệu / value / data-* / title.
// Không đụng ô nhập và ô chọn (<option> không có value mà đổi chữ là đổi luôn giá trị). File Excel xuất từ dữ liệu nên giữ tên tài khoản.
var _SHORT_AREAS_ = '#tab-salesreport,#tab-kpipancake,#tab-pancake,#tab-dashboard,#tab-overview,#tab-mktchecklist,#srd-modal,#bd-order-modal';
var _SHORT_SKIP_ = 'select,option,textarea,script,style,[contenteditable="true"]';
var _SHORT_RE_ = new RegExp('(^|[^A-Za-z0-9_.@/])(' + Object.keys(_STAFF_SHORT_).join('|') + ')(?![A-Za-z0-9_@/]|\\.[A-Za-z0-9])', 'gi');
function _shortText_(t){
  var s = String(t || '');
  if (!/[A-Za-z]/.test(s)) return s;
  var out = s.replace(_SHORT_RE_, function(m, pre, u){ return pre + _STAFF_SHORT_[u.toLowerCase()]; });
  if (out !== s) return out;
  // Cả đoạn chữ là đúng 1 tên tài khoản (tên phụ cùng người, hoặc người mới có hồ sơ)
  var one = s.trim();
  if (!/^[A-Za-z0-9._]{3,40}$/.test(one)) return s;
  var v = _staffShort_(one);
  return v === one ? s : s.replace(one, function(){ return v; });
}
function _shortApply_(node){
  if (!node) return;
  var el = node.nodeType === 1 ? node : node.parentElement;
  if (!el || !el.closest) return;
  // phần tử mới bọc cả khung báo cáo (vd tab vừa tạo) → xử lý các khung bên trong
  if (!el.closest(_SHORT_AREAS_)){
    if (node.nodeType === 1) Array.prototype.forEach.call(el.querySelectorAll(_SHORT_AREAS_), _shortApply_);
    return;
  }
  if (el.closest(_SHORT_SKIP_)) return;
  if (node.nodeType === 3){ var v = _shortText_(node.nodeValue); if (v !== node.nodeValue) node.nodeValue = v; return; }
  if (node.nodeType === 1) Array.prototype.forEach.call(node.childNodes, _shortApply_);
}
if (typeof MutationObserver === 'function' && typeof document !== 'undefined' && document.body){
  new MutationObserver(function(list){
    for (var i = 0; i < list.length; i++){
      var added = list[i].addedNodes;
      for (var j = 0; j < added.length; j++){
        try { _shortApply_(added[j]); } catch (e) {}   // lỗi đổi tên không được làm hỏng báo cáo
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
}

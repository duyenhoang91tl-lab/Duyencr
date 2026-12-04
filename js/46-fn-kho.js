// ═══════════════════════════════════════════════════════
//  TỒN KHO (2026-10-12) — CRM thay Pos làm nơi cập nhật tồn thật. Backend: gas_v13.js (khối KHO, docs/crm-kb/07 + 08-kho.md).
//  Menu "📦 Tồn kho" (js/29-sidenav.js, ACTS.kho) mở modal này. Mọi người xem; sửa tồn: nhân viên/leader của kho + admin;
//  thêm/xoá mặt hàng + nhập Excel + lấy theo link đã lưu: leader + admin; tạo/sửa kho + gắn link Drive: admin. SERVER kiểm quyền thật — client chỉ ẩn/hiện nút.
//  Token phiên do bộ bọc fetch (js/06-main-renew-sources.js) tự gắn vào GET/POST.
// ═══════════════════════════════════════════════════════
var _tk = { kho: [], cur: '', items: [], q: '', low: false, shown: 200, busy: false, loaded: false };

function _tkNorm(s){ return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim(); }
function _tkNum(n){ var x = Number(n); return isFinite(x) ? x.toLocaleString('vi-VN') : String(n == null ? '' : n); }
function _tkUser(){ try { return String((typeof _authAccount !== 'undefined' && _authAccount && _authAccount.username) || (typeof currentUser !== 'undefined' && currentUser && currentUser.username) || '').trim().toLowerCase(); } catch(e){ return ''; } }
function _tkIsAdmin(){ try { return (typeof _authAccount !== 'undefined' && _authAccount && _authAccount.role === 'admin') || (typeof _bootstrapAdmin !== 'undefined' && !!_bootstrapAdmin); } catch(e){ return false; } }
// 'admin' | 'leader' | 'staff' | '' — chỉ để ẩn/hiện nút; server kiểm lại.
function _tkLevel(k){
  if (_tkIsAdmin()) return 'admin';
  var u = _tkUser(); if (!u || !k) return '';
  if ((k.leaders || []).indexOf(u) >= 0) return 'leader';
  if ((k.staff || []).indexOf(u) >= 0) return 'staff';
  return '';
}
function _tkCanEdit(k){ return !!_tkLevel(k); }
function _tkCanManage(k){ var l = _tkLevel(k); return l === 'admin' || l === 'leader'; }
function _tkCurKho(){ return _tk.kho.find(function(k){ return k.id === _tk.cur; }) || null; }
function _tkIsLow(it){ return it.minTon != null && Number(it.minTon) > 0 && Number(it.ton) <= Number(it.minTon); }
// Duyên chốt 29/11: tồn 0 (hoặc âm) mà CHƯA đặt mức cảnh báo thì hiện "Hết hàng", không phải "Còn hàng". Có mức cảnh báo và tồn ≤ mức → vẫn là "sắp hết (≤ x)" như cũ.
function _tkIsOut(it){ return !_tkIsLow(it) && it.ton != null && String(it.ton).trim() !== '' && isFinite(Number(it.ton)) && Number(it.ton) <= 0; }

function _tkOn(){
  try { if (typeof gsUrl === 'undefined' || !gsUrl) return false; if (localStorage.getItem('ome_demo_token')) return false; return !!localStorage.getItem('ome_sess_token'); } catch(e){ return false; }
}
function _tkGet(qs){
  var sep = gsUrl.indexOf('?') > -1 ? '&' : '?';
  return fetch(gsUrl + sep + qs, { redirect: 'follow' }).then(function(r){ return r.json(); });
}
function _tkPost(action, body){
  return fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify(Object.assign({ action: action }, body || {})) }).then(function(r){ return r.json(); });
}
function _tkErr(j){ return (j && j.error) ? j.error : 'Lỗi không rõ'; }

// ── Khung modal chính + hộp thoại phụ ──
function _tkEnsure(){
  var ov = document.getElementById('tk-overlay'); if (ov) return ov;
  ov = document.createElement('div'); ov.id = 'tk-overlay'; ov.className = 'tk-overlay';
  ov.innerHTML =
    '<div class="tk-box">' +
      '<div class="tk-head"><b>📦 Tồn kho</b><select id="tk-kho"></select><span class="tk-sp"></span>' +
        '<button type="button" class="btn secondary sm" id="tk-manage" style="display:none">⚙ Quản lý kho</button>' +
        '<button type="button" class="btn secondary sm" id="tk-close">✕</button></div>' +
      '<div class="tk-tools"><input id="tk-q" type="search" placeholder="Tìm mã hoặc tên hàng…" autocomplete="off">' +
        '<label class="tk-chk"><input type="checkbox" id="tk-low"> Sắp hết</label>' +
        '<button type="button" class="btn secondary sm" id="tk-new" style="display:none">＋ Mặt hàng</button>' +
        '<button type="button" class="btn secondary sm" id="tk-imp" style="display:none">📥 Nhập Excel</button>' +
        '<button type="button" class="btn secondary sm" id="tk-link" style="display:none">🔗 Lấy từ link</button>' +
        '<button type="button" class="btn secondary sm" id="tk-exp">📤 Xuất Excel</button>' +
        '<button type="button" class="btn secondary sm" id="tk-hist">📜 Lịch sử</button></div>' +
      '<div class="tk-info" id="tk-info"></div>' +
      '<div class="tk-list" id="tk-list"></div>' +
    '</div>';
  document.body.appendChild(ov);
  var dlg = document.createElement('div'); dlg.id = 'tk-dlg'; dlg.className = 'tk-overlay tk-dlg'; document.body.appendChild(dlg);
  ov.addEventListener('click', function(e){ if (e.target === ov) tkClose(); });
  dlg.addEventListener('click', function(e){ if (e.target === dlg) tkDlgClose(); });
  document.getElementById('tk-close').addEventListener('click', tkClose);
  document.getElementById('tk-kho').addEventListener('change', function(){ _tk.cur = this.value; _tk.shown = 200; tkLoadItems(); });
  document.getElementById('tk-q').addEventListener('input', function(){ _tk.q = this.value; _tk.shown = 200; _tkRenderList(); });
  document.getElementById('tk-low').addEventListener('change', function(){ _tk.low = this.checked; _tk.shown = 200; _tkRenderList(); });
  document.getElementById('tk-new').addEventListener('click', function(){ tkItemDlg(null); });
  document.getElementById('tk-imp').addEventListener('click', tkImportDlg);
  document.getElementById('tk-link').addEventListener('click', tkLinkDlg);
  document.getElementById('tk-hist').addEventListener('click', function(){ tkHistDlg(''); });
  document.getElementById('tk-exp').addEventListener('click', tkExportDlg);
  document.getElementById('tk-manage').addEventListener('click', tkManageDlg);
  document.getElementById('tk-list').addEventListener('click', function(e){
    var more = e.target.closest('[data-tk-more]'); if (more) { _tk.shown += 200; _tkRenderList(); return; }
    var b = e.target.closest('[data-tk-edit]'); if (b) { tkEditDlg(b.getAttribute('data-tk-edit')); return; }
    var h = e.target.closest('[data-tk-hist]'); if (h) tkHistDlg(h.getAttribute('data-tk-hist'));
    var pr = e.target.closest('[data-tk-prio]'); if (pr) tkPrioDlg(pr.getAttribute('data-tk-prio'));
  });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape') { if (document.getElementById('tk-dlg').classList.contains('open')) tkDlgClose(); else tkClose(); } });
  return ov;
}
function tkClose(){ var ov = document.getElementById('tk-overlay'); if (ov) ov.classList.remove('open'); tkDlgClose(); }
function tkDlgClose(){ var d = document.getElementById('tk-dlg'); if (d) { d.classList.remove('open'); d.innerHTML = ''; } }
function _tkDlg(html){ var d = document.getElementById('tk-dlg'); d.innerHTML = '<div class="tk-box tk-sm">' + html + '</div>'; d.classList.add('open'); return d.firstChild; }
function _tkToast(m){ if (typeof toast === 'function') toast(m); else alert(m); }

async function openKhoModal(){
  if (!_tkOn()) { _tkToast('Cần đăng nhập tài khoản thật để dùng Tồn kho'); return; }
  var ov = _tkEnsure(); ov.classList.add('open');
  document.getElementById('tk-list').innerHTML = '<div class="tk-empty">Đang tải…</div>';
  await tkLoadKho();
  tkAutoLink();   // chạy nền
}
// Server tự gắn file kho sản xuất, 1 lần mỗi lần tải trang
var _tkAutoDone = false;
async function tkAutoLink(){
  if (_tkAutoDone) return; _tkAutoDone = true;
  var j; try { j = await _tkPost('tonKhoLinkAuto'); } catch(e){ _tkAutoDone = false; return; }
  if (!j.ok) return;
  if (j.changed) {
    _tk.cur = j.khoId; await tkLoadKho();
    if (!j.error) _tkToast('Đã tự lấy tồn kho');
  }
  var note = j.error || j.warning;
  if (note && (_tkIsAdmin() || !_tk.kho.length)) {
    var box = document.getElementById(_tk.cur ? 'tk-info' : 'tk-list');
    if (box) box.appendChild(Object.assign(document.createElement('div'), { className:'tk-autonote', textContent:'⚠ ' + note }));
  }
}
async function tkLoadKho(keep){
  try {
    var j = await _tkGet('action=khoList');
    var all = (j && j.kho) || [];
    _tk.kho = all.filter(function(k){ return k.active || _tkIsAdmin(); });
  } catch(e){ document.getElementById('tk-list').innerHTML = '<div class="tk-empty">Không tải được danh sách kho.</div>'; return; }
  var sel = document.getElementById('tk-kho');
  sel.innerHTML = _tk.kho.map(function(k){ return '<option value="' + esc(k.id) + '">' + esc(k.name) + (k.active ? '' : ' (ngưng)') + '</option>'; }).join('');
  if (!_tk.kho.some(function(k){ return k.id === _tk.cur; })) _tk.cur = _tk.kho.length ? _tk.kho[0].id : '';
  sel.value = _tk.cur;
  document.getElementById('tk-manage').style.display = _tkIsAdmin() ? '' : 'none';
  if (!_tk.cur) {
    _tk.items = [];
    document.getElementById('tk-info').textContent = '';
    document.getElementById('tk-list').innerHTML = '<div class="tk-empty">' + (_tkIsAdmin() ? 'Chưa có kho nào. Bấm “⚙ Quản lý kho” để tạo kho đầu tiên.' : 'Chưa có kho nào. Nhờ admin tạo kho.') + '</div>';
    _tkRenderTools(); return;
  }
  if (!keep) await tkLoadItems(); else _tkRenderList();
}
async function tkLoadItems(){
  if (!_tk.cur) return;
  var list = document.getElementById('tk-list'); list.innerHTML = '<div class="tk-empty">Đang tải…</div>';
  try {
    var j = await _tkGet('action=tonKho&khoId=' + encodeURIComponent(_tk.cur));
    _tk.items = (j && j.items) || []; _tk.loaded = true;
  } catch(e){ list.innerHTML = '<div class="tk-empty">Không tải được tồn kho.</div>'; return; }
  _tkRenderTools(); _tkRenderList();
}
function _tkRenderTools(){
  var k = _tkCurKho(), m = k && _tkCanManage(k);
  document.getElementById('tk-new').style.display = (m && k.active) ? '' : 'none';
  document.getElementById('tk-imp').style.display = (m && k.active) ? '' : 'none';
  document.getElementById('tk-link').style.display = (m && k.active) ? '' : 'none';
}
function _tkFiltered(){ return _tkFilterItems_(_tk.items); }
function _tkFilterItems_(items){   // cùng bộ lọc (ô tìm + "Sắp hết") dùng cho danh sách và Xuất Excel
  var q = _tkNorm(_tk.q);
  return items.filter(function(it){
    if (_tk.low && !_tkIsLow(it)) return false;
    if (!q) return true;
    return _tkNorm(it.maHang).indexOf(q) >= 0 || _tkNorm(it.tenHang).indexOf(q) >= 0;
  });
}
function _tkRenderList(){
  var k = _tkCurKho(), list = document.getElementById('tk-list'), info = document.getElementById('tk-info');
  if (!k) return;
  var rows = _tkFiltered(), low = _tk.items.filter(_tkIsLow).length, lv = _tkLevel(k);
  var roleTxt = (lv === 'admin' ? 'Bạn là admin' : lv === 'leader' ? 'Bạn là leader kho này' : lv === 'staff' ? 'Bạn là nhân viên kho này' : 'Chỉ xem');
  if (typeof uiStatGrid_ === 'function'){   // R7c-1: số liệu thành thẻ số (ui-kit); tên kho · quyền · ngưng · ghi chú giữ dạng chữ bên dưới
    info.innerHTML = uiStatGrid_([
      { label: 'Mặt hàng', value: _tkNum(_tk.items.length), icon: '📦', tone: 'brand' },
      { label: 'Sắp hết', value: _tkNum(low), tone: low ? 'danger' : 'success', note: low ? '' : 'không có mặt hàng nào' },
      { label: 'Đang hiển thị', value: _tkNum(rows.length), tone: 'neutral', note: rows.length !== _tk.items.length ? 'đang lọc / tìm kiếm' : '' }
    ]) + '<div class="tk-meta">' + esc(k.name) + ' ' + esc(typeof _tkGroupTxt_ === 'function' ? _tkGroupTxt_(k) : '') + ' · ' + roleTxt + (k.active ? '' : ' · <b>Kho đã ngưng hoạt động</b>') + (k.note ? '<br>' + esc(k.note) : '') + '</div>';
  } else {   // dự phòng: js/68 chưa nạp → dòng chữ như cũ
    info.innerHTML = esc(k.name) + ' · ' + _tk.items.length + ' mặt hàng' + (low ? ' · <span class="tk-lowtxt">' + low + ' sắp hết</span>' : '') +
      ' · ' + roleTxt + (k.active ? '' : ' · <b>Kho đã ngưng hoạt động</b>') + (k.note ? '<br>' + esc(k.note) : '');
  }
  if (!rows.length) { list.innerHTML = '<div class="tk-empty">' + (_tk.items.length ? 'Không có mặt hàng khớp.' : 'Kho chưa có mặt hàng. ' + (_tkCanManage(k) ? 'Thêm từng mặt hàng hoặc bấm “📥 Nhập Excel” (file Pos “Tổng hợp tồn kho”).' : '')) + '</div>'; return; }
  var can = _tkCanEdit(k) && k.active;
  var shownRows = rows.slice(0, _tk.shown), moreHtml = (rows.length > _tk.shown ? '<div class="tk-more"><button type="button" class="btn secondary sm" data-tk-more="1">Hiện thêm (' + (rows.length - _tk.shown) + ')</button></div>' : '');
  if (typeof uiChip_ === 'function'){   // R7c-2: BẢNG trên máy tính (mã · tên · tồn · tình trạng · thao tác); CSS tự xếp lại thành dòng trên điện thoại (≤640px). data-tk-edit / data-tk-hist / data-tk-more GIỮ NGUYÊN cho bộ bắt click ở _tkEnsure.
    list.innerHTML = '<table class="dash-table tk-table"><thead><tr><th>Mã hàng</th><th>Tên hàng</th><th class="tk-c-qty">Tồn</th><th>Tình trạng</th><th></th></tr></thead><tbody>' + shownRows.map(function(it){
      var low = _tkIsLow(it), out = _tkIsOut(it);
      return '<tr class="tk-trow' + (low ? ' low' : '') + (out ? ' out' : '') + '"><td class="tk-c-code">' + esc(it.maHang) + '</td><td class="tk-c-name">' + esc(it.tenHang || '—') + '</td>' +
        '<td class="tk-c-qty"><b>' + _tkNum(it.ton) + '</b></td>' +
        '<td class="tk-c-st' + (low || out ? '' : ' tk-c-ok') + '">' + (low ? uiChip_('sắp hết (≤ ' + _tkNum(it.minTon) + ')', { tone: 'danger', dot: true }) : out ? uiChip_('Hết hàng', { tone: 'danger', dot: true }) : uiChip_('Còn hàng', { tone: 'success' })) + '</td>' +
        '<td class="tk-c-act">' + (can ? '<button type="button" class="btn sm" data-tk-edit="' + esc(it.maHang) + '">Sửa</button>' : '') +
        '<button type="button" class="btn secondary sm" data-tk-hist="' + esc(it.maHang) + '" title="Lịch sử">📜</button>' + (_tkCanManage(k) && k.group === 'online' ? '<button type="button" class="btn secondary sm" data-tk-prio="' + esc(it.maHang) + '" title="Thứ tự lấy hàng giữa các kho Online">⚖</button>' : '') + '</td></tr>';
    }).join('') + '</tbody></table>' + moreHtml;
    return;
  }
  list.innerHTML = shownRows.map(function(it){
    return '<div class="tk-row' + (_tkIsLow(it) ? ' low' : '') + '"><div class="tk-main"><div class="tk-code">' + esc(it.maHang) + '</div><div class="tk-name">' + esc(it.tenHang || '—') + '</div></div>' +
      '<div class="tk-qty"><b>' + _tkNum(it.ton) + '</b>' + (_tkIsLow(it) ? '<span class="tk-low">sắp hết (≤ ' + _tkNum(it.minTon) + ')</span>' : _tkIsOut(it) ? '<span class="tk-low">hết hàng</span>' : '') + '</div>' +
      '<div class="tk-act">' + (can ? '<button type="button" class="btn sm" data-tk-edit="' + esc(it.maHang) + '">Sửa</button>' : '') +
      '<button type="button" class="btn secondary sm" data-tk-hist="' + esc(it.maHang) + '" title="Lịch sử">📜</button>' + (_tkCanManage(k) && k.group === 'online' ? '<button type="button" class="btn secondary sm" data-tk-prio="' + esc(it.maHang) + '" title="Thứ tự lấy hàng giữa các kho Online">⚖</button>' : '') + '</div></div>';
  }).join('') + moreHtml;
}
function _tkFind(code){ return _tk.items.find(function(x){ return x.maHang === code; }) || null; }
function _tkReplace(item){ if (!item) return; var i = _tk.items.findIndex(function(x){ return x.maHang === item.maHang; }); if (i >= 0) _tk.items[i] = item; else _tk.items.push(item); }

// ── Sửa tồn / thông tin / xoá 1 mặt hàng ──
function tkEditDlg(code){
  var k = _tkCurKho(), it = _tkFind(code); if (!k || !it) return;
  var mg = _tkCanManage(k);
  var box = _tkDlg('<div class="tk-head"><b>' + esc(it.maHang) + '</b><span class="tk-sp"></span><button type="button" class="btn secondary sm" id="tk-d-x">✕</button></div>' +
    '<div class="tk-form"><div class="tk-muted">' + esc(it.tenHang || '') + ' · hiện có <b>' + _tkNum(it.ton) + '</b> · sửa bởi ' + esc(it.updatedBy || '—') + '</div>' +
    '<label>Cách sửa</label><select id="tk-m"><option value="set">Kiểm kê — đặt đúng số</option><option value="in">Nhập thêm</option><option value="out">Xuất bớt</option></select>' +
    '<label>Số lượng</label><input id="tk-n" type="number" inputmode="decimal" min="0" step="any" placeholder="0">' +
    '<label>Lý do (bắt buộc)</label><input id="tk-w" list="tk-why" placeholder="Kiểm kê / Nhập hàng / Xuất bán…"><datalist id="tk-why"><option value="Kiểm kê"><option value="Nhập hàng"><option value="Xuất bán"><option value="Hàng lỗi / hỏng"><option value="Điều chỉnh sai sót"></datalist>' +
    '<div class="tk-btns"><button type="button" class="btn primary" id="tk-d-ok">Lưu số lượng</button></div>' +
    (mg ? '<hr><label>Tên hàng</label><input id="tk-nm" value="' + esc(it.tenHang || '') + '"><label>Cảnh báo sắp hết khi tồn ≤ (để trống = tắt)</label><input id="tk-mt" type="number" min="0" step="any" value="' + (it.minTon == null ? '' : esc(String(it.minTon))) + '">' +
      '<div class="tk-btns"><button type="button" class="btn" id="tk-d-info">Lưu thông tin</button><button type="button" class="btn danger" id="tk-d-del">Xoá mặt hàng</button></div>' : '') + '</div>');
  box.querySelector('#tk-d-x').onclick = tkDlgClose;
  function lock(on){ box.querySelectorAll('button').forEach(function(b){ b.disabled = on; }); }
  function handle(j){
    if (j && j.ok) { return true; }
    if (j && j.code === 'CONFLICT') { _tkToast('Có người vừa sửa mặt hàng này — đã tải lại số mới'); if (j.current) _tkReplace(j.current); tkDlgClose(); _tkRenderList(); return false; }
    _tkToast(_tkErr(j)); return false;
  }
  box.querySelector('#tk-d-ok').onclick = async function(){
    var m = box.querySelector('#tk-m').value, n = box.querySelector('#tk-n').value, w = box.querySelector('#tk-w').value.trim();
    if (n === '' || !isFinite(Number(n)) || Number(n) < 0) { _tkToast('Nhập số lượng hợp lệ'); return; }
    if (w.length < 2) { _tkToast('Nhập lý do'); return; }
    lock(true);
    try {
      var j = m === 'set' ? await _tkPost('tonKhoSet', { khoId: k.id, maHang: it.maHang, newQty: Number(n), lyDo: w, expectedVer: it.ver })
                          : await _tkPost('tonKhoAdjust', { khoId: k.id, maHang: it.maHang, delta: (m === 'in' ? 1 : -1) * Number(n), lyDo: w });
      if (handle(j)) { _tkReplace(j.item); tkDlgClose(); _tkRenderList(); _tkToast('Đã lưu'); } else lock(false);
    } catch(e){ _tkToast('Lỗi mạng: ' + e.message); lock(false); }
  };
  if (mg) {
    box.querySelector('#tk-d-info').onclick = async function(){
      lock(true);
      try { var j = await _tkPost('tonKhoItemSave', { khoId: k.id, maHang: it.maHang, tenHang: box.querySelector('#tk-nm').value, minTon: box.querySelector('#tk-mt').value });
        if (handle(j)) { _tkReplace(j.item); tkDlgClose(); _tkRenderList(); _tkToast('Đã lưu'); } else lock(false);
      } catch(e){ _tkToast('Lỗi mạng: ' + e.message); lock(false); }
    };
    box.querySelector('#tk-d-del').onclick = async function(){
      var w = box.querySelector('#tk-w').value.trim();
      if (w.length < 2) { _tkToast('Nhập lý do xoá ở ô “Lý do” phía trên'); return; }
      if (!confirm('Xoá mặt hàng ' + it.maHang + ' khỏi kho? (Lịch sử vẫn giữ)')) return;
      lock(true);
      try { var j = await _tkPost('tonKhoItemDelete', { khoId: k.id, maHang: it.maHang, lyDo: w, expectedVer: it.ver });
        if (handle(j)) { _tk.items = _tk.items.filter(function(x){ return x.maHang !== it.maHang; }); tkDlgClose(); _tkRenderList(); _tkToast('Đã xoá'); } else lock(false);
      } catch(e){ _tkToast('Lỗi mạng: ' + e.message); lock(false); }
    };
  }
}
// ── Thêm mặt hàng mới ──
function tkItemDlg(){
  var k = _tkCurKho(); if (!k) return;
  var box = _tkDlg('<div class="tk-head"><b>＋ Mặt hàng mới — ' + esc(k.name) + '</b><span class="tk-sp"></span><button type="button" class="btn secondary sm" id="tk-d-x">✕</button></div>' +
    '<div class="tk-form"><label>Mã hàng</label><input id="tk-c"><label>Tên hàng</label><input id="tk-nm"><label>Tồn ban đầu</label><input id="tk-n" type="number" min="0" step="any" value="0">' +
    '<label>Cảnh báo sắp hết khi tồn ≤ (để trống = tắt)</label><input id="tk-mt" type="number" min="0" step="any">' +
    '<div class="tk-btns"><button type="button" class="btn primary" id="tk-d-ok">Thêm</button></div></div>');
  box.querySelector('#tk-d-x').onclick = tkDlgClose;
  box.querySelector('#tk-d-ok').onclick = async function(){
    var c = box.querySelector('#tk-c').value.trim(); if (!c) { _tkToast('Nhập mã hàng'); return; }
    if (_tkFind(c) || _tk.items.some(function(x){ return String(x.maHang).toUpperCase() === c.toUpperCase(); })) { _tkToast('Mã này đã có trong kho'); return; }
    this.disabled = true;
    try { var j = await _tkPost('tonKhoItemSave', { khoId: k.id, maHang: c, tenHang: box.querySelector('#tk-nm').value, ton: box.querySelector('#tk-n').value, minTon: box.querySelector('#tk-mt').value, lyDo: 'Thêm mặt hàng' });
      if (j && j.ok) { _tkReplace(j.item); tkDlgClose(); _tkRenderList(); _tkToast('Đã thêm'); } else { _tkToast(_tkErr(j)); this.disabled = false; }
    } catch(e){ _tkToast('Lỗi mạng: ' + e.message); this.disabled = false; }
  };
}
// ── Nhập Excel Pos "Tổng hợp tồn kho" (Tên kho | Mã hàng | Tên hàng | Cuối kỳ) ──
function _tkParseSheet(rows){
  var h = -1, cMa = -1, cTen = -1, cTon = -1, cKho = -1;
  for (var i = 0; i < Math.min(rows.length, 30) && h < 0; i++) {
    var r = rows[i] || [], ma = -1, ton = -1, ten = -1, kho = -1;
    for (var c = 0; c < r.length; c++) {
      var t = _tkNorm(r[c]);
      if (/^ma (hang|sp|san pham|hang hoa)$|^ma$/.test(t)) ma = c;
      else if (/^ten (hang|san pham|hang hoa)$/.test(t)) ten = c;
      else if (/cuoi ky|^ton cuoi|^ton kho$|^ton$|^so luong$/.test(t)) ton = ton < 0 ? c : ton;
      else if (/^ten kho$|^kho$/.test(t)) kho = c;
    }
    if (ma >= 0 && ton >= 0) { h = i; cMa = ma; cTen = ten; cTon = ton; cKho = kho; }
  }
  if (h < 0) return { error: 'Không thấy dòng tiêu đề có “Mã hàng” và “Cuối kỳ”. Dùng đúng file Pos “Tổng hợp tồn kho”.' };
  var items = [], khos = {}, blank = 0;
  for (var j = h + 1; j < rows.length; j++) {
    var row = rows[j] || [], code = String(row[cMa] == null ? '' : row[cMa]).trim();
    if (!code || /^(tong|cong|total)\b/i.test(_tkNorm(code))) continue;
    if (cKho >= 0 && row[cKho]) khos[String(row[cKho]).trim()] = true;
    var q = row[cTon];
    if (q == null || String(q).trim() === '') { q = 0; blank++; }   // Duyên chốt 29/11: ô "Cuối kỳ" trống = tồn 0 (cùng quy tắc _tkLinkParse_ ở server)
    items.push({ maHang: code, tenHang: cTen >= 0 ? String(row[cTen] == null ? '' : row[cTen]).trim() : '', ton: q });
  }
  return { items: items, khos: Object.keys(khos), blank: blank };
}
async function tkImportDlg(){
  var k = _tkCurKho(); if (!k) return;
  var parsed = null;
  var box = _tkDlg('<div class="tk-head"><b>📥 Nhập Excel — ' + esc(k.name) + '</b><span class="tk-sp"></span><button type="button" class="btn secondary sm" id="tk-d-x">✕</button></div>' +
    '<div class="tk-form"><div class="tk-muted">File Excel xuất từ Pos (Tổng hợp tồn kho): cột Tên kho, Mã hàng, Tên hàng, Cuối kỳ. Mỗi kho nhập 1 file.</div>' +
    '<input id="tk-f" type="file" accept=".xlsx,.xls"><div id="tk-prev" class="tk-muted"></div>' +
    '<label>Cách nhập</label><select id="tk-mode"><option value="set">Đặt số đúng theo file (kiểm kê / nhập đầu kỳ)</option><option value="add">Cộng thêm vào số hiện có (nhập hàng)</option></select>' +
    '<label>Lý do</label><input id="tk-w" value="Nhập đầu kỳ từ file Pos">' +
    '<div class="tk-btns"><button type="button" class="btn primary" id="tk-d-ok" disabled>Nhập vào kho</button></div><div id="tk-res" class="tk-muted"></div></div>');
  box.querySelector('#tk-d-x').onclick = tkDlgClose;
  box.querySelector('#tk-f').onchange = async function(){
    var f = this.files && this.files[0], prev = box.querySelector('#tk-prev'); parsed = null; box.querySelector('#tk-d-ok').disabled = true;
    if (!f) return;
    if (typeof XLSX === 'undefined') { prev.textContent = 'Thư viện Excel chưa tải xong, đợi vài giây rồi chọn lại file.'; return; }
    try {
      var wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }), ws = wb.Sheets[wb.SheetNames[0]];
      var p = _tkParseSheet(XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }));
      if (p.error) { prev.textContent = p.error; return; }
      if (!p.items.length) { prev.textContent = 'File không có dòng hàng nào.'; return; }
      parsed = p;
      var warn = (p.khos.length && !(p.khos.length === 1 && _tkNorm(p.khos[0]) === _tkNorm(k.name))) ? '<br><b style="color:var(--red,#d93025)">⚠ Tên kho trong file: ' + esc(p.khos.slice(0, 4).join(', ')) + ' — khác kho đang chọn “' + esc(k.name) + '”. Kiểm tra lại trước khi nhập.</b>' : '';
      prev.innerHTML = 'Đọc được <b>' + p.items.length + '</b> dòng hàng. Mẫu: ' + p.items.slice(0, 3).map(function(x){ return esc(x.maHang) + ' = ' + esc(String(x.ton)); }).join('; ') +
        (p.blank ? '<br>' + p.blank + ' dòng để trống cột tồn → tính là <b>0</b>.' + (p.blank * 2 > p.items.length ? ' <b style="color:var(--red,#d93025)">⚠ Quá nửa số dòng bị trống — kiểm tra file đã điền xong chưa.</b>' : '') : '') + warn;
      box.querySelector('#tk-d-ok').disabled = false;
    } catch(e){ prev.textContent = 'Không đọc được file: ' + e.message; }
  };
  box.querySelector('#tk-d-ok').onclick = async function(){
    if (!parsed) return;
    var mode = box.querySelector('#tk-mode').value, why = box.querySelector('#tk-w').value.trim() || 'Nhập Excel', btn = this, res = box.querySelector('#tk-res');
    if (!(await uiConfirm('Nhập ' + parsed.items.length + ' dòng vào kho “' + k.name + '” (' + (mode === 'set' ? 'đặt số đúng theo file' : 'cộng thêm') + ')?'))) return;
    btn.disabled = true; var tot = { created: 0, updated: 0, unchanged: 0, skipped: [] };
    try {
      for (var i = 0; i < parsed.items.length; i += 2000) {
        res.textContent = 'Đang nhập… ' + Math.min(i + 2000, parsed.items.length) + '/' + parsed.items.length;
        var j = await _tkPost('tonKhoImport', { khoId: k.id, items: parsed.items.slice(i, i + 2000), mode: mode, lyDo: why });
        if (!j || !j.ok) { res.innerHTML = '<b>Dừng ở dòng ' + (i + 1) + ':</b> ' + esc(_tkErr(j)) + ' (các dòng trước đó đã nhập)'; btn.disabled = false; await tkLoadItems(); return; }
        tot.created += j.created || 0; tot.updated += j.updated || 0; tot.unchanged += j.unchanged || 0; tot.skipped = tot.skipped.concat(j.skipped || []);
      }
      res.innerHTML = '✅ Mới ' + tot.created + ' · cập nhật ' + tot.updated + ' · không đổi ' + tot.unchanged + (tot.skipped.length ? ' · <b>bỏ qua ' + tot.skipped.length + '</b>: ' + tot.skipped.slice(0, 5).map(function(s){ return esc((s.maHang || 'dòng ' + s.n) + ' (' + s.reason + ')'); }).join(', ') : '');
      await tkLoadItems();
    } catch(e){ res.textContent = 'Lỗi mạng: ' + e.message; btn.disabled = false; }
  };
}
// ── Lấy tồn thẳng từ link Drive (Duyên 29/11): server đọc file, ô trống = 0, đặt số ĐÚNG theo file; tự cập nhật chỉ ghi khi file đổi. Action tonKhoLink. ──
function _tkWhen_(iso){ var d = new Date(iso); return iso && !isNaN(d.getTime()) ? d.toLocaleString('vi-VN') : ''; }
function _tkLinkResultText_(r){
  if (!r) return '';
  return _tkNum(r.total) + ' mã · mới ' + _tkNum(r.created) + ' · cập nhật ' + _tkNum(r.updated) + ' · không đổi ' + _tkNum(r.unchanged) + ' · ' + _tkNum(r.blank) + ' ô trống tính 0' +
    (r.skipped ? ' · bỏ qua ' + _tkNum(r.skipped) : '') + (r.notInFile ? ' · ' + _tkNum(r.notInFile) + ' mã không có trong file (giữ nguyên)' : '');
}
function _tkLinkStatusHtml_(info){
  if (!info || !info.link) return 'Kho này chưa gắn link.';
  var by = info.by === 'he-thong' ? 'tự động' : info.by;
  return 'Tự cập nhật: <b>' + (info.auto ? 'đang BẬT (kiểm tra mỗi giờ)' : 'đang tắt') + '</b>' +
    (info.at ? '<br>Lần lấy gần nhất: ' + esc(_tkWhen_(info.at)) + (by ? ' (' + esc(by) + ')' : '') + ' — ' + esc(_tkLinkResultText_(info.result)) : '') +
    (info.checkedAt && info.checkedAt !== info.at ? '<br>Kiểm tra file gần nhất: ' + esc(_tkWhen_(info.checkedAt)) : '') +
    (info.error ? '<br><b style="color:var(--red,#d93025)">⚠ ' + esc(info.error) + '</b>' : '');
}
function _tkLinkPreviewHtml_(j){
  var p = j.preview || {};
  var h = 'File có <b>' + _tkNum(p.total) + '</b> mã (' + _tkNum(p.blank) + ' ô trống tính 0). Mã mới ' + _tkNum(p.created) + ' · đổi số ' + _tkNum(p.changed) + (p.toZero ? ' (' + _tkNum(p.toZero) + ' mã về 0)' : '') +
    ' · giữ nguyên ' + _tkNum(p.unchanged) + (p.invalid ? ' · không đọc được / trùng ' + _tkNum(p.invalid) : '') + (p.notInFile ? ' · ' + _tkNum(p.notInFile) + ' mã trong kho không có trong file (giữ nguyên)' : '');
  if ((p.samples || []).length) h += '<br>Ví dụ đổi: ' + p.samples.map(function(x){ return esc(x.maHang) + ' ' + _tkNum(x.before) + ' → ' + _tkNum(x.after); }).join('; ');
  if (j.blocked) h += '<br><b style="color:var(--red,#d93025)">⚠ ' + esc(j.blocked) + '</b>';
  return h;
}
async function tkLinkDlg(){
  var k = _tkCurKho(); if (!k) return;
  var admin = _tkIsAdmin();
  var box = _tkDlg('<div class="tk-head"><b>🔗 Lấy từ link — ' + esc(k.name) + '</b><span class="tk-sp"></span><button type="button" class="btn secondary sm" id="tk-d-x">✕</button></div>' +
    '<div class="tk-form"><div class="tk-muted">File “Tổng hợp tồn kho” trên Google Drive (.xlsx hoặc Google Sheet). Số tồn trong CRM được đặt <b>đúng theo file</b>, ô “Cuối kỳ” trống = 0.</div>' +
    (admin ? '<label>Link file</label><input id="tk-url" type="url" placeholder="https://docs.google.com/spreadsheets/d/…" autocomplete="off">' +
      '<label class="tk-chk"><input type="checkbox" id="tk-auto" checked> Tự cập nhật khi file thay đổi (kiểm tra mỗi giờ)</label>' : '<div class="tk-muted">Chỉ admin gắn hoặc đổi link.</div>') +
    '<div id="tk-lstat" class="tk-muted">Đang tải…</div><div id="tk-prev" class="tk-muted"></div>' +
    '<div class="tk-btns"><button type="button" class="btn" id="tk-d-prev" disabled>Xem trước</button><button type="button" class="btn primary" id="tk-d-ok" disabled>Lấy số tồn</button>' +
    (admin ? '<button type="button" class="btn secondary" id="tk-d-off" style="display:none">Tắt tự cập nhật</button>' : '') + '</div><div id="tk-res" class="tk-muted"></div></div>');
  var q = function(id){ return box.querySelector('#' + id); };
  var url = q('tk-url'), auto = q('tk-auto'), stat = q('tk-lstat'), prev = q('tk-prev'), res = q('tk-res'), bPrev = q('tk-d-prev'), bOk = q('tk-d-ok'), bOff = q('tk-d-off');
  var info = null;
  q('tk-d-x').onclick = tkDlgClose;
  function body(op){ var b = { khoId: k.id, op: op }; if (url) b.link = url.value.trim(); if (auto) b.auto = auto.checked; return b; }
  function show(i){ info = i || {}; stat.innerHTML = _tkLinkStatusHtml_(info); if (bOff) bOff.style.display = info.auto ? '' : 'none'; }
  async function call(op){
    try { return await _tkPost('tonKhoLink', body(op)); } catch(e){ return { error: 'Lỗi mạng: ' + e.message }; }
  }
  if (url) url.oninput = function(){ bOk.disabled = true; prev.textContent = ''; res.textContent = ''; };
  bPrev.onclick = async function(){
    bPrev.disabled = true; bOk.disabled = true; res.textContent = ''; prev.textContent = 'Đang đọc file…';
    var asked = url ? url.value : '';
    var j = await call('preview'); bPrev.disabled = false;
    if (url && url.value !== asked) { prev.textContent = ''; return; }
    if (!j || !j.ok) { prev.textContent = _tkErr(j); return; }
    prev.innerHTML = _tkLinkPreviewHtml_(j); bOk.disabled = !!j.blocked;
  };
  bOk.onclick = async function(){
    if (!(await uiConfirm('Đặt số tồn kho “' + k.name + '” đúng theo file? Số đã sửa / trừ trong CRM của các mã có trong file sẽ bị ghi đè.'))) return;
    bOk.disabled = true; bPrev.disabled = true; res.textContent = 'Đang cập nhật…';
    var j = await call('sync'); bPrev.disabled = false;
    if (!j || !j.ok) { res.textContent = _tkErr(j); bOk.disabled = false; return; }
    prev.textContent = ''; show(j.info);
    res.innerHTML = '✅ Đã cập nhật: ' + esc(_tkLinkResultText_(j.result)) + (j.warning ? '<br><b style="color:var(--red,#d93025)">⚠ ' + esc(j.warning) + '</b>' : '');
    await tkLoadItems();
  };
  if (bOff) bOff.onclick = async function(){
    bOff.disabled = true; var j = await call('off'); bOff.disabled = false;
    if (!j || !j.ok) { res.textContent = _tkErr(j); return; }
    show(j.info); if (auto) auto.checked = false; res.textContent = 'Đã tắt tự cập nhật.';
  };
  var first = await call('info');
  if (!first || !first.ok) { stat.textContent = _tkErr(first); return; }
  show(first.info);
  if (url && !url.value) url.value = info.link || '';
  if (auto) auto.checked = info.link ? !!info.auto : true;
  bPrev.disabled = !(admin || info.link);
}
// ── Xuất Excel (R7c-4, Duyên chốt 15/11: đủ cột Mã · Tên · Tồn · Tình trạng; xuất kho đang xem HOẶC mọi kho; vẫn áp bộ lọc tìm/sắp hết như màn hình) ──
var TK_EXPORT_HEAD = ['Kho', 'Mã hàng', 'Tên hàng', 'Tồn', 'Tình trạng'];
function _tkExportRows_(khoName, items){   // thuần: items ĐÃ lọc → các dòng Excel (không gồm tiêu đề)
  return items.map(function(it){
    var low = _tkIsLow(it);
    return [khoName, it.maHang, it.tenHang || '', isFinite(Number(it.ton)) ? Number(it.ton) : it.ton, low ? 'Sắp hết (≤ ' + _tkNum(it.minTon) + ')' : _tkIsOut(it) ? 'Hết hàng' : 'Còn hàng'];
  });
}
function _tkExportName_(scope, khoName, d){
  var ymd = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  var nm = scope === 'all' ? 'TatCaKho' : String(khoName || 'Kho').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Kho';
  return 'TonKho_' + nm + '_' + ymd + '.xlsx';
}
function _tkFilterNote_(){ var p = []; if (String(_tk.q || '').trim()) p.push('tìm “' + esc(_tk.q.trim()) + '”'); if (_tk.low) p.push('chỉ sắp hết'); return p.length ? 'Đang lọc: ' + p.join(', ') + '.' : 'Không lọc — xuất toàn bộ mặt hàng.'; }
function tkExportDlg(){
  var k = _tkCurKho(); if (!k) { _tkToast('Chưa có kho để xuất'); return; }
  var n = _tkFiltered().length;
  var box = _tkDlg('<div class="tk-head"><b>📤 Xuất Excel tồn kho</b><span class="tk-sp"></span><button type="button" class="btn secondary sm" id="tk-d-x">✕</button></div>' +
    '<div class="tk-form"><div class="tk-muted">Cột: Kho · Mã hàng · Tên hàng · Tồn · Tình trạng. ' + _tkFilterNote_() + '</div>' +
    '<div class="tk-btns"><button type="button" class="btn primary" id="tk-x-cur">Kho đang xem — ' + esc(k.name) + ' (' + n + ' dòng)</button></div>' +
    (_tk.kho.length > 1 ? '<div class="tk-btns"><button type="button" class="btn" id="tk-x-all">Mọi kho (' + _tk.kho.length + ' kho)</button></div>' : '') +
    '<div id="tk-res" class="tk-muted"></div></div>');
  box.querySelector('#tk-d-x').onclick = tkDlgClose;
  async function go(scope, btn){
    if (typeof XLSX === 'undefined') { box.querySelector('#tk-res').textContent = 'Thư viện Excel chưa tải xong, đợi vài giây rồi bấm lại.'; return; }
    var res = box.querySelector('#tk-res');
    box.querySelectorAll('button').forEach(function(b){ b.disabled = true; });
    try {
      var rows = [];
      if (scope === 'cur') rows = _tkExportRows_(k.name, _tkFiltered());
      else for (var i = 0; i < _tk.kho.length; i++) {
        var kk = _tk.kho[i]; res.textContent = 'Đang tải ' + (i + 1) + '/' + _tk.kho.length + ' — ' + kk.name + '…';
        var j = await _tkGet('action=tonKho&khoId=' + encodeURIComponent(kk.id));
        if (!j || j.ok === false || j.error) throw new Error(kk.name + ': ' + _tkErr(j));
        rows = rows.concat(_tkExportRows_(kk.name, _tkFilterItems_((j && j.items) || [])));
      }
      if (!rows.length) { res.textContent = 'Không có mặt hàng nào khớp bộ lọc để xuất.'; box.querySelectorAll('button').forEach(function(b){ b.disabled = false; }); return; }
      var ws = XLSX.utils.aoa_to_sheet([TK_EXPORT_HEAD].concat(rows)); ws['!cols'] = [{ wch: 22 }, { wch: 16 }, { wch: 40 }, { wch: 10 }, { wch: 18 }];
      var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, scope === 'all' ? 'Tất cả kho' : 'Tồn kho');
      XLSX.writeFile(wb, _tkExportName_(scope, k.name, new Date()));
      tkDlgClose(); _tkToast('Đã xuất ' + rows.length + ' dòng');
    } catch(e){ res.textContent = 'Không xuất được: ' + e.message; box.querySelectorAll('button').forEach(function(b){ b.disabled = false; }); }
  }
  box.querySelector('#tk-x-cur').onclick = function(){ return go('cur', this); };
  var all = box.querySelector('#tk-x-all'); if (all) all.onclick = function(){ return go('all', this); };
}
// ── Nhóm kho + thứ tự ưu tiên lấy hàng theo sản phẩm (Duyên 4/12) ──
var _TK_KINDS_ = { thanhpham: 'Kho Thành phẩm', sanxuat: 'Kho Sản xuất', nvl: 'Kho Nguyên vật liệu', ncc: 'Kho Nhà cung cấp', baohanh: 'Kho Bảo hành', khac: 'Khác' };
function _tkKindOpts_(cur){ return '<option value="">— chọn —</option>' + Object.keys(_TK_KINDS_).map(function(v){ return '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + _TK_KINDS_[v] + '</option>'; }).join(''); }
function _tkGroupTxt_(k){ return k.group === 'quay' ? '· Kho Quầy' : k.group === 'online' ? '· Kho Online' + (k.kind && _TK_KINDS_[k.kind] ? ' / ' + _TK_KINDS_[k.kind] : '') : ''; }
// Thuần: các Kho Online (đang hoạt động) xếp theo thứ tự đã lưu của SP (kho chưa xếp nằm cuối) → [{id,name,on,ton,pos}]. ton=null nếu kho không có mã này.
function _tkPrioRows_(onlineKho, saved, stock){
  var order = [], seen = {};
  (saved || []).concat(onlineKho.map(function(k){ return k.id; })).forEach(function(id){ if (!seen[id] && onlineKho.some(function(k){ return k.id === id; })) { seen[id] = 1; order.push(id); } });
  var on = {}; (saved || []).forEach(function(id){ on[id] = 1; });
  return order.map(function(id, i){ var k = onlineKho.filter(function(x){ return x.id === id; })[0]; return { id: id, name: k.name, kind: k.kind || '', on: !!on[id], ton: stock && stock[id] != null ? stock[id] : null, pos: i }; });
}
async function tkPrioDlg(code){
  var online = _tk.kho.filter(function(k){ return k.active && k.group === 'online'; });
  var box = _tkDlg('<div class="tk-head"><b>⚖ Thứ tự lấy hàng — ' + esc(code) + '</b><span class="tk-sp"></span><button type="button" class="btn secondary sm" id="tk-d-x">✕</button></div><div class="tk-form" id="tk-pr"><div class="tk-empty">Đang tải…</div></div>');
  box.querySelector('#tk-d-x').onclick = tkDlgClose;
  var el = box.querySelector('#tk-pr'), saved = [], stock = {};
  try {
    var u = await _tkGet('action=khoUuTien'); saved = ((u && u.map) || {})[String(code).toUpperCase()] || [];
    await Promise.all(online.map(function(k){ return _tkGet('action=tonKho&khoId=' + encodeURIComponent(k.id)).then(function(j){ var f = ((j && j.items) || []).filter(function(x){ return String(x.maHang).toUpperCase() === String(code).toUpperCase(); })[0]; if (f) stock[k.id] = Number(f.ton); }); }));
  } catch(e){ el.innerHTML = '<div class="tk-empty">Không tải được dữ liệu kho.</div>'; return; }
  var rows = _tkPrioRows_(online, saved, stock);
  function draw(){
    el.innerHTML = '<div class="tk-muted">Tick các kho được lấy hàng cho mã này, xếp theo thứ tự ưu tiên (trên = lấy trước). Hết kho trên thì tự lấy kho dưới. Không tick kho nào = dùng thứ tự chung.</div>' + rows.map(function(r, i){
      return '<div class="tk-row"><div class="tk-main"><label class="tk-pick"><input type="checkbox" data-i="' + i + '"' + (r.on ? ' checked' : '') + '> <b>' + (r.on ? (rows.slice(0, i + 1).filter(function(x){ return x.on; }).length + '. ') : '') + esc(r.name) + '</b> <span class="tk-muted">' + esc(_TK_KINDS_[r.kind] || '') + '</span></label></div>' +
        '<div class="tk-qty"><b>' + (r.ton == null ? '—' : _tkNum(r.ton)) + '</b><span class="tk-muted">tồn</span></div>' +
        '<div class="tk-act"><button type="button" class="btn secondary sm" data-up="' + i + '"' + (i ? '' : ' disabled') + '>▲</button><button type="button" class="btn secondary sm" data-dn="' + i + '"' + (i < rows.length - 1 ? '' : ' disabled') + '>▼</button></div></div>';
    }).join('') + '<div class="tk-btns"><button type="button" class="btn primary" id="tk-pr-save">Lưu thứ tự</button></div>';
    el.querySelectorAll('input[data-i]').forEach(function(c){ c.onchange = function(){ rows[+c.getAttribute('data-i')].on = c.checked; draw(); }; });
    el.querySelectorAll('button[data-up]').forEach(function(b){ b.onclick = function(){ var i = +b.getAttribute('data-up'); rows.splice(i - 1, 0, rows.splice(i, 1)[0]); draw(); }; });
    el.querySelectorAll('button[data-dn]').forEach(function(b){ b.onclick = function(){ var i = +b.getAttribute('data-dn'); rows.splice(i + 1, 0, rows.splice(i, 1)[0]); draw(); }; });
    el.querySelector('#tk-pr-save').onclick = async function(){
      this.disabled = true;
      try { var j = await _tkPost('khoUuTienSave', { maHang: code, order: rows.filter(function(r){ return r.on; }).map(function(r){ return r.id; }) });
        if (j && j.ok) { _tkToast('Đã lưu thứ tự lấy hàng'); tkDlgClose(); } else { _tkToast(_tkErr(j)); this.disabled = false; }
      } catch(e){ _tkToast('Lỗi mạng: ' + e.message); this.disabled = false; }
    };
  }
  draw();
}
// ── Lịch sử ──
async function tkHistDlg(code){
  var k = _tkCurKho(); if (!k) return;
  var box = _tkDlg('<div class="tk-head"><b>📜 Lịch sử' + (code ? ' — ' + esc(code) : '') + '</b><span class="tk-sp"></span><button type="button" class="btn secondary sm" id="tk-d-x">✕</button></div><div class="tk-list" id="tk-h"><div class="tk-empty">Đang tải…</div></div>');
  box.querySelector('#tk-d-x').onclick = tkDlgClose;
  try {
    var j = await _tkGet('action=tonKhoLog&khoId=' + encodeURIComponent(k.id) + (code ? '&maHang=' + encodeURIComponent(code) : '') + '&limit=100');
    var lg = (j && j.log) || [], el = box.querySelector('#tk-h'); if (!el) return;
    var LB = { kiem_ke: 'Kiểm kê', nhap: 'Nhập', xuat: 'Xuất', tao: 'Thêm mới', import: 'Nhập Excel', xoa: 'Xoá' };
    var LT = { kiem_ke: 'info', nhap: 'success', xuat: 'warning', tao: 'brand', import: 'brand', xoa: 'danger' };   // R7c-3: chip loại thay đổi (có js/68); thiếu → chữ xám như cũ
    el.innerHTML = lg.length ? lg.map(function(x){
      var d = x.delta; var ds = d == null ? '' : (d > 0 ? '+' : '') + _tkNum(d);
      return '<div class="tk-row"><div class="tk-main"><div class="tk-code">' + esc(x.maHang) + ' ' + (typeof uiChip_ === 'function' ? uiChip_(LB[x.loai] || x.loai, { tone: LT[x.loai] || 'neutral' }) : '<span class="tk-muted">' + esc(LB[x.loai] || x.loai) + '</span>') + '</div><div class="tk-name">' + esc(x.lyDo || '') + '</div><div class="tk-muted">' + esc(x.user) + ' · ' + esc(new Date(x.ts).toLocaleString('vi-VN')) + '</div></div>' +
        '<div class="tk-qty"><b>' + esc(ds) + '</b><span class="tk-muted">' + (x.before == null ? '' : _tkNum(x.before) + ' → ') + (x.after == null ? '' : _tkNum(x.after)) + '</span></div></div>';
    }).join('') : '<div class="tk-empty">Chưa có thay đổi nào.</div>';
  } catch(e){ var el2 = box.querySelector('#tk-h'); if (el2) el2.innerHTML = '<div class="tk-empty">Không tải được lịch sử.</div>'; }
}
// ── Admin: tạo / sửa kho, gán leader + nhân viên ──
function tkManageDlg(){
  if (!_tkIsAdmin()) return;
  var box = _tkDlg('<div class="tk-head"><b>⚙ Quản lý kho</b><span class="tk-sp"></span><button type="button" class="btn secondary sm" id="tk-d-x">✕</button></div><div class="tk-form" id="tk-mg"></div>');
  box.querySelector('#tk-d-x').onclick = tkDlgClose;
  _tkManageList(box);
}
function _tkManageList(box){
  var el = box.querySelector('#tk-mg');
  el.innerHTML = _tk.kho.map(function(k){ return '<div class="tk-row"><div class="tk-main"><div class="tk-code">' + esc(k.name) + (k.active ? '' : ' <span class="tk-muted">(ngưng)</span>') + ' <span class="tk-muted">' + esc(_tkGroupTxt_(k)) + '</span></div><div class="tk-muted">Leader: ' + esc((k.leaders || []).join(', ') || '—') + ' · NV: ' + esc((k.staff || []).join(', ') || '—') + '</div></div><div class="tk-act"><button type="button" class="btn sm" data-id="' + esc(k.id) + '">Sửa</button></div></div>'; }).join('') +
    '<div class="tk-btns"><button type="button" class="btn primary" id="tk-newkho">＋ Tạo kho mới</button></div>';
  el.querySelectorAll('button[data-id]').forEach(function(b){ b.onclick = function(){ _tkKhoForm(box, b.getAttribute('data-id')); }; });
  el.querySelector('#tk-newkho').onclick = function(){ _tkKhoForm(box, ''); };
}
function _tkKhoForm(box, id){
  var k = id ? _tk.kho.find(function(x){ return x.id === id; }) : { name: '', note: '', active: true, leaders: [], staff: [], group: '', kind: '' };
  var accs = (typeof accounts !== 'undefined' && Array.isArray(accounts) ? accounts : []).filter(function(a){ return a && a.username && a.role !== 'demo'; });
  var pick = function(kind, arr){ return accs.map(function(a){ var u = String(a.username).toLowerCase(); return '<label class="tk-pick"><input type="checkbox" data-' + kind + '="' + esc(u) + '"' + (arr.indexOf(u) >= 0 ? ' checked' : '') + '> ' + esc(a.name || a.username) + ' <span class="tk-muted">' + esc(u) + '</span></label>'; }).join(''); };
  var el = box.querySelector('#tk-mg');
  el.innerHTML = '<label>Tên kho</label><input id="tk-kn" value="' + esc(k.name) + '"><label>Ghi chú</label><input id="tk-kt" value="' + esc(k.note || '') + '">' +
    '<label class="tk-chk"><input type="checkbox" id="tk-ka"' + (k.active ? ' checked' : '') + '> Đang hoạt động</label>' +
    '<label>Nhóm kho</label><select id="tk-kg"><option value="">— chưa phân nhóm —</option><option value="quay"' + (k.group === 'quay' ? ' selected' : '') + '>Kho Quầy</option><option value="online"' + (k.group === 'online' ? ' selected' : '') + '>Kho Online (kho tổng — gồm các kho con)</option></select>' +
    '<div id="tk-kkw"><label>Loại kho con (chỉ Kho Online)</label><select id="tk-kk">' + _tkKindOpts_(k.kind) + '</select></div>' +
    '<label>Leader (thêm/xoá mặt hàng, nhập Excel, sửa tồn)</label><div class="tk-picks">' + (pick('lead', k.leaders || []) || '<div class="tk-muted">Chưa có danh sách tài khoản.</div>') + '</div>' +
    '<label>Nhân viên (sửa tồn: kiểm kê / nhập / xuất)</label><div class="tk-picks">' + pick('staff', k.staff || []) + '</div>' +
    '<div class="tk-btns"><button type="button" class="btn secondary" id="tk-kback">← Quay lại</button><button type="button" class="btn primary" id="tk-ksave">Lưu kho</button></div>';
  var kg = el.querySelector('#tk-kg'), kw = el.querySelector('#tk-kkw'), syncKg = function(){ kw.style.display = kg.value === 'online' ? '' : 'none'; }; kg.onchange = syncKg; syncKg();
  el.querySelector('#tk-kback').onclick = function(){ _tkManageList(box); };
  el.querySelector('#tk-ksave').onclick = async function(){
    var name = el.querySelector('#tk-kn').value.trim(); if (!name) { _tkToast('Nhập tên kho'); return; }
    var leaders = [].slice.call(el.querySelectorAll('input[data-lead]:checked')).map(function(c){ return c.getAttribute('data-lead'); });
    var staff = [].slice.call(el.querySelectorAll('input[data-staff]:checked')).map(function(c){ return c.getAttribute('data-staff'); }).filter(function(u){ return leaders.indexOf(u) < 0; });
    this.disabled = true;
    try { var j = await _tkPost('khoSave', { kho: { id: id || undefined, name: name, note: el.querySelector('#tk-kt').value, active: el.querySelector('#tk-ka').checked, group: el.querySelector('#tk-kg').value, kind: el.querySelector('#tk-kg').value === 'online' ? el.querySelector('#tk-kk').value : '', leaders: leaders, staff: staff } });
      if (j && j.ok) { _tkToast('Đã lưu kho'); if (!id && j.kho) _tk.cur = j.kho.id; await tkLoadKho(); _tkManageList(box); } else { _tkToast(_tkErr(j)); this.disabled = false; }
    } catch(e){ _tkToast('Lỗi mạng: ' + e.message); this.disabled = false; }
  };
}

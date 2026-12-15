// js/110-pos-orders.js — "Đơn POS trực tiếp": danh sách đơn giống trên Pancake POS, đọc THẲNG API POS qua action GAS posOrdersList (chỉ đọc, chỉ admin).
// Khác mục "Đơn POS (chỉ xem)" trong tab Đơn hàng (js/99): mục đó đọc sheet "dữ liệu đơn" đã export; màn này đọc đơn đang có trên POS lúc bấm.
// NẠP KHI CẦN (module "posorders", docs/crm-kb/15): chỉ tải khi admin bấm mục menu. Gỡ = xoá thẻ text/lazy trong index.html + act:posorders + stub ở js/29 + file này. Test: tools/test-pos-orders-ui.js
var _pol = { page: 1, status: '', from: '', to: '', search: '', sort: 'inserted_at_desc', data: null, loading: false, err: '', open: '', seq: 0 };
var _POL_STATUS = [['', 'Tất cả'], [0, 'Mới'], [17, 'Chờ xác nhận'], [11, 'Nhập lại hàng'], [20, 'Đã mua'], [1, 'Đã xác nhận'], [12, 'Chờ in'], [13, 'Đã in'], [8, 'Đóng gói'], [9, 'Chờ lấy hàng'], [2, 'Đã gửi'], [3, 'Đã nhận'], [16, 'Đã thu tiền'], [4, 'Đang hoàn'], [15, 'Hoàn một phần'], [5, 'Đã hoàn'], [6, 'Hủy đơn'], [7, 'Mới xoá']];
function _polEsc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function _polVnd(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '-' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; }
// Màu trạng thái: chờ xử lý (cam) · đang đi (xanh dương) · xong (xanh lá) · hoàn/hủy (đỏ).
function _polTone(st) {
  st = Number(st);
  if (st === 3 || st === 16) return 'ok';
  if (st === 4 || st === 5 || st === 6 || st === 7 || st === 15) return 'bad';
  if (st === 0 || st === 17 || st === 11) return 'wait';
  return 'move';
}
function _polPill(o) { return '<span class="pol-st pol-' + _polTone(o.status) + '">' + _polEsc(o.statusText) + '</span>'; }
function _polItemsShort(items) {
  var l = items || [];
  var h = l.slice(0, 2).map(function (i) { return '<div>' + _polEsc(i.name || i.code || '(không tên)') + ' <b>×' + _polEsc(i.qty) + '</b>' + (i.gift ? ' (tặng)' : '') + '</div>'; }).join('');
  if (l.length > 2) h += '<div class="pol-sub">và ' + (l.length - 2) + ' sản phẩm nữa</div>';
  return h;
}
function _polDetailHtml(o, hasProfile) {
  var kv = function (k, v) { return v ? '<div><span class="pol-sub">' + k + ':</span> ' + _polEsc(v) + '</div>' : ''; };
  var items = (o.items || []).map(function (i) { return '<tr><td>' + _polEsc(i.name) + (i.gift ? ' (tặng)' : '') + '<div class="pol-sub">' + _polEsc(i.code) + '</div></td><td class="pol-n">' + _polEsc(i.qty) + '</td><td class="pol-n">' + _polVnd(i.price) + '</td></tr>'; }).join('');
  return '<div class="pol-detail"><div><table class="pol-items"><tr><th>Sản phẩm</th><th class="pol-n">SL</th><th class="pol-n">Giá niêm yết</th></tr>' + items + '</table></div>' +
    '<div>' + kv('Địa chỉ', o.address) + kv('Tiền hàng', _polVnd(o.total)) + kv('Giảm giá', o.discount ? _polVnd(o.discount) : '') + kv('Phí ship', o.ship ? _polVnd(o.ship) : '') +
    kv('Cần thu', _polVnd(o.due)) + kv('Đã trả trước', o.prepaid ? _polVnd(o.prepaid) : '') + kv('COD', _polVnd(o.cod)) + '</div>' +
    '<div>' + kv('Người tạo', o.creator) + kv('Sale', o.seller) + kv('Chăm sóc', o.care) + kv('Marketer', o.marketer) + kv('Đơn vị vận chuyển', o.carrier) + kv('Mã vận đơn', o.tracking) + kv('Trạng thái vận chuyển', o.shipStatus) +
    kv('Ghi chú', o.note) + kv('Ghi chú in', o.notePrint) + kv('Cập nhật lúc', o.updated) +
    (hasProfile ? '<button class="btn sm" data-pol="profile" data-phone="' + _polEsc(o.phone) + '">👤 Mở hồ sơ khách</button>' : '') + '</div></div>';
}
function _polRowHtml(o, open, hasProfile) {
  return '<div class="pol-row' + (open ? ' pol-on' : '') + '"><div class="pol-line" role="button" tabindex="0" aria-expanded="' + !!open + '" data-pol="open" data-id="' + _polEsc(o.id) + '">' +
    '<div><b>' + _polEsc(o.id) + '</b><div class="pol-sub">' + _polEsc(o.created) + '</div></div>' +
    '<div>' + _polEsc(o.name || '(chưa có tên)') + '<div class="pol-sub">' + _polEsc(o.phone) + '</div></div>' +
    '<div>' + _polItemsShort(o.items) + '</div>' +
    '<div class="pol-money"><b>' + _polVnd(o.due) + '</b><div class="pol-sub">COD ' + _polVnd(o.cod) + '</div></div>' +
    '<div>' + _polPill(o) + (o.tracking ? '<div class="pol-sub">' + _polEsc(o.tracking) + '</div>' : '') + '</div>' +
    '<div>' + _polEsc(o.source) + '<div class="pol-sub">' + _polEsc((o.tags || []).join(', ')) + '</div></div>' +
    '<div>' + _polEsc(o.seller || o.creator) + '<div class="pol-sub">' + _polEsc(o.marketer) + '</div></div>' +
    '</div>' + (open ? _polDetailHtml(o, hasProfile) : '') + '</div>';
}
function _polHasProfile(phone) {
  try { var p = typeof normPhone === 'function' ? normPhone(phone) : phone; return !!(p && typeof customerMap !== 'undefined' && customerMap[p] && typeof openDp === 'function'); } catch (e) { return false; }
}
function _polListHtml() {
  if (_pol.err) return '<div class="pol-msg pol-errmsg">' + _polEsc(_pol.err) + ' <button class="btn sm" data-pol="reload">Thử lại</button></div>';
  if (_pol.loading) return '<div class="pol-msg">Đang tải đơn từ POS…</div>';
  var d = _pol.data; if (!d) return '';
  if (!d.orders.length) return '<div class="pol-msg">Không có đơn nào khớp bộ lọc. Thử bỏ bớt ngày, trạng thái hoặc từ khoá.</div>';
  var head = '<div class="pol-head"><div>Mã đơn</div><div>Khách hàng</div><div>Sản phẩm</div><div class="pol-money">Cần thu</div><div>Trạng thái</div><div>Nguồn, thẻ</div><div>Sale, MKT</div></div>';
  var rows = d.orders.map(function (o) { return _polRowHtml(o, _pol.open === o.id, _polHasProfile(o.phone)); }).join('');
  var pages = Math.max(1, d.totalPages || 1);
  return head + rows + '<div class="pol-pager"><button class="btn sm" data-pol="prev"' + (d.page <= 1 ? ' disabled' : '') + '>Trang trước</button><span>Trang ' + d.page + '/' + pages + ' · ' + d.total + ' đơn</span><button class="btn sm" data-pol="next"' + (d.page >= pages ? ' disabled' : '') + '>Trang sau</button></div>';
}
var _POL_CSS = '.pol{padding:14px 18px}.pol h2{font-size:18px;margin:0 0 2px}.pol-sub{font-size:12px;color:var(--muted)}' +
  '.pol-chips{display:flex;gap:6px;overflow-x:auto;padding:10px 0}.pol-chips button{flex:none}' +
  '.pol-head,.pol-line{display:grid;grid-template-columns:1fr 1.2fr 2fr 1fr 1fr 1.1fr .9fr;gap:10px;padding:9px 12px;align-items:start}' +
  '.pol-head{font-size:12px;font-weight:600;color:var(--muted);border-bottom:1px solid var(--border-md)}.pol-line{cursor:pointer;font-size:13px;overflow-wrap:anywhere}.pol-line>div{min-width:0}' +
  '.pol-row{background:var(--surface);border-bottom:1px solid var(--border)}.pol-on{background:var(--surface2)}.pol-money{text-align:right}' +
  '.pol-st{display:inline-block;padding:1px 8px;border-radius:999px;font-size:12px;font-weight:600}.pol-ok{background:var(--green-bg);color:var(--green)}.pol-bad{background:var(--red-bg);color:var(--red)}.pol-wait{background:var(--tn-bg);color:var(--tn)}.pol-move{background:var(--tt-bg);color:var(--tt)}' +
  '.pol-detail{display:grid;grid-template-columns:1.6fr 1fr 1fr;gap:16px;padding:4px 12px 14px;font-size:13px;overflow-wrap:anywhere}.pol-items{width:100%;border-collapse:collapse}.pol-items td,.pol-items th{padding:4px 6px;border-bottom:1px solid var(--border);text-align:left;vertical-align:top}.pol-items .pol-n{text-align:right;white-space:nowrap}' +
  '.pol-msg{padding:28px 12px;text-align:center;color:var(--muted)}.pol-errmsg{color:var(--red)}.pol-pager{display:flex;gap:12px;justify-content:center;align-items:center;padding:14px 0;font-size:13px}' +
  '@media(max-width:768px){.pol{padding:10px}.pol-head{display:none}.pol-line{grid-template-columns:1fr auto;gap:4px 10px}.pol-line>div:nth-child(3){grid-column:1/-1}.pol-line>div:nth-child(6),.pol-line>div:nth-child(7){font-size:12px}.pol-row{border:1px solid var(--border);border-radius:var(--r);margin-bottom:8px}.pol-detail{grid-template-columns:1fr}}';
function _polShellHtml() {
  var chips = _POL_STATUS.map(function (s) { return '<button class="btn sm' + (String(_pol.status) === String(s[0]) ? ' primary' : '') + '" data-pol="status" data-v="' + s[0] + '">' + s[1] + '</button>'; }).join('');
  var sorts = [['inserted_at_desc', 'Mới tạo trước'], ['inserted_at_asc', 'Cũ trước'], ['last_updated_order_desc', 'Mới cập nhật'], ['order_valuation_desc', 'Giá trị cao'], ['order_valuation_asc', 'Giá trị thấp']]
    .map(function (s) { return '<option value="' + s[0] + '"' + (_pol.sort === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('');
  return '<style>' + _POL_CSS + '</style><div class="pol"><h2>🛒 Đơn POS trực tiếp</h2><div class="pol-sub">Đơn đang có trên Pancake POS, chỉ xem. Bấm một đơn để xem chi tiết.</div>' +
    '<div class="pol-chips">' + chips + '</div>' +
    '<div class="ml-bar"><input id="pol-q" class="ml-q" placeholder="Tìm SĐT, tên khách, ghi chú…" value="' + _polEsc(_pol.search) + '"><button class="btn sm primary" data-pol="find">Tìm</button>' +
    '<span class="pol-sub">Từ</span><input type="date" id="pol-from" class="ml-q" style="max-width:150px;flex:none" value="' + _polEsc(_pol.from) + '"><span class="pol-sub">đến</span><input type="date" id="pol-to" class="ml-q" style="max-width:150px;flex:none" value="' + _polEsc(_pol.to) + '">' +
    '<select id="pol-sort" class="ml-q" style="max-width:160px;flex:none">' + sorts + '</select><button class="btn sm" data-pol="reload">↻ Làm mới</button></div>' +
    '<div id="pol-list">' + _polListHtml() + '</div></div>';
}
function _polRenderList() { var l = document.getElementById('pol-list'); if (l) l.innerHTML = _polListHtml(); }
async function _polLoad() {
  var seq = ++_pol.seq; _pol.loading = true; _pol.err = ''; _polRenderList();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('Chưa cấu hình địa chỉ GAS.');
    var tok = ''; try { tok = localStorage.getItem('ome_sess_token') || ''; } catch (e) {}
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'posOrdersList', token: tok, page: _pol.page, status: _pol.status, from: _pol.from, to: _pol.to, search: _pol.search, sort: _pol.sort }) });
    var d = await r.json();
    if (seq !== _pol.seq) return;   // bộ lọc đã đổi trong lúc chờ → bỏ kết quả cũ
    if (d && d.code === 'AUTH') throw new Error('Phiên đăng nhập hết hạn — đăng nhập lại rồi thử lại.');
    if (d && d.code === 'FORBIDDEN') throw new Error('Chỉ admin mới xem được đơn POS trực tiếp.');
    if (!d || !d.ok || !Array.isArray(d.orders)) throw new Error((d && d.error) || 'Không tải được đơn từ POS.');
    _pol.data = d;
  } catch (e) { if (seq !== _pol.seq) return; _pol.data = null; _pol.err = String(e && e.message || e); }
  _pol.loading = false; _polRenderList();
}
// Đổi bộ lọc → về trang 1 rồi tải lại.
function _polApply(patch) { Object.assign(_pol, { page: 1, open: '' }, patch); _polLoad(); }
function _polReadInputs() {
  var v = function (id) { var e = document.getElementById(id); return e ? e.value : ''; };
  return { search: v('pol-q').trim(), from: v('pol-from'), to: v('pol-to'), sort: v('pol-sort') || 'inserted_at_desc' };
}
function _polOnClick(ev) {
  var el = ev.target.closest ? ev.target.closest('[data-pol]') : null; if (!el) return;
  var a = el.getAttribute('data-pol');
  if (a === 'status') { var s = el.getAttribute('data-v'); _polApply(Object.assign(_polReadInputs(), { status: s === '' ? '' : Number(s) })); _polRender(); }
  else if (a === 'find') _polApply(_polReadInputs());
  else if (a === 'reload') { _polLoad(); }
  else if (a === 'prev' || a === 'next') { _pol.page = Math.max(1, _pol.page + (a === 'next' ? 1 : -1)); _pol.open = ''; _polLoad(); }
  else if (a === 'open') { var id = el.getAttribute('data-id'); _pol.open = _pol.open === id ? '' : id; _polRenderList(); }
  else if (a === 'profile') { var p = el.getAttribute('data-phone'); openDp(typeof normPhone === 'function' ? normPhone(p) : p); }
}
function _polRender() {
  var w = document.getElementById('xt-wrap-posorders'); if (!w) return;
  if (!w._polBound) {
    w._polBound = true;
    w.addEventListener('click', _polOnClick);
    w.addEventListener('change', function (e) { if (/^pol-(from|to|sort)$/.test(e.target.id)) _polApply(_polReadInputs()); });
    w.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.id === 'pol-q') _polApply(_polReadInputs());
      else if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute('data-pol') === 'open') { e.preventDefault(); _polOnClick(e); }
    });
  }
  w.innerHTML = _polShellHtml();
}
// Mục menu chỉ hiện cho admin (js/29). Bấm mục → polOpen_ tạo tab rồi chuyển tới. Đổi sang tài khoản khác thì gỡ tab + xoá đơn đang giữ trên máy.
function _polIsAdmin() {
  try { return !!((typeof _authAccount !== 'undefined' && _authAccount && _authAccount.role === 'admin') || (typeof _bootstrapAdmin !== 'undefined' && _bootstrapAdmin)); } catch (e) { return false; }
}
function polOpen_() {
  if (!_polIsAdmin() || typeof registerExtraTab !== 'function') return;
  if (!_EXTRA_TABS.posorders) registerExtraTab('posorders', '🛒 Đơn POS trực tiếp', function () { _polRender(); if (!_pol.data && !_pol.loading) _polLoad(); });
  switchTab('posorders', document.querySelector('[data-bar-id="posorders"]') || document.createElement('div'));
}
function _polCleanup() {
  if (_polIsAdmin() || typeof _EXTRA_TABS === 'undefined' || !_EXTRA_TABS.posorders) return;
  delete _EXTRA_TABS.posorders;
  _pol.data = null; _pol.open = ''; _pol.search = ''; _pol.seq++; _pol.loading = false;
  ['v9tab-posorders', 'tab-posorders'].forEach(function (id) { var e = document.getElementById(id); if (e) e.remove(); });
}
if (typeof setInterval === 'function') setInterval(_polCleanup, 3000);

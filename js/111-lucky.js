// js/111-lucky.js — tab "🎁 Mã bốc thăm" (B4a): sale nhập SĐT + ngày + số mã → GAS luckyCreate sinh mã `T12-xxxxxx` (trạng thái "chờ", chỉ kích hoạt khi có đơn POS) → Copy câu gửi khách.
// NẠP KHI CẦN (module "lucky"): chỉ tải khi bấm mục menu (không tính vào ngân sách JS 900 KB). Gỡ = xoá thẻ text/lazy trong index.html + act:lucky + stub ở js/29 + file này. Test: tools/test-lucky-ui.js
// Kế hoạch/đặc tả: docs/KE-HOACH-MA-BOC-THAM.md (mục 7, 11 thắng nếu lệch). Danh sách theo dõi + cài đặt = B4b (file khác / mục thêm sau).
var _lk = { phone: '', name: '', date: '', n: 3, busy: false, err: '', res: null, copied: false };
function _lkEsc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function _lkToday() { return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10); }   // ngày giờ Việt Nam
function _lkIsAdmin() { try { return !!((typeof _authAccount !== 'undefined' && _authAccount && _authAccount.role === 'admin') || (typeof _bootstrapAdmin !== 'undefined' && _bootstrapAdmin)); } catch (e) { return false; } }
function _lkLoggedIn() { try { return !!((typeof _authAccount !== 'undefined' && _authAccount) || (typeof _bootstrapAdmin !== 'undefined' && _bootstrapAdmin)); } catch (e) { return false; } }
function _lkFmtDate(ymd) { var m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(ymd || ''); }
// Thông báo lỗi dễ hiểu theo mã lỗi của server (không hiện lỗi kỹ thuật thô).
function _lkErrText(d, date) {
  var c = d && d.code;
  if (c === 'DUP') return 'Khách này đã có ' + ((d.existing || []).length || 'mã') + ' mã bốc thăm cho ngày ' + _lkFmtDate(date) + ' (' + (d.existing || []).join(', ') + '). Không tạo thêm để tránh gửi trùng cho khách' + (_lkIsAdmin() ? ' — admin có thể bấm "Tạo thêm lô".' : '; cần tạo thêm thì nhờ admin.');
  if (c === 'PHONE') return 'SĐT chưa đúng. Nhập đủ 10 số (hoặc dạng 84…).';
  if (c === 'DATE') return 'Ngày chưa hợp lệ.';
  if (c === 'N') return 'Số mã phải từ 1 đến 5.';
  if (c === 'AUTH') return 'Phiên đăng nhập hết hạn — đăng nhập lại rồi thử lại.';
  if (c === 'BUSY') return 'Hệ thống đang bận, thử lại sau ít giây.';
  return (d && d.error) ? 'Không tạo được mã: ' + d.error : 'Không tạo được mã. Thử lại sau.';
}
function _lkResHtml() {
  if (_lk.err) return '<div class="lk-msg lk-err">' + _lkEsc(_lk.err) + (_lk.dup && _lkIsAdmin() ? ' <button class="btn sm" data-lk="force">Tạo thêm lô</button>' : '') + '</div>';
  if (_lk.busy) return '<div class="lk-msg">Đang tạo mã…</div>';
  var r = _lk.res; if (!r) return '';
  var codes = (r.codes || []).map(function (c, i) { return '<div class="lk-code"><span class="lk-i">' + (i + 1) + '</span><b>' + _lkEsc(c) + '</b></div>'; }).join('');
  return '<div class="lk-ok"><div class="lk-sub">Đã tạo ' + (r.codes || []).length + ' mã (trạng thái chờ — tự kích hoạt khi đơn lên POS):</div>' + codes +
    '<pre class="lk-text" id="lk-text">' + _lkEsc(r.text) + '</pre>' +
    '<button class="btn primary" data-lk="copy">' + (_lk.copied ? '✓ Đã copy' : '📋 Copy câu gửi khách') + '</button></div>';
}
var _LK_CSS = '.lk{padding:14px 18px;max-width:980px}.lk-form{max-width:560px}.lk h2{font-size:18px;margin:0 0 2px}.lk-sub{font-size:12px;color:var(--muted);margin:4px 0}' +
  '.lk-f{display:grid;gap:10px;margin:12px 0}.lk-f label{display:grid;gap:3px;font-size:13px;font-weight:600}.lk-f input,.lk-f select{padding:8px 10px;font-size:15px;font-weight:400}' +
  '.lk-code{display:flex;gap:10px;align-items:center;padding:6px 10px;margin:4px 0;background:var(--surface2);border-radius:8px;font-size:16px}.lk-i{color:var(--muted);font-size:12px;min-width:16px}' +
  '.lk-text{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--surface);border:1px solid var(--border-md);border-radius:8px;padding:10px;font:inherit;font-size:14px;margin:10px 0}' +
  '.lk-msg{padding:12px;border-radius:8px;background:var(--surface2);font-size:14px}.lk-err{background:var(--red-bg);color:var(--red)}' +
  '.lk-list{margin-top:22px}.lk-list h3{font-size:16px;margin:0 0 6px}.lk-fb{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin:8px 0}.lk-fb label{display:grid;gap:2px;font-size:12px;font-weight:600}.lk-fb input,.lk-fb select{padding:6px 8px;font-size:14px;font-weight:400}' +
  '.lk-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.lk-chip{padding:3px 10px;border-radius:12px;font-size:12px;font-weight:600}' +
  '.lk-tw{overflow-x:auto}.lk-t{border-collapse:collapse;width:100%;font-size:13px}.lk-t th,.lk-t td{padding:6px 8px;border-bottom:1px solid var(--border-md);text-align:left;white-space:nowrap}' +
  '.lk-st-active{background:#e6f6ea;color:#15693a}.lk-st-cho{background:#fff6d6;color:#7a5b00}.lk-st-huy{background:#ececec;color:#666}.lk-st-trung{background:#e3eeff;color:#1d4f9c}' +
  '.lk-adm{margin-top:18px;padding:12px;border:1px solid var(--border-md);border-radius:8px;max-width:560px}.lk-adm h3{font-size:15px;margin:0 0 6px}@media(max-width:768px){.lk{padding:10px}}';
function _lkShellHtml() {
  var opts = [1, 2, 3, 4, 5].map(function (i) { return '<option value="' + i + '"' + (Number(_lk.n) === i ? ' selected' : '') + '>' + i + ' mã</option>'; }).join('');
  return '<style>' + _LK_CSS + '</style><div class="lk"><h2>🎁 Mã bốc thăm</h2><div class="lk-sub">Nhập SĐT khách + ngày + số mã → tạo mã gửi khách. Mã chỉ có hiệu lực (active) khi khách có đơn trên POS.</div>' +
    '<div class="lk-form"><div class="lk-f"><label>SĐT khách<input id="lk-phone" type="tel" inputmode="tel" autocomplete="off" placeholder="09xxxxxxxx" value="' + _lkEsc(_lk.phone) + '"></label>' +
    '<label>Tên khách (không bắt buộc)<input id="lk-name" autocomplete="off" value="' + _lkEsc(_lk.name) + '"></label>' +
    '<label>Ngày lên đơn<input id="lk-date" type="date" value="' + _lkEsc(_lk.date || _lkToday()) + '"></label>' +
    '<label>Số mã<select id="lk-n">' + opts + '</select></label>' +
    '<button class="btn primary" data-lk="create"' + (_lk.busy ? ' disabled' : '') + '>Tạo mã</button></div>' +
    '<div id="lk-res">' + _lkResHtml() + '</div></div>' + _lkListShellHtml() + '<div id="lk-admin"></div></div>';
}
function _lkRenderRes() { var e = document.getElementById('lk-res'); if (e) e.innerHTML = _lkResHtml(); var b = document.querySelector ? document.querySelector('[data-lk="create"]') : null; if (b) b.disabled = !!_lk.busy; }
function _lkReadInputs() {
  var v = function (id) { var e = document.getElementById(id); return e ? e.value : ''; };
  _lk.phone = v('lk-phone').trim(); _lk.name = v('lk-name').trim(); _lk.date = v('lk-date') || _lkToday(); _lk.n = Number(v('lk-n')) || 3;
}
async function _lkCreate(force) {
  if (_lk.busy) return;   // chặn bấm 2 lần liên tiếp
  _lkReadInputs(); _lk.err = ''; _lk.dup = false; _lk.res = null; _lk.copied = false;
  if (!/^\+?[\d\s.\-()]{9,}$/.test(_lk.phone) || _lk.phone.replace(/\D/g, '').length < 9) { _lk.err = _lkErrText({ code: 'PHONE' }); _lkRenderRes(); return; }
  if (!(_lk.n >= 1 && _lk.n <= 5)) { _lk.err = _lkErrText({ code: 'N' }); _lkRenderRes(); return; }
  _lk.busy = true; _lkRenderRes();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('Chưa cấu hình địa chỉ GAS.');
    var tok = ''; try { tok = localStorage.getItem('ome_sess_token') || ''; } catch (e) {}
    var body = { action: 'luckyCreate', token: tok, phone: _lk.phone, date: _lk.date, n: _lk.n, name: _lk.name }; if (force === true) body.force = true;
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify(body) });
    var d = await r.json();
    if (d && d.ok && Array.isArray(d.codes) && d.codes.length) _lk.res = d;
    else { _lk.err = _lkErrText(d || {}, _lk.date); _lk.dup = !!(d && d.code === 'DUP'); }
  } catch (e) { _lk.err = 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại (chưa chắc đã tạo được mã — xem lại danh sách trước khi tạo lần nữa).'; }
  _lk.busy = false; _lkRenderRes();
  if (_lk.res) { _lk.list.data = null; _lkLoadList(); }   // mã mới hiện ngay trong danh sách
}
async function _lkCopy() {
  var t = _lk.res && _lk.res.text; if (!t) return;
  var done = false;
  try { if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); done = true; } } catch (e) {}
  if (!done) { try { var ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); done = !!document.execCommand('copy'); ta.remove(); } catch (e2) {} }
  if (done) { _lk.copied = true; _lkRenderRes(); }
  else { _lk.err = 'Không copy được tự động — bấm giữ vào câu trên để chọn rồi copy.'; _lkRenderRes(); }
}
function _lkOnClick(ev) {
  var el = ev.target.closest ? ev.target.closest('[data-lk]') : null; if (!el) return;
  var a = el.getAttribute('data-lk');
  if (a === 'create') _lkCreate(false); else if (a === 'force') _lkCreate(true); else if (a === 'copy') _lkCopy(); else if (a === 'reload') _lkLoadList(); else if (a === 'savecfg') _lkSaveCfg(); else if (a === 'activate') _lkActivate();
}

// ───────── B4b: DANH SÁCH THEO DÕI + CÀI ĐẶT (admin) ─────────
// Danh sách = GET luckyList (mọi tài khoản đăng nhập xem được). Lọc tháng/trạng thái do server; ô tìm (SĐT/tên/sale/mã) lọc ngay trên máy.
// Cài đặt (CHỈ admin, server kiểm lại): luckyGraceDays (1–5), luckyRules (JSON) qua setSetting; nút "Kích hoạt ngay" = POST luckyActivateNow.
var _LK_ST = { cho: ['Chờ', 'lk-st-cho'], active: ['Active', 'lk-st-active'], huy: ['Hủy', 'lk-st-huy'], trung: ['Trúng', 'lk-st-trung'] };
_lk.lf = { month: _lkToday().slice(0, 7), status: '', q: '' }; _lk.list = { data: null, err: '', busy: false }; _lk.admMsg = '';
function _lkTok() { var t = ''; try { t = localStorage.getItem('ome_sess_token') || ''; } catch (e) {} return t; }
function _lkFold(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase(); }
function _lkListShellHtml() {
  var m = _lk.lf.month;
  var so = [['', 'Tất cả'], ['cho', 'Chờ'], ['active', 'Active'], ['huy', 'Hủy'], ['trung', 'Trúng']].map(function (x) { return '<option value="' + x[0] + '"' + (_lk.lf.status === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('');
  return '<div class="lk-list"><h3>📋 Danh sách mã</h3><div class="lk-fb">' +
    '<label>Tháng<input id="lk-f-month" type="month" value="' + _lkEsc(m) + '"></label>' +
    '<label>Trạng thái<select id="lk-f-status">' + so + '</select></label>' +
    '<label>Tìm (SĐT / tên / sale / mã)<input id="lk-f-q" autocomplete="off" value="' + _lkEsc(_lk.lf.q) + '"></label>' +
    '<button class="btn sm" data-lk="reload">↻ Tải lại</button></div><div id="lk-list-body">' + _lkListBodyHtml() + '</div></div>';
}
function _lkFilteredRows() {
  var d = _lk.list.data, q = _lkFold(_lk.lf.q).trim(), qd = q.replace(/\D/g, '');
  var rows = (d && Array.isArray(d.rows)) ? d.rows : [];
  if (!q) return rows;
  return rows.filter(function (r) { return (qd.length >= 3 && String(r.phone || '').indexOf(qd) >= 0) || _lkFold(r.name).indexOf(q) >= 0 || _lkFold(r.saleName).indexOf(q) >= 0 || _lkFold(r.code).indexOf(q) >= 0; });
}
function _lkListBodyHtml() {
  var L = _lk.list;
  if (L.busy) return '<div class="lk-msg">Đang tải danh sách…</div>';
  if (L.err) return '<div class="lk-msg lk-err">' + _lkEsc(L.err) + '</div>';
  if (!L.data) return '';
  var c = L.data.counts || {}, rows = _lkFilteredRows();
  var chips = ['cho', 'active', 'huy', 'trung'].map(function (k) { return '<span class="lk-chip ' + _LK_ST[k][1] + '">' + _LK_ST[k][0] + ': ' + (Number(c[k]) || 0) + '</span>'; }).join('');
  if (!rows.length) return '<div class="lk-chips">' + chips + '</div><div class="lk-msg">Không có mã nào khớp bộ lọc.</div>';
  var body = rows.map(function (r) {
    var st = _LK_ST[r.status] || [r.status || '?', 'lk-st-huy'];
    return '<tr class="' + st[1] + '"><td><b>' + _lkEsc(r.code) + '</b></td><td>' + _lkEsc(r.name) + '</td><td>' + _lkEsc(r.phone) + '</td><td>' + _lkEsc(_lkFmtDate(r.orderDate)) + '</td><td>' + _lkEsc(r.saleName) + '</td><td>' + _lkEsc(st[0]) + '</td><td>' + _lkEsc(r.posOrderId) + '</td></tr>';
  }).join('');
  return '<div class="lk-chips">' + chips + '</div><div class="lk-tw"><table class="lk-t"><thead><tr><th>Mã</th><th>Khách</th><th>SĐT</th><th>Ngày</th><th>Sale</th><th>Trạng thái</th><th>Đơn POS</th></tr></thead><tbody>' + body + '</tbody></table></div>' +
    (L.data.total > rows.length && !_lk.lf.q ? '<div class="lk-sub">Hiện ' + rows.length + '/' + L.data.total + ' mã (giới hạn của máy chủ).</div>' : '');
}
function _lkRenderListBody() { var e = document.getElementById('lk-list-body'); if (e) e.innerHTML = _lkListBodyHtml(); }
function _lkReadFilters() {
  var v = function (id) { var e = document.getElementById(id); return e ? String(e.value || '') : null; };
  var m = v('lk-f-month'), s = v('lk-f-status'), q = v('lk-f-q');
  if (m !== null) _lk.lf.month = /^\d{4}-\d{2}$/.test(m) ? m : ''; if (s !== null) _lk.lf.status = s; if (q !== null) _lk.lf.q = q;
}
async function _lkLoadList() {
  if (_lk.list.busy) return;
  _lkReadFilters(); var L = _lk.list; L.busy = true; L.err = ''; _lkRenderListBody();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('no gas');
    var url = gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=luckyList&token=' + encodeURIComponent(_lkTok()) + (_lk.lf.month ? '&month=' + encodeURIComponent(_lk.lf.month) : '') + (_lk.lf.status ? '&status=' + encodeURIComponent(_lk.lf.status) : '');
    var r = await fetch(url, { redirect: 'follow' }), d = await r.json();
    if (d && d.ok) { if (!Array.isArray(d.rows)) d.rows = []; L.data = d; }
    else { L.data = null; L.err = (d && d.code === 'AUTH') ? 'Phiên đăng nhập hết hạn — đăng nhập lại rồi tải lại.' : 'Không tải được danh sách mã' + ((d && d.error && d.code !== 'ERR') ? ': ' + d.error : '.') + ' (nếu vừa cập nhật, đợi deploy GAS xong rồi tải lại).'; }
  } catch (e) { L.data = null; L.err = 'Không kết nối được máy chủ để tải danh sách. Kiểm tra mạng rồi bấm Tải lại.'; }
  L.busy = false; _lkRenderListBody(); _lkRenderAdmin();
}
// ---- cài đặt (admin) ----
function _lkAdminHtml() {
  var d = _lk.list.data; if (!d || !d.isAdmin) return '';   // server quyết định ai là admin
  var R = d.rules || {}, ch = R.chuoi || {}, g = Number(d.graceDays) || 1;
  var go = [1, 2, 3, 4, 5].map(function (i) { return '<option value="' + i + '"' + (g === i ? ' selected' : '') + '>' + i + ' ngày làm việc</option>'; }).join('');
  var num = function (id, label, v) { return '<label>' + label + '<input id="' + id + '" type="number" min="0" max="50" step="1" value="' + _lkEsc(v) + '"></label>'; };
  return '<div class="lk-adm"><h3>⚙️ Cài đặt mã bốc thăm (admin)</h3><div class="lk-sub">Đơn POS được nhận cho mã trong ngày lên đơn + số ngày làm việc dưới đây (T7/CN không tính). Số mã mỗi đơn tính theo sản phẩm.</div>' +
    '<div class="lk-f"><label>Hạn nhận đơn sau ngày tạo<select id="lk-c-grace">' + go + '</select></label>' +
    num('lk-c-max', 'Tối đa mã / đơn', R.maxPerOrder == null ? 5 : R.maxPerOrder) + num('lk-c-ch3', 'Vòng chuỗi 3 = số mã', ch['3'] == null ? 2 : ch['3']) + num('lk-c-ch5', 'Vòng chuỗi 5 = số mã', ch['5'] == null ? 3 : ch['5']) +
    '<label>Từ khoá sản phẩm KHÔNG tính mã (cách nhau dấu phẩy)<input id="lk-c-skip" autocomplete="off" value="' + _lkEsc((R.skipKeywords || []).join(', ')) + '"></label>' +
    '<button class="btn primary" data-lk="savecfg">Lưu cài đặt</button> <button class="btn" data-lk="activate">⚡ Kích hoạt ngay</button></div>' +
    (_lk.admMsg ? '<div class="lk-msg">' + _lkEsc(_lk.admMsg) + '</div>' : '') + '</div>';
}
function _lkRenderAdmin() { var e = document.getElementById('lk-admin'); if (e) e.innerHTML = _lkAdminHtml(); }
async function _lkPost(body) {
  var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify(Object.assign({ token: _lkTok() }, body)) });
  return r.json();
}
async function _lkSaveCfg() {
  var d = _lk.list.data; if (!d || !d.isAdmin || _lk.admBusy) return;
  var v = function (id) { var e = document.getElementById(id); return e ? String(e.value).trim() : ''; };
  var int = function (s, lo, hi) { var n = Number(s); return (s !== '' && n === Math.floor(n) && n >= lo && n <= hi) ? n : null; };
  var grace = int(v('lk-c-grace'), 1, 5), mx = int(v('lk-c-max'), 1, 50), c3 = int(v('lk-c-ch3'), 0, 50), c5 = int(v('lk-c-ch5'), 0, 50);
  if (grace === null || mx === null || c3 === null || c5 === null) { _lk.admMsg = 'Giá trị chưa hợp lệ: hạn 1–5 ngày, tối đa mã/đơn 1–50, số mã theo chuỗi 0–50 (số nguyên).'; _lkRenderAdmin(); return; }
  var R = d.rules || {}, chuoi = Object.assign({}, R.chuoi || {}); chuoi['3'] = c3; chuoi['5'] = c5;
  var skip = v('lk-c-skip').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  var rules = { maxPerOrder: mx, chuoi: chuoi, chuoiMore: R.chuoiMore == null ? 3 : R.chuoiMore, vongUnknown: R.vongUnknown == null ? 1 : R.vongUnknown, skipKeywords: skip };
  _lk.admBusy = true; _lk.admMsg = 'Đang lưu…'; _lkRenderAdmin();
  try {
    var a = await _lkPost({ action: 'setSetting', key: 'luckyGraceDays', value: String(grace) });
    if (a && a.error) throw new Error(a.error);
    var b = await _lkPost({ action: 'setSetting', key: 'luckyRules', value: JSON.stringify(rules) });
    if (b && b.error) throw new Error(b.error);
    d.graceDays = grace; d.rules = { maxPerOrder: mx, chuoi: chuoi, chuoiMore: rules.chuoiMore, vongUnknown: rules.vongUnknown, skipKeywords: skip };
    _lk.admMsg = 'Đã lưu cài đặt. Áp dụng từ lần khớp đơn kế tiếp (hoặc bấm Kích hoạt ngay).';
  } catch (e) { _lk.admMsg = 'Không lưu được: ' + (e && e.message ? e.message : 'lỗi mạng') + '. Kiểm tra lại rồi thử lại.'; }
  _lk.admBusy = false; _lkRenderAdmin();
}
async function _lkActivate() {
  var d = _lk.list.data; if (!d || !d.isAdmin || _lk.admBusy) return;
  _lk.admBusy = true; _lk.admMsg = 'Đang khớp mã với đơn POS…'; _lkRenderAdmin();
  try {
    var r = await _lkPost({ action: 'luckyActivateNow' });
    if (r && r.ok) _lk.admMsg = (r.changed ? 'Đã cập nhật ' + r.changed + ' mã (' + (r.active || 0) + ' active, ' + (r.huy || 0) + ' hủy).' : 'Không có mã nào cần đổi trạng thái.') + (r.skipped ? ' (' + r.skipped + ')' : '');
    else if (r && (r.busy || r.error === 'BUSY')) _lk.admMsg = 'Hệ thống đang bận, thử lại sau ít giây.';
    else _lk.admMsg = 'Không kích hoạt được' + (r && r.code === 'FORBIDDEN' ? ': chỉ admin.' : '. Thử lại sau.');
  } catch (e) { _lk.admMsg = 'Không kết nối được máy chủ.'; }
  _lk.admBusy = false; _lkRenderAdmin(); _lkLoadList();
}

function _lkRender() {
  var w = document.getElementById('xt-wrap-lucky'); if (!w) return;
  if (!w._lkBound) {
    w._lkBound = true; w.addEventListener('click', _lkOnClick);
    w.addEventListener('keydown', function (e) { if (e.key === 'Enter' && /^lk-(phone|name)$/.test(e.target.id)) _lkCreate(false); });
    w.addEventListener('change', function (e) { if (/^lk-f-(month|status)$/.test(e.target.id)) _lkLoadList(); });
    w.addEventListener('input', function (e) { if (e.target.id === 'lk-f-q') { _lkReadFilters(); _lkRenderListBody(); } });
  }
  if (!_lk.date) _lk.date = _lkToday();
  w.innerHTML = _lkShellHtml(); _lkRenderAdmin();
  if (!_lk.list.data && !_lk.list.busy) _lkLoadList();
}
// Mục menu cho MỌI tài khoản đã đăng nhập (js/29). Bấm → luckyOpen_ tạo tab rồi chuyển tới. Đổi/thoát tài khoản thì gỡ tab và xoá mã đang hiện trên máy.
function luckyOpen_() {
  if (!_lkLoggedIn() || typeof registerExtraTab !== 'function') return;
  if (!_EXTRA_TABS.lucky) registerExtraTab('lucky', '🎁 Mã bốc thăm', function () { _lkRender(); });
  switchTab('lucky', document.querySelector('[data-bar-id="lucky"]') || document.createElement('div'));
}
function _lkCleanup() {
  if (_lkLoggedIn() || typeof _EXTRA_TABS === 'undefined' || !_EXTRA_TABS.lucky) return;
  delete _EXTRA_TABS.lucky; _lk.res = null; _lk.err = ''; _lk.phone = ''; _lk.name = ''; _lk.busy = false; _lk.list = { data: null, err: '', busy: false }; _lk.admMsg = ''; _lk.lf = { month: _lkToday().slice(0, 7), status: '', q: '' };
  ['v9tab-lucky', 'tab-lucky'].forEach(function (id) { var e = document.getElementById(id); if (e) e.remove(); });
}
function _lkhCleanup() {   // đăng xuất → xoá mã/SĐT còn hiện ở ô nhanh trang chủ (người đăng nhập sau không được thấy)
  if (_lkLoggedIn() || !(_lkh.res || _lkh.err || _lkh.busy)) return;
  _lkh.res = null; _lkh.err = ''; _lkh.dup = false; _lkh.copied = false; _lkh.busy = false;
  var pe = document.getElementById('lkh-phone'); if (pe) pe.value = '';
  _lkhRender();
}
if (typeof setInterval === 'function') { setInterval(_lkCleanup, 3000); setInterval(_lkhCleanup, 3000); }

// ───────── Ô NHANH Ở TRANG CHỦ (Duyên 16/12): vào CRM là thấy ô "🎁 Mã bốc thăm" ngay đầu Danh sách KH — nhập SĐT + số mã → Tạo mã → Copy câu gửi khách ─────────
// HTML ô (id lkh-*) nằm tĩnh trong index.html; phần xử lý nằm ở module nạp-khi-cần này (stub trong js/29: luckyHomeCreate_ / luckyHomeCopy_ / luckyHomeClear_) → bấm lần đầu mới tải. Ngày = hôm nay (giờ VN); muốn chọn ngày/tên khách thì dùng tab 🎁 đầy đủ.
var _lkh = { busy: false, err: '', dup: false, res: null, copied: false };
function _lkhResHtml() {
  if (_lkh.err) return '<div class="lkh-msg lkh-err">' + _lkEsc(_lkh.err) + (_lkh.dup && _lkIsAdmin() ? ' <button class="btn sm" onclick="luckyHomeCreate_(true)">Tạo thêm lô</button>' : '') + '</div>';
  if (_lkh.busy) return '<div class="lkh-msg">Đang tạo mã…</div>';
  var r = _lkh.res; if (!r) return '';
  var codes = (r.codes || []).map(function (c) { return '<b class="lkh-code">' + _lkEsc(c) + '</b>'; }).join(' ');
  return '<div class="lkh-ok"><div class="lkh-sub">Đã tạo ' + (r.codes || []).length + ' mã (chờ — tự active khi đơn lên POS): ' + codes + '</div>' +
    '<pre class="lkh-text">' + _lkEsc(r.text) + '</pre>' +
    '<button class="btn primary sm" onclick="luckyHomeCopy_()">' + (_lkh.copied ? '✓ Đã copy' : '📋 Copy câu gửi khách') + '</button> <button class="btn sm" onclick="luckyHomeClear_()">✕ Đóng</button></div>';
}
function _lkhRender() {
  var e = document.getElementById('lkh-res'); if (e) e.innerHTML = _lkhResHtml();
  var b = document.getElementById('lkh-go'); if (b) b.disabled = !!_lkh.busy;
}
async function luckyHomeCreate_(force) {
  if (_lkh.busy) return;   // chặn bấm 2 lần liên tiếp
  var pe = document.getElementById('lkh-phone'), ne = document.getElementById('lkh-n');
  var phone = String(pe && pe.value || '').trim(), n = Number(ne && ne.value) || 3;
  _lkh.err = ''; _lkh.dup = false; _lkh.res = null; _lkh.copied = false;
  if (!/^\+?[\d\s.\-()]{9,}$/.test(phone) || phone.replace(/\D/g, '').length < 9) { _lkh.err = _lkErrText({ code: 'PHONE' }); _lkhRender(); return; }
  if (!(n >= 1 && n <= 5)) { _lkh.err = _lkErrText({ code: 'N' }); _lkhRender(); return; }
  var date = _lkToday();
  _lkh.busy = true; _lkhRender();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('Chưa cấu hình địa chỉ GAS.');
    var body = { action: 'luckyCreate', token: _lkTok(), phone: phone, date: date, n: n }; if (force === true) body.force = true;
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify(body) }), d = await r.json();
    if (d && d.ok && Array.isArray(d.codes) && d.codes.length) { _lkh.res = d; if (pe) pe.value = ''; _lk.list.data = null; }   // xong → xoá ô SĐT (tránh bấm tạo lại trùng), danh sách tab đầy đủ sẽ tải lại
    else { _lkh.err = _lkErrText(d || {}, date); _lkh.dup = !!(d && d.code === 'DUP'); }
  } catch (e) { _lkh.err = 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại (chưa chắc đã tạo được mã — xem lại danh sách trước khi tạo lần nữa).'; }
  _lkh.busy = false; _lkhRender();
}
async function luckyHomeCopy_() {
  var t = _lkh.res && _lkh.res.text; if (!t) return;
  var done = false;
  try { if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); done = true; } } catch (e) {}
  if (!done) { try { var ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); done = !!document.execCommand('copy'); ta.remove(); } catch (e2) {} }
  if (done) { _lkh.copied = true; } else { _lkh.err = 'Không copy được tự động — bấm giữ vào câu trên để chọn rồi copy.'; }
  _lkhRender();
}
function luckyHomeClear_() { _lkh.res = null; _lkh.err = ''; _lkh.dup = false; _lkh.copied = false; _lkhRender(); }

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
var _LK_CSS = '.lk{padding:14px 18px;max-width:560px}.lk h2{font-size:18px;margin:0 0 2px}.lk-sub{font-size:12px;color:var(--muted);margin:4px 0}' +
  '.lk-f{display:grid;gap:10px;margin:12px 0}.lk-f label{display:grid;gap:3px;font-size:13px;font-weight:600}.lk-f input,.lk-f select{padding:8px 10px;font-size:15px;font-weight:400}' +
  '.lk-code{display:flex;gap:10px;align-items:center;padding:6px 10px;margin:4px 0;background:var(--surface2);border-radius:8px;font-size:16px}.lk-i{color:var(--muted);font-size:12px;min-width:16px}' +
  '.lk-text{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--surface);border:1px solid var(--border-md);border-radius:8px;padding:10px;font:inherit;font-size:14px;margin:10px 0}' +
  '.lk-msg{padding:12px;border-radius:8px;background:var(--surface2);font-size:14px}.lk-err{background:var(--red-bg);color:var(--red)}@media(max-width:768px){.lk{padding:10px}}';
function _lkShellHtml() {
  var opts = [1, 2, 3, 4, 5].map(function (i) { return '<option value="' + i + '"' + (Number(_lk.n) === i ? ' selected' : '') + '>' + i + ' mã</option>'; }).join('');
  return '<style>' + _LK_CSS + '</style><div class="lk"><h2>🎁 Mã bốc thăm</h2><div class="lk-sub">Nhập SĐT khách + ngày + số mã → tạo mã gửi khách. Mã chỉ có hiệu lực (active) khi khách có đơn trên POS.</div>' +
    '<div class="lk-f"><label>SĐT khách<input id="lk-phone" type="tel" inputmode="tel" autocomplete="off" placeholder="09xxxxxxxx" value="' + _lkEsc(_lk.phone) + '"></label>' +
    '<label>Tên khách (không bắt buộc)<input id="lk-name" autocomplete="off" value="' + _lkEsc(_lk.name) + '"></label>' +
    '<label>Ngày lên đơn<input id="lk-date" type="date" value="' + _lkEsc(_lk.date || _lkToday()) + '"></label>' +
    '<label>Số mã<select id="lk-n">' + opts + '</select></label>' +
    '<button class="btn primary" data-lk="create"' + (_lk.busy ? ' disabled' : '') + '>Tạo mã</button></div>' +
    '<div id="lk-res">' + _lkResHtml() + '</div></div>';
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
  if (a === 'create') _lkCreate(false); else if (a === 'force') _lkCreate(true); else if (a === 'copy') _lkCopy();
}
function _lkRender() {
  var w = document.getElementById('xt-wrap-lucky'); if (!w) return;
  if (!w._lkBound) {
    w._lkBound = true; w.addEventListener('click', _lkOnClick);
    w.addEventListener('keydown', function (e) { if (e.key === 'Enter' && /^lk-(phone|name)$/.test(e.target.id)) _lkCreate(false); });
  }
  if (!_lk.date) _lk.date = _lkToday();
  w.innerHTML = _lkShellHtml();
}
// Mục menu cho MỌI tài khoản đã đăng nhập (js/29). Bấm → luckyOpen_ tạo tab rồi chuyển tới. Đổi/thoát tài khoản thì gỡ tab và xoá mã đang hiện trên máy.
function luckyOpen_() {
  if (!_lkLoggedIn() || typeof registerExtraTab !== 'function') return;
  if (!_EXTRA_TABS.lucky) registerExtraTab('lucky', '🎁 Mã bốc thăm', function () { _lkRender(); });
  switchTab('lucky', document.querySelector('[data-bar-id="lucky"]') || document.createElement('div'));
}
function _lkCleanup() {
  if (_lkLoggedIn() || typeof _EXTRA_TABS === 'undefined' || !_EXTRA_TABS.lucky) return;
  delete _EXTRA_TABS.lucky; _lk.res = null; _lk.err = ''; _lk.phone = ''; _lk.name = ''; _lk.busy = false;
  ['v9tab-lucky', 'tab-lucky'].forEach(function (id) { var e = document.getElementById(id); if (e) e.remove(); });
}
if (typeof setInterval === 'function') setInterval(_lkCleanup, 3000);

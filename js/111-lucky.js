// js/111-lucky.js — tab "🎁 Mã bốc thăm" (B4a): sale nhập SĐT + ngày + số mã → GAS luckyCreate sinh mã `T12-xxxxxx` (trạng thái "chờ", chỉ kích hoạt khi có đơn POS) → Copy câu gửi khách.
// NẠP KHI CẦN (module "lucky"): chỉ tải khi bấm mục menu (không tính vào ngân sách JS 900 KB). Gỡ = xoá thẻ text/lazy trong index.html + act:lucky + stub ở js/29 + file này. Test: tools/test-lucky-ui.js
// Kế hoạch/đặc tả: docs/KE-HOACH-MA-BOC-THAM.md (mục 7, 11 thắng nếu lệch). Danh sách theo dõi + cài đặt = B4b (file khác / mục thêm sau).
var _lk = { phone: '', name: '', date: '', n: 3, busy: false, err: '', res: null, copied: false, rqRes: null, rq: { reason: '', n: 1, busy: false, err: '' }, rl: { data: null, err: '', busy: false, msg: '', ok: true, last: null } };
function _lkEsc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function _lkToday() { return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10); }   // ngày giờ Việt Nam
function _lkIsAdmin() { try { return !!((typeof _authAccount !== 'undefined' && _authAccount && _authAccount.role === 'admin') || (typeof _bootstrapAdmin !== 'undefined' && _bootstrapAdmin)); } catch (e) { return false; } }
function _lkLoggedIn() { try { return !!((typeof _authAccount !== 'undefined' && _authAccount) || (typeof _bootstrapAdmin !== 'undefined' && _bootstrapAdmin)); } catch (e) { return false; } }
function _lkFmtDate(ymd) { var m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(ymd || ''); }
// Thông báo lỗi dễ hiểu theo mã lỗi của server (không hiện lỗi kỹ thuật thô).
function _lkErrText(d, date) {
  var c = d && d.code;
  if (c === 'DUP') return 'Khách này đã có ' + ((d.existing || []).length || 'mã') + ' mã bốc thăm cho ngày ' + _lkFmtDate(date) + ' (' + (d.existing || []).join(', ') + '). Không tạo thêm để tránh gửi trùng cho khách' + (_lkIsAdmin() ? ' — admin có thể bấm "Tạo thêm lô".' : '; cần thêm mã (vd khách mua thêm sản phẩm) thì ghi lý do rồi gửi quản lý duyệt ở dưới.');
  if (c === 'PHONE') return 'SĐT chưa đúng. Nhập đủ 10 số (hoặc dạng 84…).';
  if (c === 'DATE') return 'Ngày chưa hợp lệ.';
  if (c === 'N') return 'Số mã phải từ 1 đến 5.';
  if (c === 'AUTH') return 'Phiên đăng nhập hết hạn — đăng nhập lại rồi thử lại.';
  if (c === 'BUSY') return 'Hệ thống đang bận, thử lại sau ít giây.';
  return (d && d.error) ? 'Không tạo được mã: ' + d.error : 'Không tạo được mã. Thử lại sau.';
}
function _lkResHtml() {
  if (_lk.rqRes) return '<div class="lk-ok"><div class="lk-sub">✅ Đã gửi quản lý duyệt (mã yêu cầu ' + _lkEsc(_lk.rqRes.reqId) + '). Quản lý duyệt hay từ chối đều có thông báo ở chuông 🔔; kết quả cũng hiện ở khung "Yêu cầu xin thêm mã" bên dưới.</div></div>';
  if (_lk.err) return '<div class="lk-msg lk-err">' + _lkEsc(_lk.err) + (_lk.dup && _lkIsAdmin() ? ' <button class="btn sm" data-lk="force">Tạo thêm lô</button>' : '') + '</div>' + (_lk.dup && !_lkIsAdmin() ? _lkRqBoxHtml() : '');
  if (_lk.busy) return '<div class="lk-msg">Đang tạo mã…</div>';
  var r = _lk.res; if (!r) return '';
  var codes = (r.codes || []).map(function (c, i) { return '<div class="lk-code"><span class="lk-i">' + (i + 1) + '</span><b>' + _lkEsc(c) + '</b></div>'; }).join('');
  var nn = r.nameNote && r.nameNote.kept ? '<div class="lk-msg lk-warn">SĐT này đã là khách <b>' + _lkEsc(r.nameNote.kept) + '</b> — mã được tính cho khách đầu (tên bạn nhập "' + _lkEsc(r.nameNote.ignored) + '" không dùng). 1 SĐT chỉ tính 1 khách, 1 tên.</div>' : '';
  return '<div class="lk-ok">' + nn + '<div class="lk-sub">Đã tạo ' + (r.codes || []).length + ' mã (trạng thái chờ — tự kích hoạt khi đơn lên POS):</div>' + codes +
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
  '.lk-adm{margin-top:18px;padding:12px;border:1px solid var(--border-md);border-radius:8px;max-width:560px}.lk-adm h3{font-size:15px;margin:0 0 6px}@media(max-width:768px){.lk{padding:10px}}' +
  '.lk-end,.lk-draw,.lk-win,.lk-hist,.lk-mark{margin-top:14px}.lk-mark h4{margin:0 0 6px}.lk-mark textarea{width:100%;font:inherit;padding:8px 10px}.lk-end h3,.lk-draw h4,.lk-win h4{margin:0 0 6px}.lk-ck{display:flex!important;align-items:center;gap:8px;font-weight:400!important}.lk-ck input{width:auto}' +
  '.lk-warn{background:var(--tn-bg,#fef3c7);color:var(--tn,#92400e)}.lk-win{border:2px solid var(--green,#15803d);border-radius:10px;padding:10px}.lk-hd{margin:6px 0}.lk-hd summary{cursor:pointer;font-size:13px}' +
  '.lk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin-top:8px}.lk-cell{border:1px dashed var(--border-md,#bbb);border-radius:6px;padding:6px 8px;display:flex;flex-direction:column;gap:2px;font-size:14px}.lk-cell span{font-size:12px;color:var(--muted)}.lk-prh{font-weight:700;margin-top:10px}' +
  '@media print{body *{visibility:hidden!important}#lk-print,#lk-print *{visibility:visible!important}#lk-print{position:absolute;left:0;top:0;width:100%}.lk-cell{break-inside:avoid;border:1px solid #444;color:#000}.lk-cell span{color:#000}}';
function _lkShellHtml() {
  var opts = [1, 2, 3, 4, 5].map(function (i) { return '<option value="' + i + '"' + (Number(_lk.n) === i ? ' selected' : '') + '>' + i + ' mã</option>'; }).join('');
  return '<style>' + _LK_CSS + '</style><div class="lk"><h2>🎁 Mã bốc thăm</h2><div class="lk-sub">Nhập SĐT khách + ngày + số mã → tạo mã gửi khách. Mã chỉ có hiệu lực (active) khi khách có đơn trên POS.</div>' +
    '<div class="lk-form"><div class="lk-f"><label>SĐT khách<input id="lk-phone" type="tel" inputmode="tel" autocomplete="off" placeholder="09xxxxxxxx" value="' + _lkEsc(_lk.phone) + '"></label>' +
    '<label>Tên khách (không bắt buộc)<input id="lk-name" autocomplete="off" value="' + _lkEsc(_lk.name) + '"></label>' +
    '<label>Ngày lên đơn<input id="lk-date" type="date" value="' + _lkEsc(_lk.date || _lkToday()) + '"></label>' +
    '<label>Số mã<select id="lk-n">' + opts + '</select></label>' +
    '<button class="btn primary" data-lk="create"' + (_lk.busy ? ' disabled' : '') + '>Tạo mã</button></div>' +
    '<div id="lk-res">' + _lkResHtml() + '</div></div>' + '<div id="lk-rq-panel">' + _lkRqPanelHtml() + '</div>' + _lkListShellHtml() + '<div id="lk-admin"></div><div id="lk-end"></div></div>';
}
function _lkRenderRes() { var e = document.getElementById('lk-res'); if (e) e.innerHTML = _lkResHtml(); var b = document.querySelector ? document.querySelector('[data-lk="create"]') : null; if (b) b.disabled = !!_lk.busy; }
function _lkReadInputs() {
  var v = function (id) { var e = document.getElementById(id); return e ? e.value : ''; };
  _lk.phone = v('lk-phone').trim(); _lk.name = v('lk-name').trim(); _lk.date = v('lk-date') || _lkToday(); _lk.n = Number(v('lk-n')) || 3;
}
async function _lkCreate(force) {
  if (_lk.busy) return;   // chặn bấm 2 lần liên tiếp
  _lkReadInputs(); _lk.err = ''; _lk.dup = false; _lk.res = null; _lk.copied = false; _lk.rqRes = null; _lk.rq.err = '';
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
  if (a === 'create') _lkCreate(false); else if (a === 'force') _lkCreate(true); else if (a === 'copy') _lkCopy(); else if (a === 'reload') _lkLoadList(); else if (a === 'savecfg') _lkSaveCfg(); else if (a === 'activate') _lkActivate(); else if (a === 'end-load') _lkEndLoad(); else if (a === 'end-print') _lkEndPrint(); else if (a === 'draw-ask') _lkDrawAsk(); else if (a === 'draw-cancel') _lkDrawCancel(); else if (a === 'draw-go') _lkDrawGo(); else if (a === 'hist-load') _lkHistLoad(); else if (a === 'mark-ask') _lkMarkAsk(); else if (a === 'mark-cancel') _lkMarkCancel(); else if (a === 'mark-go') _lkMarkGo(); else if (a === 'rq-send') _lkRqSend(); else if (a === 'rq-ok') _lkRqDecide(el.getAttribute('data-id'), 'approve'); else if (a === 'rq-no') _lkRqDecide(el.getAttribute('data-id'), 'reject'); else if (a === 'rq-reload') _lkRqLoad(); else if (a === 'rq-copy') _lkRqCopy(el.getAttribute('data-codes')); else if (a === 'rq-copytext') _lkRqCopy(_lk.rl.last && _lk.rl.last.text);
}

// ───────── B6 (Duyên 2026-12-19): LÔ ĐÃ TỒN TẠI → GỬI QUẢN LÝ DUYỆT ─────────
// Khách cùng SĐT + ngày mua thêm (đơn 2–3 / thêm sản phẩm) → luckyCreate báo DUP. Sale KHÔNG tự tạo thêm: ghi LÝ DO (≥5 ký tự) → POST luckyRequest → thông báo MỌI admin (chuông 🔔).
// Admin duyệt (POST luckyDecide approve, sửa được số mã) → MỚI sinh lô mã mới + báo người gửi; từ chối → không sinh mã. Khung "Yêu cầu xin thêm mã": admin thấy tất cả + Duyệt/Từ chối; sale chỉ thấy của mình (GET luckyReqList).
var _LK_RQ_ST = { cho_duyet: ['Chờ duyệt', 'lk-st-cho'], duyet: ['Đã duyệt', 'lk-st-active'], tu_choi: ['Từ chối', 'lk-st-huy'] };
function _lkRqErr(d) {
  var c = d && d.code;
  if (c === 'REASON') return 'Ghi lý do xin thêm mã (ít nhất 5 ký tự), vd: mua thêm 1 nhẫn.';
  if (c === 'NODUP') return 'Khách này chưa có mã ngày đó — bấm "Tạo mã" bình thường, không cần duyệt.';
  if (c === 'AUTH') return 'Phiên đăng nhập hết hạn — đăng nhập lại rồi thử lại.';
  if (c === 'BUSY') return 'Hệ thống đang bận, thử lại sau ít giây.';
  if (c === 'PHONE' || c === 'DATE' || c === 'N') return _lkErrText(d, _lk.date);
  return (d && d.error) ? 'Không gửi được yêu cầu: ' + d.error : 'Không gửi được yêu cầu. Thử lại sau.';
}
function _lkRqBoxHtml() {
  var q = _lk.rq, opts = [1, 2, 3, 4, 5].map(function (i) { return '<option value="' + i + '"' + (Number(q.n) === i ? ' selected' : '') + '>' + i + ' mã</option>'; }).join('');
  return '<div class="lk-adm" style="margin-top:10px"><h3>📨 Xin quản lý duyệt thêm mã</h3><div class="lk-f"><label>Lý do (bắt buộc)<input id="lk-rq-reason" maxlength="200" autocomplete="off" placeholder="vd: khách mua thêm 1 nhẫn" value="' + _lkEsc(q.reason) + '"></label>' +
    '<label>Số mã xin thêm<select id="lk-rq-n">' + opts + '</select></label><button class="btn primary" data-lk="rq-send"' + (q.busy ? ' disabled' : '') + '>' + (q.busy ? 'Đang gửi…' : '📨 Gửi quản lý duyệt') + '</button></div>' +
    (q.err ? '<div class="lk-msg lk-err">' + _lkEsc(q.err) + '</div>' : '') + '</div>';
}
async function _lkRqSend() {
  var q = _lk.rq; if (q.busy) return;
  var v = function (id) { var e = document.getElementById(id); return e ? String(e.value) : ''; };
  q.reason = v('lk-rq-reason').replace(/\s+/g, ' ').trim(); q.n = Number(v('lk-rq-n')) || 1; q.err = '';
  if (q.reason.length < 5) { q.err = _lkRqErr({ code: 'REASON' }); _lkRenderRes(); return; }
  q.busy = true; _lkRenderRes();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('no gas');
    var d = await _lkPost({ action: 'luckyRequest', phone: _lk.phone, date: _lk.date, n: q.n, name: _lk.name, reason: q.reason });
    if (d && d.ok) { _lk.rqRes = d; _lk.err = ''; _lk.dup = false; q.reason = ''; _lk.rl.data = null; }
    else q.err = _lkRqErr(d || {});
  } catch (e) { q.err = 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại (xem khung "Yêu cầu xin thêm mã" trước khi gửi lần nữa).'; }
  q.busy = false; _lkRenderRes();
  if (_lk.rqRes && !_lk.rl.data) _lkRqLoad();
}
function _lkRqRowHtml(r, isAdmin) {
  var st = _LK_RQ_ST[r.status] || [r.status, ''], pend = r.status === 'cho_duyet';
  var nSel = [1, 2, 3, 4, 5].map(function (i) { return '<option value="' + i + '"' + (Number(r.n) === i ? ' selected' : '') + '>' + i + '</option>'; }).join('');
  var act = '';
  if (isAdmin && pend) act = '<input id="lk-rq-note-' + _lkEsc(r.reqId) + '" maxlength="200" placeholder="ghi chú (không bắt buộc)" style="width:150px"> <select id="lk-rq-dn-' + _lkEsc(r.reqId) + '" title="Số mã duyệt">' + nSel + '</select> ' +
    '<button class="btn sm primary" data-lk="rq-ok" data-id="' + _lkEsc(r.reqId) + '">Duyệt</button> <button class="btn sm" data-lk="rq-no" data-id="' + _lkEsc(r.reqId) + '">Từ chối</button>';
  else if (r.status === 'duyet' && r.codes) act = _lkEsc(r.codes) + ' <button class="btn sm" data-lk="rq-copy" data-codes="' + _lkEsc(r.codes) + '">📋 Copy mã</button>';
  else if (r.status === 'tu_choi' && r.decideNote) act = 'Lý do từ chối: ' + _lkEsc(r.decideNote);
  return '<tr><td><span class="lk-chip ' + st[1] + '">' + _lkEsc(st[0]) + '</span></td><td>' + _lkEsc(r.name || '—') + '<br><small>' + _lkEsc(r.phone) + '</small></td><td>' + _lkEsc(_lkFmtDate(r.date)) + '</td><td>' + _lkEsc(r.n) + '</td><td>' + _lkEsc(r.saleName || r.createdBy) + '</td><td style="white-space:normal;min-width:140px">' + _lkEsc(r.reason) + '</td><td style="white-space:normal">' + act + '</td></tr>';
}
function _lkRqPanelHtml() {
  var R = _lk.rl, d = R.data;
  var head = '<div class="lk-list"><h3>📨 Yêu cầu xin thêm mã <button class="btn sm" data-lk="rq-reload">↻</button></h3>';
  var msg = R.msg ? '<div class="lk-msg' + (R.ok ? '' : ' lk-err') + '">' + _lkEsc(R.msg) + (R.last && R.last.text ? '<pre class="lk-text">' + _lkEsc(R.last.text) + '</pre><button class="btn sm" data-lk="rq-copytext">📋 Copy câu gửi khách</button>' : '') + '</div>' : '';
  if (R.busy && !d) return head + '<div class="lk-sub">Đang tải…</div></div>';
  if (R.err) return head + '<div class="lk-msg lk-err">' + _lkEsc(R.err) + '</div></div>';
  if (!d) return '';
  if (!d.rows || !d.rows.length) return head + msg + '<div class="lk-sub">Chưa có yêu cầu nào.</div></div>';
  var c = d.counts || {};
  var chips = ['cho_duyet', 'duyet', 'tu_choi'].map(function (k) { return '<span class="lk-chip ' + _LK_RQ_ST[k][1] + '">' + _LK_RQ_ST[k][0] + ': ' + (Number(c[k]) || 0) + '</span>'; }).join(' ');
  return head + msg + '<div class="lk-chips">' + chips + '</div><div class="lk-tw"><table class="lk-t"><thead><tr><th>Trạng thái</th><th>Khách</th><th>Ngày</th><th>Mã</th><th>Sale</th><th>Lý do</th><th></th></tr></thead><tbody>' + d.rows.map(function (r) { return _lkRqRowHtml(r, !!d.isAdmin); }).join('') + '</tbody></table></div></div>';
}
function _lkRqRender() { var e = document.getElementById('lk-rq-panel'); if (e) e.innerHTML = _lkRqPanelHtml(); }
async function _lkRqLoad() {
  var R = _lk.rl; if (R.busy) return; R.busy = true; R.err = ''; _lkRqRender();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('no gas');
    var r = await fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=luckyReqList&token=' + encodeURIComponent(_lkTok()), { redirect: 'follow' }), d = await r.json();
    if (d && d.ok) { if (!Array.isArray(d.rows)) d.rows = []; R.data = d; }
    else { R.data = null; R.err = (d && d.code === 'AUTH') ? 'Phiên đăng nhập hết hạn — đăng nhập lại rồi tải lại.' : 'Không tải được yêu cầu xin thêm mã' + ((d && d.error && d.code !== 'ERR') ? ': ' + d.error : '.') + ' (nếu vừa cập nhật, đợi deploy GAS xong rồi tải lại).'; }
  } catch (e) { R.data = null; R.err = 'Không kết nối được máy chủ để tải yêu cầu. Bấm ↻ để thử lại.'; }
  R.busy = false; _lkRqRender();
}
async function _lkRqDecide(reqId, decision) {
  var R = _lk.rl; if (R.busy || !reqId) return;
  var v = function (id) { var e = document.getElementById(id); return e ? String(e.value) : ''; };
  var body = { action: 'luckyDecide', reqId: reqId, decision: decision, note: v('lk-rq-note-' + reqId).replace(/\s+/g, ' ').trim() };
  if (decision === 'approve') { var n = Number(v('lk-rq-dn-' + reqId)); if (n >= 1) body.n = n; }
  R.busy = true; R.msg = ''; R.last = null;
  try {
    var d = await _lkPost(body);
    if (d && d.ok) { R.ok = true; R.msg = decision === 'approve' ? '✅ Đã duyệt — tạo ' + ((d.codes || []).length || '') + ' mã mới (' + (d.codes || []).join(', ') + '). Người gửi đã được báo.' : '✅ Đã từ chối yêu cầu. Người gửi đã được báo.'; R.last = decision === 'approve' ? d : null; _lk.list.data = null; }
    else { R.ok = false; R.msg = (d && d.code === 'DONE') ? 'Yêu cầu này đã được xử lý trước đó — bấm ↻ để xem trạng thái mới.' : (d && d.code === 'PERM') ? 'Chỉ quản lý/admin được duyệt.' : (d && d.code === 'AUTH') ? 'Phiên đăng nhập hết hạn — đăng nhập lại rồi thử lại.' : 'Không xử lý được: ' + ((d && d.error) || 'lỗi không rõ') + '.'; }
  } catch (e) { R.ok = false; R.msg = 'Không kết nối được máy chủ — chưa biết đã duyệt chưa, bấm ↻ để kiểm tra trước khi bấm lại.'; }
  R.busy = false; R.data = null; await _lkRqLoad(); if (!_lk.list.data) _lkLoadList();
}
async function _lkRqCopy(text) {   // text: "A,B,C" (mã) → mỗi mã 1 dòng; hoặc câu gửi khách nguyên văn
  var t = String(text || ''); if (t.indexOf('\n') < 0) t = t.split(',').map(function (x) { return x.trim(); }).filter(Boolean).join('\n');
  var done = false;
  try { if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); done = true; } } catch (e) {}
  if (!done) { try { var ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); done = !!document.execCommand('copy'); ta.remove(); } catch (e2) {} }
  _lk.rl.ok = done; _lk.rl.msg = done ? '📋 Đã copy.' : 'Không copy được tự động — bấm giữ vào chữ để chọn rồi copy.'; _lkRqRender();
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
  L.busy = false; _lkRenderListBody(); _lkRenderAdmin(); _lkRenderEnd();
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

// ───────── B7b: CUỐI THÁNG — IN MÃ + BỐC THĂM + LỊCH SỬ (CHỈ admin; server kiểm lại role) ─────────
// Danh sách in = GET luckyList (status=active, theo tháng) — SĐT che 3 số cuối, mỗi mã 1 ô (Ctrl+P/nút In: chỉ in vùng #lk-print). Bốc = POST luckyDraw (xác nhận 2 bước,
// gửi ĐÚNG số liệu đã xác nhận). Lịch sử = GET luckyDrawHistory. Mất mạng khi bốc → KHÔNG tự thử lại (có thể server đã bốc) → nhắc xem Lịch sử trước.
function _lkDrNew() { return { month: _lkToday().slice(0, 7), codes: null, total: 0, load: false, err: '', count: 1, prize: '', uniq: false, confirm: null, busy: false, res: null, derr: '', hist: null, hbusy: false, herr: '', mk: { text: '', prize: '', confirm: null, busy: false, res: null, err: '' } }; }
_lk.dr = _lkDrNew();
function _lkMaskPhone(p) { var d = String(p || '').replace(/\D/g, ''); return d.length > 3 ? d.slice(0, -3) + '***' : d; }
function _lkMonthLabel(m) { var x = String(m || '').match(/^(\d{4})-(\d{2})$/); return x ? x[2] + '/' + x[1] : String(m || ''); }
function _lkEndRead() {
  var D = _lk.dr, v = function (id) { var e = document.getElementById(id); return e ? e : null; };
  if (!D.mk.confirm) { var mt = v('lk-m-text'), mp = v('lk-m-prize'); if (mt) D.mk.text = String(mt.value || ''); if (mp) D.mk.prize = String(mp.value || ''); }
  if (D.confirm) return;   // đang chờ xác nhận: giữ số liệu đã chốt
  var c = v('lk-e-count'), p = v('lk-e-prize'), u = v('lk-e-uniq');
  if (c) D.count = c.value; if (p) D.prize = String(p.value || ''); if (u) D.uniq = !!u.checked;
}
function _lkDrawErr(d) {
  var c = d && d.code;
  if (c === 'EMPTY') return 'Tháng này chưa có mã active nào để bốc.';
  if (c === 'NOTENOUGH') return 'Không đủ để bốc: chỉ còn ' + (Number(d.available) || 0) + ' ' + (d.error && /khach khac/.test(d.error) ? 'khách khác nhau' : 'mã') + ' hợp lệ trong ' + (Number(d.pool) || 0) + ' mã active. Giảm số giải hoặc bỏ "mỗi khách 1 giải".';
  if (c === 'COUNT') return 'Số giải phải là số nguyên từ 1 đến 100.';
  if (c === 'MONTH') return 'Tháng chưa hợp lệ.';
  if (c === 'FORBIDDEN') return 'Chỉ admin mới được bốc thăm.';
  if (c === 'AUTH') return 'Phiên đăng nhập hết hạn — đăng nhập lại rồi xem Lịch sử bốc thăm trước khi bốc lại.';
  if (c === 'BUSY') return 'Hệ thống đang bận, thử lại sau ít giây.';
  return 'Không bốc được. Xem Lịch sử bốc thăm để chắc chắn chưa bốc, rồi thử lại.';
}
function _lkWinnersHtml(ws, full) {
  return '<div class="lk-tw"><table class="lk-t"><thead><tr><th>Giải</th><th>Mã</th><th>Khách</th><th>SĐT</th><th>Sale</th><th>Đơn POS</th></tr></thead><tbody>' + (ws || []).map(function (w) {
    return '<tr><td>' + _lkEsc(w.rank) + '</td><td><b>' + _lkEsc(w.code) + '</b></td><td>' + _lkEsc(w.name) + '</td><td>' + _lkEsc(full ? w.phone : _lkMaskPhone(w.phone)) + '</td><td>' + _lkEsc(w.saleName) + '</td><td>' + _lkEsc(w.posOrderId) + '</td></tr>';
  }).join('') + '</tbody></table></div>';
}
// B7d — Đã bốc GIẤY: admin dán mã trúng → luckyMarkWon (tất cả hoặc không) → khách thấy "Trúng thưởng" trên trang tra cứu.
function _lkMarkCodes(text) { var seen = {}, out = []; String(text || '').split(/[\s,;]+/).forEach(function (x) { var c = x.trim().toUpperCase(); if (c && !seen[c]) { seen[c] = 1; out.push(c); } }); return out; }
function _lkMarkErr(d) {
  var c = d && d.code;
  if (c === 'INVALID') return 'Chưa đánh dấu mã nào. Sửa các mã sau rồi gửi lại: ' + (d.bad || []).map(function (b) { return b.code + ' (' + ({ 'khong co': 'không có trong hệ thống', 'da trung': 'đã trúng rồi', 'chua kich hoat': 'chưa kích hoạt', }[b.why] || 'không hợp lệ') + ')'; }).join(', ') + '.';
  if (c === 'EMPTY') return 'Chưa nhập mã nào.';
  if (c === 'COUNT') return 'Tối đa 100 mã mỗi lần.';
  if (c === 'FORBIDDEN') return 'Chỉ admin mới được đánh dấu trúng.';
  if (c === 'AUTH') return 'Phiên đăng nhập hết hạn — đăng nhập lại rồi xem Lịch sử bốc thăm trước khi gửi lại.';
  if (c === 'BUSY') return 'Hệ thống đang bận, thử lại sau ít giây.';
  return 'Không đánh dấu được. Xem Lịch sử bốc thăm để chắc chắn chưa đánh dấu, rồi thử lại.';
}
function _lkMarkHtml() {
  var M = _lk.dr.mk, cf = M.confirm, h = '<div class="lk-mark"><h4>✍️ Đã bốc giấy? Nhập mã trúng</h4><div class="lk-sub">In danh sách, bốc giấy xong thì dán các mã trúng vào đây (mỗi dòng 1 mã, theo thứ tự giải). Khách tra cứu sẽ thấy “Trúng thưởng”. Chỉ đánh dấu được mã đang Active.</div>' +
    '<div class="lk-f"><label>Mã trúng<textarea id="lk-m-text" rows="4" autocomplete="off" placeholder="T12-ABC123&#10;T12-XYZ789"' + (cf ? ' disabled' : '') + '>' + _lkEsc(M.text) + '</textarea></label>' +
    '<label>Tên giải (không bắt buộc)<input id="lk-m-prize" maxlength="60" autocomplete="off" value="' + _lkEsc(M.prize) + '"' + (cf ? ' disabled' : '') + '></label>';
  if (cf) h += '<div class="lk-msg lk-warn">Đánh dấu <b>' + cf.codes.length + '</b> mã TRÚNG' + (cf.prize ? ' “' + _lkEsc(cf.prize) + '”' : '') + ': ' + _lkEsc(cf.codes.join(', ')) + '. Khách sẽ thấy “Trúng thưởng” trên trang tra cứu và việc này <b>KHÔNG hoàn tác được</b> trên giao diện.</div>' +
    '<button class="btn primary" data-lk="mark-go"' + (M.busy ? ' disabled' : '') + '>✅ Xác nhận đánh dấu</button> <button class="btn" data-lk="mark-cancel"' + (M.busy ? ' disabled' : '') + '>Hủy</button>';
  else h += '<button class="btn primary" data-lk="mark-ask">Đánh dấu trúng…</button>';
  h += '</div>' + (M.busy ? '<div class="lk-msg">Đang đánh dấu…</div>' : '') + (M.err ? '<div class="lk-msg lk-err">' + _lkEsc(M.err) + '</div>' : '');
  if (M.res) h += '<div class="lk-win"><h4>✅ Đã đánh dấu ' + M.res.marked.length + ' mã trúng' + (M.res.prize ? ' — ' + _lkEsc(M.res.prize) : '') + '</h4><div class="lk-tw"><table class="lk-t"><thead><tr><th>Giải</th><th>Mã</th><th>Khách</th><th>SĐT</th></tr></thead><tbody>' + M.res.marked.map(function (w) { return '<tr><td>' + _lkEsc(w.rank) + '</td><td><b>' + _lkEsc(w.code) + '</b></td><td>' + _lkEsc(w.name) + '</td><td>' + _lkEsc(w.phone) + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
  return h + '</div>';
}
function _lkMarkAsk() {
  var M = _lk.dr.mk; _lkEndRead(); M.err = ''; M.res = null; var codes = _lkMarkCodes(M.text);
  if (!codes.length) { M.err = _lkMarkErr({ code: 'EMPTY' }); _lkRenderEnd(); return; }
  if (codes.length > 100) { M.err = _lkMarkErr({ code: 'COUNT' }); _lkRenderEnd(); return; }
  M.confirm = { codes: codes, prize: String(M.prize || '').trim().slice(0, 60) }; _lkRenderEnd();
}
function _lkMarkCancel() { _lk.dr.mk.confirm = null; _lkRenderEnd(); }
async function _lkMarkGo() {
  var M = _lk.dr.mk, cf = M.confirm; if (!cf || M.busy) return;   // chặn bấm 2 lần
  M.busy = true; M.err = ''; _lkRenderEnd();
  try {
    var d = (await _lkPost({ action: 'luckyMarkWon', codes: cf.codes, prize: cf.prize })) || {};
    if (d.ok && Array.isArray(d.marked)) { M.res = d; M.text = ''; M.confirm = null; _lk.dr.hist = null; _lk.dr.codes = null; M.cleared = true; }
    else { M.err = _lkMarkErr(d); M.confirm = null; }
  } catch (e) { M.err = 'Mất kết nối — CÓ THỂ máy chủ đã đánh dấu. Mở “Lịch sử bốc thăm” để kiểm tra TRƯỚC khi gửi lại.'; M.confirm = null; }
  M.busy = false; var cl = !!M.cleared; M.cleared = false; _lkRenderEnd(cl);   // vừa xoá ô nhập → vẽ lại KHÔNG đọc ô cũ (nếu đọc, chữ cũ sẽ hiện lại)
}
function _lkEndHtml() {
  var d0 = _lk.list.data; if (!d0 || !d0.isAdmin) return '';   // server quyết định ai là admin
  var D = _lk.dr, ml = _lkMonthLabel(D.month), h = '<div class="lk-end"><h3>🏆 Cuối tháng: in mã + bốc thăm (admin)</h3>' +
    '<div class="lk-f"><label>Tháng<input id="lk-e-month" type="month" value="' + _lkEsc(D.month) + '"></label><button class="btn" data-lk="end-load"' + (D.load ? ' disabled' : '') + '>📄 Xem mã active của tháng</button></div>';
  if (D.load) h += '<div class="lk-msg">Đang tải…</div>';
  if (D.err) h += '<div class="lk-msg lk-err">' + _lkEsc(D.err) + '</div>';
  if (D.codes) {
    h += '<div class="lk-sub"><b>' + D.codes.length + '</b> mã active tháng ' + _lkEsc(ml) + (D.total > D.codes.length ? ' <span class="lk-err">(CHỈ hiện ' + D.codes.length + '/' + D.total + ' — danh sách bị cắt, đừng in để bốc tay)</span>' : '') + '</div>';
    if (D.codes.length) {
      h += '<button class="btn" data-lk="end-print">🖨 In danh sách (Ctrl+P)</button><div id="lk-print" class="lk-pr"><div class="lk-prh">Mã bốc thăm tháng ' + _lkEsc(ml) + ' — ' + D.codes.length + ' mã (SĐT đã che)</div><div class="lk-grid">' + D.codes.map(function (r) {
        return '<div class="lk-cell"><b>' + _lkEsc(r.code) + '</b><span>' + _lkEsc(_lkMaskPhone(r.phone)) + '</span></div>';
      }).join('') + '</div></div>';
      var cf = D.confirm;
      h += '<div class="lk-draw"><h4>🎲 Bốc thăm</h4><div class="lk-f"><label>Số giải<input id="lk-e-count" type="number" min="1" max="100" step="1" value="' + _lkEsc(D.count) + '"' + (cf ? ' disabled' : '') + '></label>' +
        '<label>Tên giải (không bắt buộc)<input id="lk-e-prize" maxlength="60" autocomplete="off" value="' + _lkEsc(D.prize) + '"' + (cf ? ' disabled' : '') + '></label>' +
        '<label class="lk-ck"><input id="lk-e-uniq" type="checkbox"' + (D.uniq ? ' checked' : '') + (cf ? ' disabled' : '') + '> Mỗi khách chỉ trúng 1 giải</label>';
      if (cf) h += '<div class="lk-msg lk-warn">Bốc <b>' + _lkEsc(cf.count) + '</b> giải' + (cf.prize ? ' “' + _lkEsc(cf.prize) + '”' : '') + (cf.uniq ? ' (mỗi khách 1 giải)' : '') + ' trong <b>' + D.codes.length + '</b> mã active tháng ' + _lkEsc(_lkMonthLabel(cf.month)) + '. Kết quả được ghi vào lịch sử, mã trúng chuyển sang “Trúng” và <b>KHÔNG hoàn tác được</b>.</div>' +
        '<button class="btn primary" data-lk="draw-go"' + (D.busy ? ' disabled' : '') + '>✅ Xác nhận bốc thăm</button> <button class="btn" data-lk="draw-cancel"' + (D.busy ? ' disabled' : '') + '>Hủy</button>';
      else h += '<button class="btn primary" data-lk="draw-ask">🎲 Bốc thăm…</button>';
      h += '</div>' + (D.busy ? '<div class="lk-msg">Đang bốc thăm…</div>' : '') + (D.derr ? '<div class="lk-msg lk-err">' + _lkEsc(D.derr) + '</div>' : '') + '</div>';
    }
  }
  if (D.res) h += '<div class="lk-win"><h4>🎉 Kết quả bốc thăm' + (D.res.prize ? ' — ' + _lkEsc(D.res.prize) : '') + '</h4><div class="lk-sub">Tháng ' + _lkEsc(_lkMonthLabel(D.res.month)) + ' · ' + _lkEsc(D.res.winners.length) + ' giải / ' + _lkEsc(D.res.poolSize) + ' mã · ' + _lkEsc(D.res.drawnAt) + ' · bởi ' + _lkEsc(D.res.drawnBy) + '</div>' + _lkWinnersHtml(D.res.winners, true) + '</div>';
  h += _lkMarkHtml();
  h += '<div class="lk-hist"><button class="btn sm" data-lk="hist-load"' + (D.hbusy ? ' disabled' : '') + '>📜 Lịch sử bốc thăm' + (D.month ? ' (tháng ' + _lkEsc(ml) + ')' : '') + '</button>';
  if (D.hbusy) h += '<div class="lk-msg">Đang tải…</div>';
  if (D.herr) h += '<div class="lk-msg lk-err">' + _lkEsc(D.herr) + '</div>';
  if (D.hist) h += D.hist.length ? D.hist.map(function (g) { return '<details class="lk-hd"><summary>' + _lkEsc(g.drawnAt) + ' · ' + _lkEsc(g.winners.length) + ' giải' + (g.prize ? ' “' + _lkEsc(g.prize) + '”' : '') + ' · ' + _lkEsc(g.drawnBy) + ' · tháng ' + _lkEsc(_lkMonthLabel(g.month)) + '</summary>' + _lkWinnersHtml(g.winners, true) + '</details>'; }).join('') : '<div class="lk-msg">Chưa có lượt bốc thăm nào trong tháng này.</div>';
  return h + '</div></div>';
}
function _lkRenderEnd(noRead) { if (!noRead) _lkEndRead(); var e = document.getElementById('lk-end'); if (e) e.innerHTML = _lkEndHtml(); }
function _lkEndMonthChanged() {   // đổi tháng → bỏ danh sách/xác nhận/kết quả cũ (tránh bốc nhầm tháng)
  var e = document.getElementById('lk-e-month'), m = e ? String(e.value || '') : '';
  var keep = { count: _lk.dr.count, prize: _lk.dr.prize, uniq: _lk.dr.uniq }; _lk.dr = Object.assign(_lkDrNew(), keep); _lk.dr.month = /^\d{4}-\d{2}$/.test(m) ? m : _lkToday().slice(0, 7); _lkRenderEnd();
}
async function _lkEndLoad() {
  var D = _lk.dr; if (D.load) return;
  var e = document.getElementById('lk-e-month'), m = e ? String(e.value || '') : D.month;
  if (!/^\d{4}-\d{2}$/.test(m)) { D.err = 'Chọn tháng trước.'; _lkRenderEnd(); return; }
  D.month = m; D.load = true; D.err = ''; D.codes = null; D.confirm = null; D.derr = ''; D.res = null; _lkRenderEnd();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('no gas');
    var r = await fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=luckyList&token=' + encodeURIComponent(_lkTok()) + '&month=' + encodeURIComponent(m) + '&status=active', { redirect: 'follow' }), d = await r.json();
    if (d && d.ok && Array.isArray(d.rows)) { D.codes = d.rows.filter(function (x) { return x.status === 'active'; }).slice().reverse(); D.total = Number(d.total) || D.codes.length; }   // luckyList trả mới nhất trước → đảo lại cho in theo thứ tự tạo
    else D.err = (d && d.code === 'AUTH') ? 'Phiên đăng nhập hết hạn — đăng nhập lại rồi thử lại.' : 'Không tải được danh sách mã.';
  } catch (er) { D.err = 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'; }
  D.load = false; _lkRenderEnd();
}
function _lkDrawAsk() {
  var D = _lk.dr; _lkEndRead(); D.derr = ''; D.res = null;
  var n = Number(D.count);
  if (!(D.codes && D.codes.length)) { D.derr = 'Chưa có mã active để bốc.'; _lkRenderEnd(); return; }
  if (!(n >= 1 && n === Math.floor(n) && n <= 100)) { D.derr = _lkDrawErr({ code: 'COUNT' }); _lkRenderEnd(); return; }
  if (n > D.codes.length) { D.derr = 'Số giải (' + n + ') nhiều hơn số mã active (' + D.codes.length + ').'; _lkRenderEnd(); return; }
  D.confirm = { month: D.month, count: n, prize: String(D.prize || '').trim().slice(0, 60), uniq: !!D.uniq }; _lkRenderEnd();
}
function _lkDrawCancel() { _lk.dr.confirm = null; _lkRenderEnd(); }
async function _lkDrawGo() {
  var D = _lk.dr, cf = D.confirm; if (!cf || D.busy) return;   // chặn bấm 2 lần: mỗi lần xác nhận chỉ bốc 1 lượt
  D.busy = true; D.derr = ''; _lkRenderEnd();
  try {
    var r = await _lkPost({ action: 'luckyDraw', month: cf.month, count: cf.count, prize: cf.prize, uniquePhone: cf.uniq }), d = r || {};
    if (d.ok && Array.isArray(d.winners)) { D.res = d; D.confirm = null; D.hist = null; D.codes = null; }
    else { D.derr = _lkDrawErr(d); D.confirm = null; }
  } catch (e) { D.derr = 'Mất kết nối khi bốc — CÓ THỂ máy chủ đã bốc. Mở “Lịch sử bốc thăm” để kiểm tra TRƯỚC khi bốc lại.'; D.confirm = null; }
  D.busy = false; _lkRenderEnd();
}
async function _lkHistLoad() {
  var D = _lk.dr; if (D.hbusy) return; D.hbusy = true; D.herr = ''; _lkRenderEnd();
  try {
    var r = await fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=luckyDrawHistory&token=' + encodeURIComponent(_lkTok()) + (D.month ? '&month=' + encodeURIComponent(D.month) : ''), { redirect: 'follow' }), d = await r.json();
    if (d && d.ok && Array.isArray(d.draws)) D.hist = d.draws; else { D.hist = null; D.herr = (d && d.code === 'FORBIDDEN') ? 'Chỉ admin xem được lịch sử.' : 'Không tải được lịch sử.'; }
  } catch (e) { D.hist = null; D.herr = 'Không kết nối được máy chủ.'; }
  D.hbusy = false; _lkRenderEnd();
}
function _lkEndPrint() { try { if (typeof window !== 'undefined' && window.print) window.print(); } catch (e) {} }

function _lkRender() {
  var w = document.getElementById('xt-wrap-lucky'); if (!w) return;
  if (!w._lkBound) {
    w._lkBound = true; w.addEventListener('click', _lkOnClick);
    w.addEventListener('keydown', function (e) { if (e.key === 'Enter' && /^lk-(phone|name)$/.test(e.target.id)) _lkCreate(false); });
    w.addEventListener('change', function (e) { if (/^lk-f-(month|status)$/.test(e.target.id)) _lkLoadList(); else if (e.target.id === 'lk-e-month') _lkEndMonthChanged(); });
    w.addEventListener('input', function (e) { if (e.target.id === 'lk-f-q') { _lkReadFilters(); _lkRenderListBody(); } });
  }
  if (!_lk.date) _lk.date = _lkToday();
  w.innerHTML = _lkShellHtml(); _lkRenderAdmin(); _lkRenderEnd();
  if (!_lk.list.data && !_lk.list.busy) _lkLoadList();
  if (!_lk.rl.data && !_lk.rl.busy) _lkRqLoad();
}
// Mục menu cho MỌI tài khoản đã đăng nhập (js/29). Bấm → luckyOpen_ tạo tab rồi chuyển tới. Đổi/thoát tài khoản thì gỡ tab và xoá mã đang hiện trên máy.
function luckyOpen_() {
  if (!_lkLoggedIn() || typeof registerExtraTab !== 'function') return;
  if (!_EXTRA_TABS.lucky) registerExtraTab('lucky', '🎁 Mã bốc thăm', function () { _lkRender(); });
  switchTab('lucky', document.querySelector('[data-bar-id="lucky"]') || document.createElement('div'));
}
function _lkCleanup() {
  if (_lkLoggedIn() || typeof _EXTRA_TABS === 'undefined' || !_EXTRA_TABS.lucky) return;
  delete _EXTRA_TABS.lucky; _lk.res = null; _lk.err = ''; _lk.phone = ''; _lk.name = ''; _lk.busy = false; _lk.list = { data: null, err: '', busy: false }; _lk.admMsg = ''; _lk.dr = _lkDrNew(); _lk.lf = { month: _lkToday().slice(0, 7), status: '', q: '' };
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
var _lkh = { busy: false, err: '', dup: false, res: null, copied: false, rqRes: null, rqBusy: false, rqErr: '', rqReason: '', last: null };   // last = {phone,date,n} của lần tạo vừa bị DUP (để xin duyệt đúng khách)
function _lkhResHtml() {
  if (_lkh.rqRes) return '<div class="lkh-ok"><div class="lkh-sub">✅ Đã gửi quản lý duyệt (mã yêu cầu ' + _lkEsc(_lkh.rqRes.reqId) + '). Duyệt hay từ chối đều có thông báo ở chuông 🔔.</div> <button class="btn sm" onclick="luckyHomeClear_()">✕ Đóng</button></div>';
  if (_lkh.err) return '<div class="lkh-msg lkh-err">' + _lkEsc(_lkh.err) + (_lkh.dup && _lkIsAdmin() ? ' <button class="btn sm" onclick="luckyHomeCreate_(true)">Tạo thêm lô</button>' : '') + '</div>' + (_lkh.dup && !_lkIsAdmin() && _lkh.last ? _lkhRqHtml() : '');
  if (_lkh.busy) return '<div class="lkh-msg">Đang tạo mã…</div>';
  var r = _lkh.res; if (!r) return '';
  var codes = (r.codes || []).map(function (c) { return '<b class="lkh-code">' + _lkEsc(c) + '</b>'; }).join(' ');
  return '<div class="lkh-ok"><div class="lkh-sub">Đã tạo ' + (r.codes || []).length + ' mã (chờ — tự active khi đơn lên POS): ' + codes + '</div>' +
    '<pre class="lkh-text">' + _lkEsc(r.text) + '</pre>' +
    '<button class="btn primary sm" onclick="luckyHomeCopy_()">' + (_lkh.copied ? '✓ Đã copy' : '📋 Copy câu gửi khách') + '</button> <button class="btn sm" onclick="luckyHomeClear_()">✕ Đóng</button></div>';
}
function _lkhRqHtml() {   // sale gặp DUP ở ô nhanh trang chủ → ghi lý do + gửi quản lý duyệt (cùng luồng với tab Mã bốc thăm)
  return '<div class="lkh-rq" style="margin-top:6px"><input id="lkh-rq-reason" maxlength="200" autocomplete="off" placeholder="Lý do xin thêm mã (vd: khách mua thêm 1 nhẫn)" value="' + _lkEsc(_lkh.rqReason) + '" style="min-width:220px"> ' +
    '<button class="btn primary sm" onclick="luckyHomeRequest_()"' + (_lkh.rqBusy ? ' disabled' : '') + '>' + (_lkh.rqBusy ? 'Đang gửi…' : '📨 Gửi quản lý duyệt') + '</button>' + (_lkh.rqErr ? '<div class="lkh-msg lkh-err">' + _lkEsc(_lkh.rqErr) + '</div>' : '') + '</div>';
}
async function luckyHomeRequest_() {
  if (_lkh.rqBusy || !_lkh.last) return;
  var re = document.getElementById('lkh-rq-reason'); _lkh.rqReason = String(re && re.value || '').replace(/\s+/g, ' ').trim(); _lkh.rqErr = '';
  if (_lkh.rqReason.length < 5) { _lkh.rqErr = _lkRqErr({ code: 'REASON' }); _lkhRender(); return; }
  _lkh.rqBusy = true; _lkhRender();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('no gas');
    var d = await _lkPost({ action: 'luckyRequest', phone: _lkh.last.phone, date: _lkh.last.date, n: _lkh.last.n, reason: _lkh.rqReason });
    if (d && d.ok) { _lkh.rqRes = d; _lkh.err = ''; _lkh.dup = false; _lkh.rqReason = ''; _lk.rl.data = null; var pe = document.getElementById('lkh-phone'); if (pe) pe.value = ''; }
    else _lkh.rqErr = _lkRqErr(d || {});
  } catch (e) { _lkh.rqErr = 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại (xem tab Mã bốc thăm trước khi gửi lần nữa).'; }
  _lkh.rqBusy = false; _lkhRender();
}
function _lkhRender() {
  var e = document.getElementById('lkh-res'); if (e) e.innerHTML = _lkhResHtml();
  var b = document.getElementById('lkh-go'); if (b) b.disabled = !!_lkh.busy;
}
async function luckyHomeCreate_(force) {
  if (_lkh.busy) return;   // chặn bấm 2 lần liên tiếp
  var pe = document.getElementById('lkh-phone'), ne = document.getElementById('lkh-n');
  var phone = String(pe && pe.value || '').trim(), n = Number(ne && ne.value) || 3;
  _lkh.err = ''; _lkh.dup = false; _lkh.res = null; _lkh.copied = false; _lkh.rqRes = null; _lkh.rqErr = ''; _lkh.last = null;
  if (!/^\+?[\d\s.\-()]{9,}$/.test(phone) || phone.replace(/\D/g, '').length < 9) { _lkh.err = _lkErrText({ code: 'PHONE' }); _lkhRender(); return; }
  if (!(n >= 1 && n <= 5)) { _lkh.err = _lkErrText({ code: 'N' }); _lkhRender(); return; }
  var date = _lkToday();
  _lkh.busy = true; _lkhRender();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('Chưa cấu hình địa chỉ GAS.');
    var body = { action: 'luckyCreate', token: _lkTok(), phone: phone, date: date, n: n }; if (force === true) body.force = true;
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify(body) }), d = await r.json();
    if (d && d.ok && Array.isArray(d.codes) && d.codes.length) { _lkh.res = d; if (pe) pe.value = ''; _lk.list.data = null; }   // xong → xoá ô SĐT (tránh bấm tạo lại trùng), danh sách tab đầy đủ sẽ tải lại
    else { _lkh.err = _lkErrText(d || {}, date); _lkh.dup = !!(d && d.code === 'DUP'); if (_lkh.dup) _lkh.last = { phone: phone, date: date, n: n }; }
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
function luckyHomeClear_() { _lkh.res = null; _lkh.err = ''; _lkh.dup = false; _lkh.copied = false; _lkh.rqRes = null; _lkh.rqErr = ''; _lkh.last = null; _lkhRender(); }

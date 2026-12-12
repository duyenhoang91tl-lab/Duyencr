// ════════════════════════════════════════════════════════════════════
//  HỒ SƠ KHÁCH → "+ Thêm đơn hàng" / "🛒 Tạo đơn" MỞ ĐÚNG MÀN ➕ TẠO ĐƠN (js/99-d), có sẵn SĐT + tên khách.
//  NGUYÊN NHÂN GỐC (Duyên 28/11): nút "+ Thêm đơn hàng" ở tab Lịch sử đơn của hồ sơ vẫn mở form cũ chỉ có Sản phẩm / Doanh thu gõ tay,
//  KHÔNG chọn sản phẩm từ bảng giá, không địa chỉ/ship/khuyến mãi/điểm/thẻ POS — khác hẳn đơn tạo ở màn Tạo đơn nên số liệu sai.
//  Form cũ (addManualOrder) GIỮ NGUYÊN trong DOM làm dự phòng (nếu file này/js/99-d không nạp, nút tự rơi về form cũ).
//  Nạp SAU js/99-d-crm-order.js. Gỡ = xoá file + thẻ <script> + 2 chỗ gọi (js/03, js/33) tự rơi về form cũ.
// ════════════════════════════════════════════════════════════════════
function _coOpenFromProfile(phone){
  var ph = String(phone == null ? '' : phone).replace(/\D/g, '');
  if (typeof _coNew !== 'function' || typeof switchTab !== 'function') return false;   // thiếu js/99-d → để nơi gọi dùng form cũ
  try { if (typeof closeDp === 'function') closeDp(); } catch(e){}
  var bar = document.querySelector('#data-view .tabs .tab[data-bar-id="taodon"]');
  try { if (bar) bar.click(); else switchTab('taodon', document.querySelector('.tab')); } catch(e){ console.warn('[taodon]', e); return false; }
  try {
    _coNew();                                  // đơn trống (giữ sale/CS/nguồn đã chọn lần trước)
    _co.phone = ph;
    try { var lead = (typeof careLeads !== 'undefined' && careLeads) ? careLeads[ph] : null; if (lead && lead.cs && !_co.source) _co.source = 'Chăm sóc'; } catch(e2){}
    _coRender();
    _coFillCustomer();                         // điền tên/người nhận theo SĐT (có sẵn trên máy, thiếu thì hỏi GAS)
    if (typeof _coLoyLoad === 'function') _coLoyLoad();   // điểm tích luỹ của khách
  } catch(e){ console.warn('[taodon prefill]', e); }
  return true;
}

// ĐƠN MẪU "🧾 Lên đơn chuẩn" (js/99-j) → màn Tạo đơn điền sẵn. Trả '' nếu mở được (hoặc người dùng không muốn thay đơn đang soạn), ngược lại chuỗi lỗi.
async function _coOpenFromBrief(b){
  if (typeof _coNew !== 'function' || typeof switchTab !== 'function') return 'Chưa tải được màn Tạo đơn — tải lại trang.';
  if (_co.busy) return 'Màn Tạo đơn đang lưu một đơn — chờ xong rồi bấm lại.';
  var same = !_co.saved && !!_co.brief && _co.brief.briefId === b.briefId;   // đang soạn dở đúng đơn mẫu này → mở lại, giữ nguyên
  if (!same && !_co.saved && (_co.items.length || _co.phone)){
    var q = 'Màn Tạo đơn đang soạn dở một đơn khác. Thay bằng đơn mẫu ' + b.briefId + '?';
    if (!((typeof uiConfirm === 'function') ? await uiConfirm(q) : confirm(q))) return '';
  }
  var bar = document.querySelector('#data-view .tabs .tab[data-bar-id="taodon"]');
  if (bar) bar.click(); else switchTab('taodon', document.querySelector('.tab'));
  if (same) return '';
  _coNew();
  var ph = String(b.phone || '').replace(/\D/g, '');
  Object.assign(_co, { brief: b, phone: ph, recvPhone: ph, custName: b.custName || '', recvName: b.custName || '', address: b.address || '', saleName: b.saleName || '',
    shipFee: Number(b.shipFee) || 0, paid: Number(b.deposit) || 0, note: 'Đơn mẫu ' + b.briefId + (b.note ? ' — ' + b.note : '') });
  _coRender();
  _coFillCustomer();
  if (typeof _coLoyLoad === 'function') _coLoyLoad();
  return '';
}

// ════════════════════════════════════════════════════════════════════
//  ĐƠN CÁC KÊNH → "🧾 Lên đơn CRM" (B5, Duyên 27/11): mở màn ➕ TẠO ĐƠN điền sẵn từ nhiệm vụ (SĐT, tên, kênh, sale ban đầu, số tiền cọc đã CK, ghi chú) và gắn `kenhId`
//  để máy chủ ghi liên kết hai chiều. Sản phẩm KHÔNG tự điền (người lên đơn chọn từ bảng giá, khung 🔗 nhắc lại sản phẩm + ghi chú chia tỷ lệ sale ghi).
// ════════════════════════════════════════════════════════════════════
function _coOpenFromKenh(o){
  o = o || {};
  if (typeof _coNew !== 'function' || typeof switchTab !== 'function') return false;
  var ph = String(o.phone == null ? '' : o.phone).replace(/\D/g, '');
  try { var bar = document.querySelector('#data-view .tabs .tab[data-bar-id="taodon"]'); if (bar) bar.click(); else switchTab('taodon', document.querySelector('.tab')); } catch(e){ console.warn('[taodon]', e); return false; }
  try {
    _coNew();
    _co.phone = ph; _co.custName = String(o.custName || ''); _co.source = String(o.kenh || _co.source || ''); _co.saleName = String(o.saleName || _co.saleName || '');
    _co.paid = Math.max(0, Number(o.deposit) || 0);
    _co.note = ('Đơn kênh ' + (o.maBoDem || ('#' + o.id)) + (o.description ? ' — ' + String(o.description) : '')).slice(0, 400);
    _co.kenhId = String(o.id || '');
    _co.kenhInfo = { maBoDem: o.maBoDem || '', product: o.product || '', splitNote: o.splitNote || '', phanLoai: o.phanLoai || '', deposit: Number(o.deposit) || 0, total: Number(o.total) || 0 };
    _coRender();
    if (typeof _coFillCustomer === 'function') _coFillCustomer();
    if (typeof _coLoyLoad === 'function') _coLoyLoad();
  } catch(e){ console.warn('[taodon from kenh]', e); return false; }
  return true;
}

// ════════════════════════════════════════════════════════════════════
//  TAB 🎫 TICKET (mục 11b, web) — gộp vào file này (không thêm script: trần scriptTags ở tools/test-budget.js).
//  Backend: GAS ticketList / ticketSave / ticketDone (sheet "Ticket"). Hạn xử lý + trễ do SERVER tính (sla.state); quyền xem/đóng do SERVER quyết.
//  Người được giao = cấu hình Settings ticketConfig.owners (chưa điền → người tạo). Gỡ = xoá khối này + id 'ticket' trong js/29.
// ════════════════════════════════════════════════════════════════════
var _tkt = { data: null, status: 'open', loading: false, err: '', seq: 0, busy: false };
function _tktEsc(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function _tktTok(){ try { return localStorage.getItem('ome_sess_token') || ''; } catch(e){ return ''; } }
function _tktDmyHm(ms){ var n = Number(ms); if (!n) return ''; var d = new Date(n), p = function(x){ return String(x).padStart(2, '0'); }; return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
function _tktLeft(min){ min = Math.max(0, Math.round(min)); var h = Math.floor(min / 60), m = min % 60; return h >= 24 ? Math.floor(h / 24) + ' ngày ' + (h % 24) + ' giờ' : (h ? h + ' giờ ' : '') + m + ' phút'; }
function _tktSlaHtml(t){
  var s = t.sla || {}, chip = function(txt, bg, fg){ return '<span style="display:inline-block;padding:1px 8px;border-radius:10px;font-size:11px;font-weight:600;background:' + bg + ';color:' + fg + '">' + txt + '</span>'; };
  if (s.state === 'overdue') return chip('⚠ Trễ ' + _tktLeft(s.overdueMinutes), '#fee2e2', '#b91c1c') + ((t.escalateTo || []).length ? ' <span style="font-size:11px;color:#b91c1c">báo: ' + _tktEsc(t.escalateTo.join(', ')) + '</span>' : '');
  if (s.state === 'open') return chip('Còn ' + _tktLeft(s.remainingMinutes), '#dcfce7', '#166534');
  if (s.state === 'done_ontime') return chip('✓ Xong đúng hạn', '#dcfce7', '#166534');
  if (s.state === 'done_late') return chip('✓ Xong trễ ' + _tktLeft(s.overdueMinutes), '#ffedd5', '#9a3412');
  return '';
}
function _tktListHtml(){
  if (_tkt.loading && !_tkt.data) return '<div style="color:var(--muted);padding:14px">Đang tải…</div>';
  if (_tkt.err) return '<div style="color:#dc2626;padding:14px">' + _tktEsc(_tkt.err) + '</div>';
  var rows = (_tkt.data && _tkt.data.rows) || [];
  if (_tkt.status !== 'all') rows = rows.filter(function(t){ return t.status === _tkt.status; });
  if (!rows.length) return '<div style="color:var(--muted);padding:14px">Không có ticket.</div>';
  return rows.map(function(t){
    var who = 'tạo bởi ' + _tktEsc(t.createdBy) + ' · giao ' + _tktEsc(t.assignee || '—') + ' · hạn ' + _tktEsc(_tktDmyHm(t.dueAt));
    return '<div style="border:1px solid ' + (t.sla && t.sla.state === 'overdue' ? '#fca5a5' : 'var(--border)') + ';border-radius:8px;padding:8px 10px;margin-bottom:6px">' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>' + _tktEsc(t.typeLabel) + '</b> · ' + _tktEsc(t.title) + ' ' + _tktSlaHtml(t) +
      (t.status === 'open' ? ' <button class="btn sm" style="margin-left:auto" data-id="' + _tktEsc(t.id) + '" onclick="_tktDone(this.dataset.id)">Đóng</button>' : '') + '</div>' +
      '<div style="font-size:12px;color:var(--muted);margin-top:2px">' + (t.phone ? _tktEsc(t.custName ? t.custName + ' · ' : '') + _tktEsc(t.phone) + ' · ' : '') + who + '</div>' +
      (t.note ? '<div style="font-size:12px;margin-top:2px">' + _tktEsc(t.note) + '</div>' : '') +
      (t.status === 'done' ? '<div style="font-size:12px;color:var(--muted);margin-top:2px">Đóng bởi ' + _tktEsc(t.doneBy) + ' lúc ' + _tktEsc(_tktDmyHm(t.doneAt)) + (t.doneNote ? ' — ' + _tktEsc(t.doneNote) : '') + '</div>' : '') + '</div>';
  }).join('');
}
function _tktRender(){
  var w = document.getElementById('xt-wrap-ticket'); if (!w) return;
  var d = _tkt.data, types = (d && d.types) || { khieu_nai: 'Khiếu nại', ho_tro: 'Hỗ trợ', doi_tra: 'Đổi trả', danh_bong: 'Đánh bóng', bao_hanh: 'Bảo hành', kiem_dinh: 'Kiểm định' };
  var tb = function(label, k){ return '<button class="btn sm' + (_tkt.status === k ? ' primary' : '') + '" onclick="_tktSetStatus(\'' + k + '\')">' + label + '</button>'; };
  var inp = 'padding:6px 8px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--card,#fff);color:inherit;box-sizing:border-box';
  w.innerHTML = '<div style="padding:14px 18px"><div style="font-size:18px;font-weight:700;margin-bottom:4px">🎫 Ticket' + (d && d.overdue ? ' <span style="font-size:12px;color:#b91c1c">· ' + d.overdue + ' trễ hạn</span>' : '') + '</div>' +
    _tkcHtml(types) + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px">' + tb('Đang mở', 'open') + tb('Đã đóng', 'done') + tb('Tất cả', 'all') + '<button class="btn sm" onclick="_tktLoad()">↻ Làm mới</button></div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:12px;padding:8px;background:var(--surface2);border-radius:8px">' +
    '<select id="tk-type" style="' + inp + '">' + Object.keys(types).map(function(k){ return '<option value="' + _tktEsc(k) + '">' + _tktEsc(types[k]) + '</option>'; }).join('') + '</select>' +
    '<input id="tk-title" placeholder="Tiêu đề *" style="' + inp + ';flex:1 1 200px"><input id="tk-phone" placeholder="SĐT khách" value="' + _tktEsc(_tkt.prefill || '') + '" style="' + inp + ';width:130px"><input id="tk-note" placeholder="Ghi chú" style="' + inp + ';flex:1 1 180px">' +
    (d && d.canManage ? '<input id="tk-assignee" placeholder="Giao cho (tuỳ chọn)" style="' + inp + ';width:150px">' : '') +
    '<button class="btn primary" onclick="_tktCreate()">＋ Tạo ticket</button></div>' +
    '<div id="tk-list">' + _tktListHtml() + '</div></div>';
}
// ── ⚙ Cài luồng ticket (CHỈ ADMIN): Duyên tự cài hạn xử lý / người được giao / người được báo khi trễ / giờ làm việc → Settings 'ticketConfig' (GAS chỉ cho admin ghi).
// owners[loại] = [người được giao, ...người được báo thêm khi trễ]; báo thêm mà thiếu người được giao thì KHÔNG lưu (người đầu tiên sẽ bị coi là người được giao).
var _TKC = { khieu_nai: 24, ho_tro: 24, doi_tra: 72, danh_bong: 72, bao_hanh: 168, kiem_dinh: 168 };
function _tkcMin(hm){ var p = String(hm).split(':'); return (+p[0]) * 60 + (+p[1]); }
function _tkcFromRaw(raw){
  var o = raw; if (typeof raw === 'string'){ try { o = JSON.parse(raw); } catch(e){ o = null; } } o = (o && typeof o === 'object') ? o : {};
  var c = { dueHours: {}, owners: o.owners || {}, officeStart: /^\d{1,2}:\d{2}$/.test(o.officeStart) ? o.officeStart : '08:00', officeEnd: /^\d{1,2}:\d{2}$/.test(o.officeEnd) ? o.officeEnd : '17:00', inHoursMinutes: Number(o.inHoursMinutes) > 0 ? Number(o.inHoursMinutes) : 30, offHoursMinutes: Number(o.offHoursMinutes) > 0 ? Number(o.offHoursMinutes) : 120 };
  Object.keys(_TKC).forEach(function(k){ var h = Number((o.dueHours || {})[k]); c.dueHours[k] = h > 0 ? h : _TKC[k]; }); return c;
}
// v = {h:{loại:giờ}, a:{loại:người giao}, n:{loại:'tên1, tên2'}, os, oe, im, fm} → { cfg } hoặc { err }
function _tkcBuild(v){
  var cfg = { dueHours: {}, owners: {}, officeStart: String(v.os || '').trim(), officeEnd: String(v.oe || '').trim(), inHoursMinutes: Number(v.im), offHoursMinutes: Number(v.fm) }, k;
  if (!/^\d{1,2}:\d{2}$/.test(cfg.officeStart) || !/^\d{1,2}:\d{2}$/.test(cfg.officeEnd) || _tkcMin(cfg.officeEnd) <= _tkcMin(cfg.officeStart)) return { err: 'Giờ làm việc không hợp lệ (bắt đầu phải trước kết thúc).' };
  if (!(cfg.inHoursMinutes > 0) || !(cfg.offHoursMinutes > 0)) return { err: 'Phút trả lời phải lớn hơn 0.' };
  for (k in _TKC){
    var h = Number((v.h || {})[k]); if (!(h > 0)) return { err: 'Hạn xử lý của "' + k + '" phải lớn hơn 0 giờ.' }; cfg.dueHours[k] = h;
    var a = String((v.a || {})[k] || '').trim(), ex = String((v.n || {})[k] || '').split(',').map(function(x){ return x.trim(); }).filter(Boolean), seen = {}, list = [];
    if (ex.length && !a) return { err: 'Loại "' + k + '": nhập NGƯỜI ĐƯỢC GIAO trước khi nhập người được báo thêm.' };
    [a].concat(ex).forEach(function(n){ var f = n.toLowerCase(); if (n && !seen[f]){ seen[f] = 1; list.push(n); } });
    if (list.length) cfg.owners[k] = list;
  }
  return { cfg: cfg };
}
function _tkcIsAdmin(){ return typeof currentUser !== 'undefined' && !!currentUser && currentUser.role === 'admin'; }
function _tkcHtml(types){
  if (!_tkcIsAdmin()) return '';
  var inp = 'padding:5px 7px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--card);color:inherit;box-sizing:border-box', c = _tkt.cfg;
  var h = '<div style="margin-bottom:10px"><button class="btn sm" onclick="_tkcToggle()">⚙ Cài luồng ticket' + (_tkt.cfgOpen ? ' ▲' : ' ▼') + '</button></div>';
  if (!_tkt.cfgOpen) return h;
  if (!c) return h + '<div style="color:var(--muted);padding:6px">Đang tải…</div>';
  h += '<div style="padding:10px;margin-bottom:12px;border:1px solid var(--border);border-radius:8px"><div style="overflow-x:auto"><table style="border-collapse:collapse;font-size:13px"><thead><tr><th style="text-align:left;padding:4px 6px">Loại</th><th style="padding:4px 6px">Hạn (giờ)</th><th style="padding:4px 6px">Người được giao</th><th style="padding:4px 6px">Báo thêm khi trễ</th></tr></thead><tbody>';
  Object.keys(_TKC).forEach(function(k){
    var ow = (c.owners && c.owners[k]) || [];
    h += '<tr><td style="padding:3px 6px">' + _tktEsc((types && types[k]) || k) + '</td><td style="padding:3px 6px"><input id="tkc-h-' + k + '" type="number" min="1" value="' + _tktEsc(c.dueHours[k]) + '" style="' + inp + ';width:70px"></td>' +
      '<td style="padding:3px 6px"><input id="tkc-a-' + k + '" value="' + _tktEsc(ow[0] || '') + '" style="' + inp + ';width:150px"></td><td style="padding:3px 6px"><input id="tkc-n-' + k + '" value="' + _tktEsc(ow.slice(1).join(', ')) + '" style="' + inp + ';width:220px" placeholder="tên, tên"></td></tr>';
  });
  return h + '</tbody></table></div><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px;font-size:13px">Giờ làm việc <input id="tkc-os" value="' + _tktEsc(c.officeStart) + '" style="' + inp + ';width:64px"> – <input id="tkc-oe" value="' + _tktEsc(c.officeEnd) + '" style="' + inp + ';width:64px">' +
    ' · Trả lời tin: trong giờ <input id="tkc-im" type="number" min="1" value="' + _tktEsc(c.inHoursMinutes) + '" style="' + inp + ';width:64px"> phút, ngoài giờ <input id="tkc-fm" type="number" min="1" value="' + _tktEsc(c.offHoursMinutes) + '" style="' + inp + ';width:64px"> phút <button class="btn sm primary" onclick="_tkcSave()">💾 Lưu</button></div></div>';
}
function _tkcToggle(){ _tkt.cfgOpen = !_tkt.cfgOpen; _tktRender(); if (_tkt.cfgOpen && !_tkt.cfg) _tkcLoad(); }
async function _tkcLoad(){
  try { var r = await fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=getSetting&key=ticketConfig', { redirect:'follow' }), d = await r.json(); _tkt.cfg = _tkcFromRaw(d && d.value); }
  catch(e){ _tkt.cfg = _tkcFromRaw(null); }
  _tktRender();
}
async function _tkcSave(){
  var g = function(id){ var e = document.getElementById(id); return e ? e.value : ''; }, v = { h: {}, a: {}, n: {}, os: g('tkc-os'), oe: g('tkc-oe'), im: g('tkc-im'), fm: g('tkc-fm') };
  Object.keys(_TKC).forEach(function(k){ v.h[k] = g('tkc-h-' + k); v.a[k] = g('tkc-a-' + k); v.n[k] = g('tkc-n-' + k); });
  var b = _tkcBuild(v); if (b.err){ toast('❌ ' + b.err); return; }
  if (await _tktPost({ action:'setSetting', key:'ticketConfig', value: JSON.stringify(b.cfg) })){ _tkt.cfg = b.cfg; toast('✓ Đã lưu luồng ticket'); _tktRender(); }
}
function _tktSetStatus(k){ _tkt.status = k; _tktRender(); }
async function _tktLoad(){
  var my = ++_tkt.seq; _tkt.loading = true; _tkt.err = ''; _tktRender();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('Chưa cấu hình địa chỉ GAS.');
    var r = await fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=ticketList&token=' + encodeURIComponent(_tktTok()), { redirect:'follow' }), d = await r.json();
    if (my !== _tkt.seq) return;
    if (d && d.ok) _tkt.data = d; else _tkt.err = (d && (d.error || d.message)) || 'GAS chưa có action ticketList — cần deploy lại GAS.';
  } catch(e){ if (my !== _tkt.seq) return; _tkt.err = 'Lỗi kết nối: ' + (e && e.message || e); }
  _tkt.loading = false; _tktRender();
}
async function _tktPost(body){
  if (_tkt.busy) return false; _tkt.busy = true; body.token = _tktTok();
  try { var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify(body) }), j = await r.json(); if (!j || !j.ok){ toast('❌ ' + ((j && j.error) || 'Không lưu được')); return false; } return true; }
  catch(e){ toast('❌ Lỗi: ' + e.message); return false; } finally { _tkt.busy = false; }
}
async function _tktCreate(){
  var g = function(id){ var e = document.getElementById(id); return e ? e.value : ''; };
  if (!String(g('tk-title')).trim()){ toast('Nhập tiêu đề ticket'); return; }
  if (await _tktPost({ action:'ticketSave', type: g('tk-type'), title: g('tk-title'), phone: g('tk-phone'), note: g('tk-note'), assignee: g('tk-assignee') })){ toast('✓ Đã tạo ticket'); await _tktLoad(); }
}
async function _tktDone(id){
  var note = prompt('Ghi chú xử lý (tuỳ chọn):', ''); if (note === null) return;
  if (await _tktPost({ action:'ticketDone', id: id, note: note })){ toast('✓ Đã đóng ticket'); await _tktLoad(); }
}
// Hồ sơ khách → nút "🎫 Ticket": mở tab Ticket, điền sẵn SĐT, con trỏ vào ô Tiêu đề. Thiếu tab/hàm → trả false.
function _tktOpenFromProfile(phone){
  var ph = String(phone == null ? '' : phone).replace(/\D/g, '');
  if (typeof switchTab !== 'function' || typeof registerExtraTab !== 'function') return false;
  try { if (typeof closeDp === 'function') closeDp(); } catch(e){}
  _tkt.prefill = ph;
  var bar = document.querySelector('#data-view .tabs .tab[data-bar-id="ticket"]');
  try { if (bar) bar.click(); else switchTab('ticket', document.querySelector('.tab')); } catch(e){ console.warn('[ticket]', e); return false; }
  _tktRender(); setTimeout(function(){ var t = document.getElementById('tk-title'); if (t && t.focus) t.focus(); }, 50);
  return true;
}
if (typeof registerExtraTab === 'function') registerExtraTab('ticket', '🎫 Ticket', function(){ if (_tkt.data) _tktRender(); _tktLoad(); });

// ════════════════════════════════════════════════════════════════════
//  ĐƠN MẪU — BƯỚC 1 CỦA LUỒNG LÊN ĐƠN 2 BƯỚC (web): tab "📝 Đơn mẫu" (Duyên chốt 30/11).
//  Sale KHÔNG lên đơn chuẩn trực tiếp: điền đơn mẫu theo bảng quy trình (tên-SĐT-địa chỉ, thông tin đơn, phân loại thanh toán, giá trị cọc = số tiền KH đã CK,
//  tổng giá trị đơn KHÔNG gồm ship, tệp đính kèm) → "Chuyển tiếp" → THÔNG BÁO bộ phận lên đơn → họ check rồi lên đơn chuẩn ở ➕ Tạo đơn (bước 3 của kế hoạch).
//  Backend: GAS crmBriefs / crmBriefSave / crmBriefForward / crmBriefStatus (sheet riêng "Đơn mẫu"). Gỡ = xoá file này + thẻ <script> + id 'donmau' trong js/29.
// ════════════════════════════════════════════════════════════════════
var _dm = { f: null, list: [], entry: false, loading: false, err: '', msg: '', msgOk: true, busy: false, editId: '', refKey: '', loaded: false };
var DM_CLASSES = ['Thanh toán toàn bộ', 'Cọc trước', 'Thu COD'];
var DM_ATT = [['persuasion', 'Thông tin Sale đã thuyết phục KH CK (link ảnh/ghi chú)'], ['handsize', 'Hình ảnh size tay của KH (link)'], ['product', 'Hình ảnh sản phẩm (link)']];
var DM_HINT = 'Tên sản phẩm (nhẫn/túi: mắt cổ ghi rõ kiểu nơ hay tiền…), số lượng kèm giá từng SP, chất liệu (type A/ type B), loại vàng (10k-14k…), màu đậm/nhạt, size SP, size của KH, CTKM, quà tặng, có free ship không, lưu ý đơn hàng nếu có';
function _dmEsc(s){ return (typeof esc === 'function') ? esc(s) : String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function _dmNum(v){ var s = String(v == null ? '' : v).replace(/[\s.đ]/g, '').replace(/,/g, '.'); var n = Number(s); return isFinite(n) && s !== '' ? n : 0; }   // "14.500.000" → 14500000 (chỉ để so sánh/cảnh báo; server tự kiểm nghiêm)
function _dmVnd(n){ n = Math.round(Number(n) || 0); return String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; }
function _dmTok(){ try { return localStorage.getItem('ome_sess_token') || ''; } catch(e){ return ''; } }
function _dmBlank(){ return { custName: '', phone: '', address: '', productInfo: '', priceOrig: '', priceAfter: '', classification: '', deposit: '', totalNoShip: '', shipFee: '', persuasion: '', note: '', att: { persuasion: '', handsize: '', product: '' } }; }
// Hàm thuần: state → body gửi server (số gửi nguyên chữ người gõ, server tự kiểm nghiêm).
function _dmPayload(f){
  var atts = []; DM_ATT.forEach(function(a){ var v = String((f.att || {})[a[0]] || '').trim(); if (v) atts.push({ kind: a[0], url: v }); });
  return { custName: f.custName, phone: String(f.phone || '').replace(/[^0-9+]/g, ''), address: f.address, productInfo: f.productInfo, priceOrig: f.priceOrig, priceAfter: f.priceAfter,
    classification: f.classification, deposit: f.deposit, totalNoShip: f.totalNoShip, shipFee: f.shipFee, persuasion: f.persuasion, note: f.note, attachments: atts };
}
// Báo lỗi sớm (server vẫn kiểm lại). forward=true: bắt buộc đủ trường như server.
function _dmValidate(f, forward){
  if (String(f.phone || '').replace(/\D/g, '').length < 9) return 'Nhập SĐT khách.';
  if (!forward) return '';
  if (!String(f.custName || '').trim()) return 'Thiếu tên khách.';
  if (!String(f.address || '').trim()) return 'Thiếu địa chỉ.';
  if (!String(f.productInfo || '').trim()) return 'Thiếu thông tin đơn hàng (sản phẩm, size, màu, CTKM, quà tặng…).';
  if (!f.classification) return 'Chọn phân loại thanh toán (toàn bộ / cọc trước / thu COD).';
  if (!(_dmNum(f.totalNoShip) > 0)) return 'Nhập tổng giá trị đơn (KHÔNG gồm ship).';
  if (f.classification === 'Cọc trước' && !(_dmNum(f.deposit) > 0)) return 'Phân loại Cọc trước: nhập giá trị cọc = số tiền KH đã CK.';
  return '';
}
// Cảnh báo mềm (không chặn): cọc > tổng đơn + ship; "Thanh toán toàn bộ" mà cọc chưa đủ.
function _dmWarn(f){
  var tot = _dmNum(f.totalNoShip), dep = _dmNum(f.deposit), ship = _dmNum(f.shipFee), w = [];
  if (tot > 0 && dep > tot + ship) w.push('⚠ Số tiền KH đã CK (' + _dmVnd(dep) + ') lớn hơn tổng đơn + ship (' + _dmVnd(tot + ship) + ') — kiểm tra lại.');
  if (f.classification === 'Thanh toán toàn bộ' && tot > 0 && dep > 0 && dep < tot) w.push('ℹ Phân loại "Thanh toán toàn bộ" nhưng mới CK ' + _dmVnd(dep) + ' / ' + _dmVnd(tot) + '.');
  return w;
}
function _dmField(label, key, ph, kind){
  var v = (_dm.f && _dm.f[key]) || '';
  var inp = kind === 'area' ? '<textarea rows="4" placeholder="' + _dmEsc(ph || '') + '" oninput="_dmSet(\'' + key + '\', this.value)" style="width:100%;padding:6px 8px;border:1px solid var(--border);border-radius:6px;box-sizing:border-box">' + _dmEsc(v) + '</textarea>'
    : '<input type="text" value="' + _dmEsc(v) + '" placeholder="' + _dmEsc(ph || '') + '"' + (kind === 'money' ? ' inputmode="numeric"' : '') + ' oninput="_dmSet(\'' + key + '\', this.value)" style="width:100%;padding:6px 8px;border:1px solid var(--border);border-radius:6px;box-sizing:border-box">';
  return '<div style="margin-bottom:8px"><div style="font-size:12px;font-weight:600;margin-bottom:2px">' + _dmEsc(label) + '</div>' + inp + '</div>';
}
function _dmStatusColor(s){ return s === 'Chờ lên đơn' ? '#b9770e' : s === 'Đã lên đơn' ? '#1e8449' : s === 'Hủy' ? '#c0392b' : '#566573'; }
function _dmDate(ts){ var d = new Date(Number(ts) || 0); if (!(Number(ts) > 0)) return ''; var p = function(n){ return (n < 10 ? '0' : '') + n; }; return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
function _dmListHtml(list, entry){
  if (!list || !list.length) return '<div style="color:var(--muted);font-size:13px;padding:8px 0">Chưa có đơn mẫu nào.</div>';
  return list.map(function(b){
    var mine = true, btn = '';
    if (b.status === 'Nháp') btn += '<button class="btn sm" onclick="_dmEdit(\'' + _dmEsc(b.briefId) + '\')">✏️ Sửa</button> <button class="btn sm primary" onclick="_dmForward(\'' + _dmEsc(b.briefId) + '\')">📤 Chuyển tiếp</button> ';
    if (b.status === 'Nháp' || b.status === 'Chờ lên đơn') btn += '<button class="btn sm" onclick="_dmCancel(\'' + _dmEsc(b.briefId) + '\')">✕ Hủy</button>';
    if (b.status === 'Chờ lên đơn' && entry && typeof _dmOpenOrder === 'function') btn += ' <button class="btn sm primary" onclick="_dmOpenOrder(\'' + _dmEsc(b.briefId) + '\')">🧾 Lên đơn chuẩn</button>';
    var atts = (b.attachments || []).map(function(a){ return _dmEsc((DM_ATT.filter(function(x){ return x[0] === a.kind; })[0] || ['', a.kind])[1].split(' (')[0]) + ': ' + _dmEsc(a.url); }).join(' · ');
    return '<div style="border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:8px">' +
      '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>' + _dmEsc(b.briefId) + '</b><span style="color:' + _dmStatusColor(b.status) + ';font-weight:700">' + _dmEsc(b.status) + (b.orderId ? ' → ' + _dmEsc(b.orderId) : '') + '</span></div>' +
      '<div style="font-size:13px">' + _dmEsc(b.custName) + ' · ' + _dmEsc(b.phone) + ' · Sale ' + _dmEsc(b.saleName) + ' · ' + _dmEsc(_dmDate(b.createdAt)) + '</div>' +
      '<div style="font-size:12px;color:var(--muted);margin:2px 0">' + _dmEsc(b.classification) + ' · Tổng (không ship) <b>' + _dmVnd(b.totalNoShip) + '</b> · Cọc/CK ' + _dmVnd(b.deposit) + (b.shipFee ? ' · Ship ' + _dmVnd(b.shipFee) : '') + '</div>' +
      '<div style="font-size:12px;white-space:pre-wrap">' + _dmEsc(b.productInfo) + '</div>' + (b.address ? '<div style="font-size:12px;color:var(--muted)">📍 ' + _dmEsc(b.address) + '</div>' : '') +
      (atts ? '<div style="font-size:12px;color:var(--muted)">📎 ' + atts + '</div>' : '') + (b.statusNote ? '<div style="font-size:12px;color:#c0392b">Lý do hủy: ' + _dmEsc(b.statusNote) + '</div>' : '') +
      (btn ? '<div style="margin-top:6px">' + btn + '</div>' : '') + '</div>';
  }).join('');
}
function _dmMsgRender(){
  var el = document.getElementById('dm-msg'); if (!el) return;
  var w = _dm.f ? _dmWarn(_dm.f) : [];
  el.innerHTML = (_dm.msg ? '<div style="font-size:13px;font-weight:600;color:' + (_dm.msgOk ? '#1e8449' : '#c0392b') + '">' + _dmEsc(_dm.msg) + '</div>' : '') + w.map(function(x){ return '<div style="font-size:12px;color:#b9770e;background:#fef5e7;border-radius:6px;padding:5px 8px;margin-top:4px">' + _dmEsc(x) + '</div>'; }).join('');
  var b1 = document.getElementById('dm-save'), b2 = document.getElementById('dm-fwd'); if (b1) b1.disabled = !!_dm.busy; if (b2) b2.disabled = !!_dm.busy;
}
function _dmSet(k, v){ if (!_dm.f) _dm.f = _dmBlank(); if (k.indexOf('att.') === 0) _dm.f.att[k.slice(4)] = v; else _dm.f[k] = v; _dmMsgRender(); }
function _dmRender(){
  var w = document.getElementById('xt-wrap-donmau'); if (!w) return;
  if (!_dm.f) _dm.f = _dmBlank();
  var cls = '<div style="margin-bottom:8px"><div style="font-size:12px;font-weight:600;margin-bottom:2px">Phân loại thanh toán</div><select onchange="_dmSet(\'classification\', this.value)" style="width:100%;padding:6px 8px;border:1px solid var(--border);border-radius:6px"><option value="">— chọn —</option>' +
    DM_CLASSES.map(function(c){ return '<option' + (_dm.f.classification === c ? ' selected' : '') + '>' + _dmEsc(c) + '</option>'; }).join('') + '</select></div>';
  var form = '<div style="max-width:640px"><h3 style="margin:0 0 4px">📝 Đơn mẫu' + (_dm.editId ? ' — đang sửa ' + _dmEsc(_dm.editId) : '') + '</h3><div style="font-size:12px;color:var(--muted);margin-bottom:8px">Điền thông tin order rồi bấm Chuyển tiếp — bộ phận lên đơn sẽ nhận thông báo và lên đơn chuẩn.</div>' +
    _dmField('Tên khách', 'custName', '') + _dmField('Số điện thoại', 'phone', '09xxxxxxxx') + _dmField('Địa chỉ', 'address', 'Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành') +
    _dmField('Thông tin đơn hàng', 'productInfo', DM_HINT, 'area') + _dmField('Giá gốc', 'priceOrig', 'vd 15.000.000', 'money') + _dmField('Giá sau giảm', 'priceAfter', 'vd 14.500.000', 'money') + cls +
    _dmField('Giá trị cọc đơn hàng (= số tiền KH đã CK)', 'deposit', 'vd 5.000.000', 'money') + _dmField('Tổng giá trị đơn hàng (KHÔNG gồm ship)', 'totalNoShip', 'vd: gốc 15tr giảm 500k còn 14tr5, ship 40k → tổng đơn 14.500.000', 'money') + _dmField('Phí ship', 'shipFee', 'mặc định 40.000', 'money') +
    '<div style="font-size:13px;font-weight:700;margin:6px 0 4px">📎 Tệp đính kèm</div>' +
    DM_ATT.map(function(a){ return '<div style="margin-bottom:8px"><div style="font-size:12px;font-weight:600;margin-bottom:2px">' + _dmEsc(a[1]) + '</div><input type="text" value="' + _dmEsc((_dm.f.att || {})[a[0]] || '') + '" oninput="_dmSet(\'att.' + a[0] + '\', this.value)" style="width:100%;padding:6px 8px;border:1px solid var(--border);border-radius:6px;box-sizing:border-box"></div>'; }).join('') +
    _dmField('Ghi chú', 'note', '', 'area') + '<div id="dm-msg" style="margin:6px 0"></div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="dm-save" onclick="_dmSave(false)">💾 Lưu nháp</button><button class="btn primary" id="dm-fwd" onclick="_dmSave(true)">📤 Lưu &amp; Chuyển tiếp</button>' + (_dm.editId ? '<button class="btn" onclick="_dmNew()">＋ Đơn mẫu mới</button>' : '') + '</div></div>';
  var list = '<div style="margin-top:18px;max-width:760px"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0 0 6px">Danh sách đơn mẫu' + (_dm.entry ? ' (bộ phận lên đơn)' : '') + '</h3><button class="btn sm" onclick="_dmLoad(true)">↻ Tải lại</button></div>' +
    (_dm.loading ? '<div style="color:var(--muted)">Đang tải…</div>' : _dm.err ? '<div style="color:#c0392b">' + _dmEsc(_dm.err) + '</div>' : _dmListHtml(_dm.list, _dm.entry)) + '</div>';
  w.innerHTML = '<div style="padding:12px">' + form + list + '</div>'; _dmMsgRender();
}
function _dmNew(){ _dm.f = _dmBlank(); _dm.editId = ''; _dm.refKey = ''; _dm.msg = ''; _dmRender(); }
async function _dmPost(action, body){
  if (typeof gsUrl === 'undefined' || !gsUrl) return { ok: false, error: 'Chưa kết nối Google Sheets.' };
  try { var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify(Object.assign({ action: action, token: _dmTok() }, body || {})) }); return await r.json(); }
  catch(e){ return { ok: false, error: 'Mất kết nối máy chủ: ' + (e && e.message || e) }; }
}
async function _dmLoad(force){
  if (_dm.loading || (_dm.loaded && !force)) return;
  if (typeof gsUrl === 'undefined' || !gsUrl){ _dm.err = 'Chưa kết nối Google Sheets.'; _dmRender(); return; }
  _dm.loading = true; _dm.err = ''; _dmRender();
  try {
    var r = await fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=crmBriefs&limit=200&token=' + encodeURIComponent(_dmTok()), { redirect: 'follow' }), d = await r.json();
    if (d && d.ok){ _dm.list = d.briefs || []; _dm.entry = !!d.entry; _dm.loaded = true; } else _dm.err = (d && (d.error || d.message)) || 'GAS chưa có action crmBriefs — cần deploy lại GAS.';
  } catch(e){ _dm.err = 'Không tải được: ' + (e && e.message || e); }
  _dm.loading = false; _dmRender();
}
async function _dmSave(forward){
  if (_dm.busy) return;
  var err = _dmValidate(_dm.f, forward);
  if (err){ _dm.msg = err; _dm.msgOk = false; _dmMsgRender(); return; }
  if (!_dm.editId && !_dm.refKey) _dm.refKey = 'dm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  _dm.busy = true; _dm.msg = 'Đang lưu…'; _dm.msgOk = true; _dmMsgRender();
  var d = await _dmPost('crmBriefSave', { refKey: _dm.refKey, briefId: _dm.editId, brief: _dmPayload(_dm.f), forward: !!forward });
  _dm.busy = false;
  if (d && d.ok){
    if (forward){ _dm.f = _dmBlank(); _dm.editId = ''; _dm.refKey = ''; _dm.msg = '✅ Đã chuyển tiếp ' + d.brief.briefId + (d.notified ? ' — đã báo ' + d.notified + ' người ở bộ phận lên đơn.' : ' (chưa có người nhận thông báo — nhờ admin cấu hình bộ phận lên đơn).'); }
    else { _dm.editId = d.brief.briefId; _dm.msg = '✅ Đã lưu nháp ' + d.brief.briefId + '.'; }
    _dm.msgOk = true; _dm.loaded = false; _dmRender(); _dmLoad(true);
  } else { _dm.msg = '❌ ' + ((d && d.error) || 'Không lưu được (GAS chưa deploy?)'); _dm.msgOk = false; _dmMsgRender(); }
}
function _dmEdit(id){
  var b = _dm.list.filter(function(x){ return x.briefId === id; })[0]; if (!b || b.status !== 'Nháp') return;
  var f = _dmBlank(); ['custName', 'phone', 'address', 'productInfo', 'persuasion', 'note', 'classification'].forEach(function(k){ f[k] = b[k] || ''; });
  ['priceOrig', 'priceAfter', 'deposit', 'totalNoShip', 'shipFee'].forEach(function(k){ f[k] = b[k] ? String(b[k]) : ''; });
  (b.attachments || []).forEach(function(a){ if (a && a.kind) f.att[a.kind] = a.url || ''; });
  _dm.f = f; _dm.editId = id; _dm.refKey = ''; _dm.msg = ''; _dmRender(); try { window.scrollTo(0, 0); } catch(e){}
}
async function _dmForward(id){
  var d = await _dmPost('crmBriefForward', { briefId: id });
  if (d && d.ok){ _dm.msg = '✅ Đã chuyển tiếp ' + id + (d.notified ? ' — đã báo bộ phận lên đơn.' : ''); _dm.msgOk = true; if (_dm.editId === id){ _dm.f = _dmBlank(); _dm.editId = ''; } _dmLoad(true); }
  else { _dm.msg = '❌ ' + ((d && d.error) || 'Không chuyển tiếp được'); _dm.msgOk = false; _dmRender(); }
}
async function _dmCancel(id){
  var why = (typeof prompt === 'function') ? prompt('Lý do hủy đơn mẫu ' + id + ':') : ''; if (!why || !String(why).trim()) return;
  var d = await _dmPost('crmBriefStatus', { briefId: id, status: 'Hủy', note: String(why).trim() });
  if (d && d.ok){ _dm.msg = 'Đã hủy ' + id + '.'; _dm.msgOk = true; _dmLoad(true); } else { _dm.msg = '❌ ' + ((d && d.error) || 'Không hủy được'); _dm.msgOk = false; _dmRender(); }
}
if (typeof registerExtraTab === 'function') registerExtraTab('donmau', '📝 Đơn mẫu', function(){ _dmRender(); _dmLoad(false); });
if (typeof module !== 'undefined') module.exports = { _dmPayload, _dmValidate, _dmWarn, _dmListHtml, _dmNum };

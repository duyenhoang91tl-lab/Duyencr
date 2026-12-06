// ════════════════════════════════════════════════════════════════════
//  📝 ĐƠN MẪU — bước 1 của luồng lên đơn 2 bước (Duyên chốt 30/11). Backend: GAS crmBriefs / crmBriefSave / crmBriefForward / crmBriefStatus (gas/35_CrmOrder.gs).
//  Sale ghi thông tin theo bảng quy trình → Lưu nháp hoặc Chuyển tiếp (bộ phận lên đơn nhận chuông) → bộ phận lên đơn lên đơn chuẩn.
//  Quyền ở client CHỈ để hiện đúng nút; server mới quyết (sửa/chuyển: người tạo hoặc admin, khi còn Nháp). Tiền nhập bằng đồng đầy đủ.
//  Nạp SAU js/40 (registerExtraTab). Gỡ = xoá file + thẻ <script> + id 'crmbriefs' ở js/29.
// ════════════════════════════════════════════════════════════════════
var _DM_STATUS = ['Nháp', 'Chờ lên đơn', 'Đã lên đơn', 'Hủy'];
var _DM_CLASS = ['Thanh toán toàn bộ', 'Cọc trước', 'Thu COD'];
var _DM_ATT = [['persuasion', 'Ảnh khách chuyển khoản / đoạn chat đã thuyết phục'], ['handsize', 'Ảnh size tay của khách'], ['product', 'Ảnh sản phẩm']];
var _DM_MONEY = ['priceOrig', 'priceAfter', 'totalNoShip', 'shipFee', 'deposit'];
var _dm = { cfg: null, data: null, loading: false, err: '', seq: 0, status: '', q: '', open: '', form: null, cancel: '', reason: '', busy: false, msg: '', msgOk: false, want: '' };

function _dmEsc(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function _dmTok(){ try { return localStorage.getItem('ome_sess_token') || ''; } catch(e){ return ''; } }
function _dmRole(){ try { return String((currentUser && currentUser.role) || ''); } catch(e){ return ''; } }
function _dmMe(){ try { return String((_authAccount && _authAccount.username) || '').toLowerCase(); } catch(e){ return ''; } }
function _dmCanWrite(){ return _dmRole() !== 'viewer'; }
function _dmOwner(b){ return _dmRole() === 'admin' || (!!_dmMe() && String(b.createdBy || '').toLowerCase() === _dmMe()); }
function _dmCanEdit(b){ return _dmCanWrite() && b.status === 'Nháp' && _dmOwner(b); }
function _dmCanOrder(b){ return _dmCanWrite() && b.status === 'Chờ lên đơn' && !!(_dm.data && _dm.data.entry); }
function _dmCanCancel(b){
  if (!_dmCanWrite() || (b.status !== 'Nháp' && b.status !== 'Chờ lên đơn')) return false;
  return _dmOwner(b) || !!(_dm.data && _dm.data.entry) || _dmRole() === 'leader' || _dmRole() === 'manager';
}
function _dmDigits(v){ return String(v == null ? '' : v).replace(/\D/g, ''); }
function _dmNum(v){ var n = Number(_dmDigits(v)); return isFinite(n) ? n : 0; }
function _dmFmt(v){ var d = _dmDigits(v).replace(/^0+(?=\d)/, ''); return d.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function _dmVnd(n){ return (_dmFmt(Math.round(Number(n) || 0)) || '0') + 'đ'; }
function _dmDmyHm(ms){ var n = Number(ms); if (!n) return ''; var d = new Date(n), p = function(x){ return (x < 10 ? '0' : '') + x; }; return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
function _dmFold(s){ return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase(); }
function _dmRef(){ return 'dm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function _dmFind(id){ return ((_dm.data && _dm.data.briefs) || []).filter(function(b){ return String(b.briefId) === String(id); })[0]; }

// ── Form ──
function _dmBlank(b){
  var f = { briefId: '', refKey: '', custName: '', phone: '', address: '', productInfo: '', priceOrig: '', priceAfter: '', classification: '', deposit: '', totalNoShip: '', shipFee: '', persuasion: '', note: '', att: { persuasion: '', handsize: '', product: '' }, dirty: false };
  if (!b){ f.refKey = _dmRef(); return f; }
  ['briefId', 'custName', 'phone', 'address', 'productInfo', 'classification', 'persuasion', 'note'].forEach(function(k){ f[k] = String(b[k] == null ? '' : b[k]); });
  _DM_MONEY.forEach(function(k){ f[k] = Number(b[k]) ? String(Math.round(Number(b[k]))) : ''; });
  (b.attachments || []).forEach(function(a){ if (a && f.att.hasOwnProperty(a.kind)) f.att[a.kind] += (f.att[a.kind] ? '\n' : '') + String(a.url || ''); });
  return f;
}
// Hàm thuần: form → object gửi server. Mỗi dòng trong f.att[loại] = 1 ảnh (URL Drive do nút "Thêm ảnh" tải lên; dòng cũ dạng link/ghi chú vẫn giữ).
function _dmPayload(f){
  var o = {};
  ['custName', 'phone', 'address', 'productInfo', 'classification', 'persuasion', 'note'].forEach(function(k){ o[k] = String(f[k] || '').trim(); });
  _DM_MONEY.forEach(function(k){ o[k] = _dmNum(f[k]); });
  o.attachments = [];
  _DM_ATT.forEach(function(a){ String(f.att[a[0]] || '').split('\n').forEach(function(line){ var v = line.trim(); if (v) o.attachments.push({ kind: a[0], url: v }); }); });
  return o;
}
// Cùng luật với server (_crmBriefNormalize_), báo bằng tiếng Việt có dấu trước khi gửi.
function _dmCheck(o, forward){
  var p = _dmDigits(o.phone);
  if (p.length < 9 || p.length > 12) return 'Nhập số điện thoại khách cho đúng.';
  if (o.attachments.length > 12) return 'Tối đa 12 dòng đính kèm (đang có ' + o.attachments.length + ').';
  if (!forward) return '';
  if (!o.custName) return 'Thiếu tên khách.';
  if (!o.address) return 'Thiếu địa chỉ.';
  if (!o.productInfo) return 'Thiếu thông tin đơn hàng (sản phẩm, size, màu, khuyến mãi, quà tặng…).';
  if (!o.classification) return 'Chưa chọn phân loại thanh toán.';
  if (!(o.totalNoShip > 0)) return 'Chưa nhập tổng giá trị đơn (không gồm ship).';
  if (o.classification === 'Cọc trước' && !(o.deposit > 0)) return 'Cọc trước thì phải nhập số tiền khách đã chuyển.';
  return '';
}

// Nhắc mềm, KHÔNG chặn (Duyên chốt 30/11: chuyển khoản thừa thì hiện cảnh báo): so tiền đã chuyển với tổng đơn + ship.
function _dmWarn(o){
  var tot = Number(o.totalNoShip) || 0, dep = Number(o.deposit) || 0, ship = Number(o.shipFee) || 0;
  if (tot > 0 && dep > tot + ship) return '⚠ Khách đã chuyển ' + _dmVnd(dep) + ', nhiều hơn tổng đơn + ship (' + _dmVnd(tot + ship) + '). Thừa ' + _dmVnd(dep - tot - ship) + ' — kiểm tra lại.';
  if (o.classification === 'Thanh toán toàn bộ' && tot > 0 && dep < tot) return '⚠ Chọn "Thanh toán toàn bộ" nhưng mới ghi đã chuyển ' + _dmVnd(dep) + ' / ' + _dmVnd(tot) + '.';
  return '';
}
function _dmWarnHtml(){ var w = _dm.form ? _dmWarn(_dmPayload(_dm.form)) : ''; return w ? '<div style="font-size:12px;font-weight:600;color:#92400e;background:#fef3c7;border-radius:6px;padding:6px 8px">' + _dmEsc(w) + '</div>' : ''; }

// ── Gọi máy chủ ──
async function _dmPost(body){
  if (typeof gsUrl === 'undefined' || !gsUrl) return { ok: false, error: 'Chưa kết nối Google Sheets.' };
  try {
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify(Object.assign({ token: _dmTok() }, body)) });
    return await r.json();
  } catch(e){ return { ok: false, error: 'Mất kết nối máy chủ: ' + (e && e.message || e) }; }
}
async function _dmLoad(){
  var my = ++_dm.seq; _dm.loading = true; _dm.err = ''; if (!_dm.form) _dmRender();
  var d = null, err = '';
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('Chưa cấu hình địa chỉ GAS.');
    var r = await fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=crmBriefs&limit=500&token=' + encodeURIComponent(_dmTok()), { redirect: 'follow' });
    d = await r.json();
  } catch(e){ err = 'Lỗi kết nối: ' + (e && e.message || e); }
  if (my !== _dm.seq) return;
  _dm.loading = false;
  if (d && d.ok) _dm.data = { briefs: d.briefs || [], total: Number(d.total) || (d.briefs || []).length, entry: !!d.entry, entryUsers: d.entryUsers, receivers: d.receivers || [], people: d.people || [] };
  else _dm.err = err || (d && (d.error || d.message)) || 'Không tải được đơn mẫu.';
  if (_dm.form) return;   // đang gõ form thì không vẽ lại (mất con trỏ)
  var want = _dm.err ? '' : _dm.want;
  if (want){ _dm.want = ''; if (!_dmFind(want)){ _dm.msg = 'Không thấy đơn mẫu ' + want + ' trong danh sách bạn được xem.'; _dm.msgOk = false; } }
  _dmRender();
  var el = want && document.querySelector && document.querySelector('#xt-wrap-crmbriefs [data-id="' + want.replace(/["\\]/g, '') + '"]');
  if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
}
// Bấm chuông đơn mẫu (js/39) → mở tab, bỏ bộ lọc, mở sẵn đúng đơn. Đang nhập dở một đơn mẫu thì giữ nguyên form.
function _dmShow(id){
  id = String(id || '');
  var typing = !!(_dm.form && _dm.form.dirty);
  if (!typing) _dm.form = null;
  Object.assign(_dm, { status: '', q: '', open: id, cancel: '', want: id, msgOk: false, msg: typing ? 'Đang nhập dở — lưu nháp hoặc bấm "Đóng" rồi xem ' + id + '.' : '' });
  var bar = document.querySelector('#data-view .tabs .tab[data-bar-id="crmbriefs"]');
  if (bar) bar.click(); else if (typeof switchTab === 'function') switchTab('crmbriefs', document.querySelector('.tab'));
}
function _dmSentText(id, n){ return '✓ Đã chuyển ' + id + (n > 0 ? ' tới bộ phận lên đơn (' + n + ' người nhận chuông).' : ' sang "Chờ lên đơn". Chưa có ai khác nhận chuông — nhắn trực tiếp người lên đơn.'); }
async function _dmSave(forward){
  var f = _dm.form; if (!f || _dm.busy) return;
  if (_dmAttBusy() > 0){ _dm.msg = 'Ảnh đang tải lên — đợi tải xong rồi bấm lưu.'; _dm.msgOk = false; _dmMsgRender(); return; }
  var o = _dmPayload(f), bad = _dmCheck(o, forward);
  if (bad){ _dm.msg = bad; _dm.msgOk = false; _dmMsgRender(); return; }
  _dm.busy = true; _dm.msg = forward ? 'Đang chuyển tiếp…' : 'Đang lưu nháp…'; _dm.msgOk = true; _dmMsgRender();
  var body = { action: 'crmBriefSave', forward: !!forward, brief: o };
  if (f.briefId) body.briefId = f.briefId; else body.refKey = f.refKey;
  var d = await _dmPost(body);
  // Lần trước đã lưu được nhưng mất phản hồi: server trả bản cũ (duplicate) và BỎ QUA nội dung mới → gửi lại dạng sửa bản đó.
  if (d && d.ok && d.duplicate && d.brief){
    f.briefId = String(d.brief.briefId);
    if (d.brief.status === 'Nháp') d = await _dmPost({ action: 'crmBriefSave', forward: !!forward, briefId: f.briefId, brief: o });
    else d = { ok: false, error: 'Đơn mẫu ' + f.briefId + ' đã được chuyển đi từ lần bấm trước (' + d.brief.status + '). Bấm "Đóng" rồi kiểm tra trong danh sách.' };
  }
  _dm.busy = false;
  if (d && d.ok && d.brief){
    var text = forward ? _dmSentText(d.brief.briefId, Number(d.notified) || 0) : '✓ Đã lưu nháp ' + d.brief.briefId;
    _dm.form = null; _dm.open = String(d.brief.briefId); _dm.msg = text; _dm.msgOk = true;
    if (typeof toast === 'function') toast(text);
    _dmLoad();
  } else { _dm.msg = '❌ ' + ((d && (d.error || d.message)) || 'Không lưu được.'); _dm.msgOk = false; _dmMsgRender(); }
}
async function _dmAct(body, okText){
  if (_dm.busy) return;
  _dm.busy = true; _dm.msg = 'Đang xử lý…'; _dm.msgOk = true; _dmRender();
  var d = await _dmPost(body);
  _dm.busy = false;
  if (d && d.ok){ _dm.msg = okText(d); _dm.msgOk = true; _dm.cancel = ''; _dm.reason = ''; if (typeof toast === 'function') toast(_dm.msg); _dmLoad(); }
  else { _dm.msg = '❌ ' + ((d && (d.error || d.message)) || 'Không thực hiện được.'); _dm.msgOk = false; _dmRender(); }
}
async function _dmForward(id){
  var b = _dmFind(id); if (!b || !_dmCanEdit(b)) return;
  var bad = _dmCheck(_dmPayload(_dmBlank(b)), true);
  if (bad){ _dm.msg = '❌ ' + id + ': ' + bad + ' Bấm "Sửa" để bổ sung.'; _dm.msgOk = false; _dmRender(); return; }
  var q = 'Chuyển đơn mẫu ' + id + ' cho bộ phận lên đơn? Sau khi chuyển sẽ không sửa được.';
  var ok = (typeof uiConfirm === 'function') ? await uiConfirm(q) : (typeof confirm === 'function' ? confirm(q) : true);
  if (!ok) return;
  return _dmAct({ action: 'crmBriefForward', briefId: id }, function(d){ return _dmSentText(id, Number(d.notified) || 0); });
}
function _dmCancelAsk(id){ _dm.cancel = id || ''; _dm.reason = ''; _dm.msg = ''; _dmRender(); }
function _dmCancelDo(){
  var id = _dm.cancel, note = String(_dm.reason || '').trim(); if (!id) return;
  if (!note){ _dm.msg = '❌ Ghi lý do hủy.'; _dm.msgOk = false; _dmRender(); return; }
  return _dmAct({ action: 'crmBriefStatus', briefId: id, status: 'Hủy', note: note }, function(){ return '✓ Đã hủy ' + id; });
}

// ── Bước 2: lên đơn chuẩn (màn ➕ Tạo đơn điền sẵn — js/99-g) ──
async function _dmOpenOrder(id){
  var b = _dmFind(id); if (!b || !_dmCanOrder(b)) return;
  var err = typeof _coOpenFromBrief === 'function' ? await _coOpenFromBrief(b) : 'Chưa tải được màn Tạo đơn — tải lại trang.';
  if (err){ _dm.msg = '❌ ' + err; _dm.msgOk = false; _dmRender(); }
}
// Khung đối chiếu đầu màn Tạo đơn: nội dung Sale ghi (sản phẩm là chữ tự do → người lên đơn tự chọn từ bảng giá).
function _dmRefHtml(b){
  return '<div style="border:2px solid #f59e0b;border-radius:10px;padding:8px 10px;margin:6px 0"><div style="font-size:13px;font-weight:700;margin-bottom:2px">📝 Theo đơn mẫu ' + _dmEsc(b.briefId) + ' · Sale ' + _dmEsc(b.saleName || b.createdBy) + '</div>' +
    _dmKv('Đơn hàng', b.productInfo) + _dmKv('Phân loại', b.classification) + _dmKv('Giá gốc', b.priceOrig ? _dmVnd(b.priceOrig) : '') + _dmKv('Giá sau giảm', b.priceAfter ? _dmVnd(b.priceAfter) : '') +
    _dmKv('Tổng, chưa ship', _dmVnd(b.totalNoShip)) + _dmKv('Phí ship', b.shipFee ? _dmVnd(b.shipFee) : '') + _dmKv('Đã chuyển / cọc', b.deposit ? _dmVnd(b.deposit) : '') + _dmKv('Thuyết phục', b.persuasion) + _dmKv('Ghi chú', b.note) + _dmAttHtml(b) + '</div>';
}
// So đơn đang soạn (o, c = _coCalc) với đơn mẫu — chỉ nhắc, không chặn.
function _dmRefDiff(b, o, c){
  var w = [], want = Number(b.totalNoShip) || 0, have = Math.max(0, c.total - c.shipFee);
  if (_dmDigits(o.phone) !== _dmDigits(b.phone)) w.push(['⚠ Số điện thoại khác đơn mẫu (' + b.phone + ')']);
  if (want && (o.items || []).length) w.push(have === want ? ['✓ Tổng đơn chưa ship khớp đơn mẫu', 1] : ['⚠ Tổng đơn chưa ship ' + _dmVnd(have) + ' khác đơn mẫu ' + _dmVnd(want)]);
  return w.map(function(x){ return '<div style="color:' + (x[1] ? '#16a34a' : '#d97706') + '">' + _dmEsc(x[0]) + '</div>'; }).join('');
}

// ── Thao tác trên màn ──
function _dmNew(){ if (!_dmCanWrite()) return; _dm.attBusy = {}; _dm.attErr = {}; _dm.form = _dmBlank(); _dm.msg = ''; _dmRender(); }
function _dmEdit(id){ var b = _dmFind(id); if (!b || !_dmCanEdit(b)) return; _dm.attBusy = {}; _dm.attErr = {}; _dm.form = _dmBlank(b); _dm.msg = ''; _dmRender(); }
async function _dmClose(){
  if (_dm.busy) return;
  if (_dm.form && _dm.form.dirty){
    var q = 'Bỏ nội dung đang nhập?';
    var ok = (typeof uiConfirm === 'function') ? await uiConfirm(q) : (typeof confirm === 'function' ? confirm(q) : true);
    if (!ok) return;
  }
  _dm.form = null; _dm.msg = ''; _dmRender(); _dmLoad();
}
function _dmSet(k, v){ if (!_dm.form) return; _dm.form[k] = v; _dm.form.dirty = true; var w = document.getElementById('dm-warn'); if (w) w.innerHTML = _dmWarnHtml(); }
function _dmSetAtt(k, v){ if (!_dm.form) return; _dm.form.att[k] = v; _dm.form.dirty = true; }
// ── Ảnh đính kèm: chọn ảnh từ máy (không dán link). Ảnh thu nhỏ ≤1600px rồi tải lên Drive qua action uploadBroadcastImg có sẵn; form vẫn giữ mỗi ảnh = 1 dòng URL trong f.att[loại] nên server/dữ liệu cũ không đổi. ──
var _DM_IMG_MAX = 6 * 1024 * 1024;
function _dmAttList(k){ return String((_dm.form && _dm.form.att[k]) || '').split('\n').map(function(x){ return x.trim(); }).filter(Boolean); }
function _dmAttCount(){ return _DM_ATT.reduce(function(n, a){ return n + _dmAttList(a[0]).length; }, 0); }
function _dmAttBusy(){ var b = _dm.attBusy || {}; return Object.keys(b).reduce(function(n, k){ return n + (b[k] || 0); }, 0); }
function _dmAttBoxHtml(k){
  var list = _dmAttList(k), busy = (_dm.attBusy && _dm.attBusy[k]) || 0, err = (_dm.attErr && _dm.attErr[k]) || '';
  var thumbs = list.map(function(u, i){
    var rm = '<span onclick="_dmAttRemove(\'' + k + '\',' + i + ')" style="position:absolute;top:-6px;right:-6px;background:#dc2626;color:#fff;border-radius:50%;width:18px;height:18px;font-size:11px;display:flex;align-items:center;justify-content:center;cursor:pointer">✕</span>';
    if (/^https?:\/\//i.test(u)) return '<div style="position:relative"><a href="' + _dmEsc(u) + '" target="_blank" rel="noopener noreferrer"><img src="' + _dmEsc(u) + '" alt="Ảnh ' + (i + 1) + '" loading="lazy" style="width:64px;height:64px;object-fit:cover;border-radius:6px;border:1px solid var(--border);display:block"></a>' + rm + '</div>';
    return '<div style="position:relative;max-width:150px;font-size:11px;border:1px solid var(--border);border-radius:6px;padding:4px 18px 4px 6px">' + _dmEsc(u) + rm + '</div>';   // dòng ghi chú cũ (không phải link) vẫn thấy & xoá được
  }).join('');
  return '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:4px">' + thumbs +
    '<button type="button" class="btn sm" onclick="document.getElementById(\'dm-file-' + k + '\').click()"' + (busy ? ' disabled' : '') + '>' + (busy ? '⏳ Đang tải ' + busy + ' ảnh…' : '📷 Thêm ảnh') + '</button>' +
    '<input type="file" id="dm-file-' + k + '" accept="image/*" multiple style="display:none" onchange="_dmAttPick(\'' + k + '\',this)"></div>' +
    (err ? '<div style="font-size:11px;color:#dc2626;margin-top:3px">' + _dmEsc(err) + '</div>' : '');
}
function _dmAttRefresh(k){ var el = document.getElementById('dm-a-' + k); if (el) el.innerHTML = _dmAttBoxHtml(k); }
function _dmAttRemove(k, i){ if (!_dm.form) return; var l = _dmAttList(k); l.splice(i, 1); _dmSetAtt(k, l.join('\n')); _dmAttRefresh(k); }
function _dmReadImage(file){
  var raw = function(){ return new Promise(function(ok, no){ var r = new FileReader(); r.onload = function(){ ok({ b64: String(r.result).split(',')[1] || '', mime: file.type || 'image/jpeg', name: file.name }); }; r.onerror = function(){ no(new Error('Không đọc được ảnh.')); }; r.readAsDataURL(file); }); };
  if (!/^image\/(jpeg|png|webp)$/.test(file.type || '') || file.size < 600 * 1024) return raw();
  return new Promise(function(ok, no){
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function(){
      var s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok({ b64: c.toDataURL('image/jpeg', 0.86).split(',')[1], mime: 'image/jpeg', name: String(file.name || 'anh').replace(/\.\w+$/, '') + '.jpg' });
    };
    img.onerror = function(){ URL.revokeObjectURL(url); raw().then(ok, no); };
    img.src = url;
  });
}
async function _dmAttPick(k, input){
  var files = Array.prototype.slice.call((input && input.files) || []); if (input) input.value = '';
  if (!files.length || !_dm.form) return;
  _dm.attBusy = _dm.attBusy || {}; _dm.attErr = _dm.attErr || {}; _dm.attErr[k] = '';
  var room = 12 - _dmAttCount(), errs = [];
  if (files.length > room){ errs.push('Tối đa 12 ảnh đính kèm — chỉ nhận thêm ' + Math.max(0, room) + ' ảnh.'); files = files.slice(0, Math.max(0, room)); }
  _dm.attBusy[k] = files.length; _dmAttRefresh(k);
  for (var i = 0; i < files.length; i++){
    try {
      if (!/^image\//.test(files[i].type || '')) throw new Error('“' + files[i].name + '”: chỉ nhận ảnh.');
      var p = await _dmReadImage(files[i]);
      if (p.b64.length * 0.75 > _DM_IMG_MAX) throw new Error('“' + files[i].name + '”: ảnh quá 6MB.');
      var d = await _dmPost({ action: 'uploadBroadcastImg', base64: p.b64, filename: p.name || ('anh_' + Date.now() + '.jpg'), mimeType: p.mime });
      if (!d || !d.ok || !d.url) throw new Error('“' + files[i].name + '”: ' + ((d && (d.error || d.message)) || 'tải lên lỗi.'));
      if (!_dm.form) return;   // đã đóng form giữa chừng
      var l = _dmAttList(k); l.push(String(d.url)); _dmSetAtt(k, l.join('\n'));
    } catch(e){ errs.push(String(e && e.message || e)); }
    _dm.attBusy[k]--; _dmAttRefresh(k);
  }
  _dm.attBusy[k] = 0; _dm.attErr[k] = errs.join(' · '); _dmAttRefresh(k);
}
function _dmMoney(el, k){ el.value = _dmFmt(el.value); _dmSet(k, _dmDigits(el.value)); }
function _dmFilter(s){ _dm.status = s; _dm.cancel = ''; _dmRender(); }
function _dmQ(v){ _dm.q = v; var l = document.getElementById('dm-list'); if (l) l.innerHTML = _dmListHtml(); }
function _dmToggle(id){ _dm.open = _dm.open === id ? '' : id; _dm.cancel = ''; _dmRender(); }

// ── Giao diện ──
var _dmInp = 'width:100%;padding:7px 9px;border:1px solid var(--border);border-radius:6px;font-size:13px;box-sizing:border-box;background:var(--card,#fff);color:inherit';
function _dmLabel(text, inner, req){ return '<label style="display:block;font-size:12px;color:var(--muted)">' + _dmEsc(text) + (req ? ' <span style="color:#dc2626">*</span>' : '') + inner + '</label>'; }
function _dmText(label, k, req, ph){ return _dmLabel(label, '<input id="dm-f-' + k + '" type="text" value="' + _dmEsc(_dm.form[k]) + '" placeholder="' + _dmEsc(ph || '') + '" oninput="_dmSet(\'' + k + '\',this.value)" style="' + _dmInp + '">', req); }
function _dmArea(label, k, req, ph, rows){ return _dmLabel(label, '<textarea id="dm-f-' + k + '" rows="' + (rows || 2) + '" placeholder="' + _dmEsc(ph || '') + '" oninput="_dmSet(\'' + k + '\',this.value)" style="' + _dmInp + ';resize:vertical">' + _dmEsc(_dm.form[k]) + '</textarea>', req); }
function _dmCash(label, k, req, ph){ return _dmLabel(label, '<input id="dm-f-' + k + '" type="text" inputmode="numeric" autocomplete="off" value="' + _dmFmt(_dm.form[k]) + '" placeholder="' + _dmEsc(ph || '0') + '" oninput="_dmMoney(this,\'' + k + '\')" style="' + _dmInp + '">', req); }
function _dmRow(inner){ return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px">' + inner + '</div>'; }
function _dmFormHtml(){
  var f = _dm.form, h = '<div style="max-width:760px;display:flex;flex-direction:column;gap:8px">';
  h += '<div style="font-size:16px;font-weight:700">' + (f.briefId ? 'Sửa đơn mẫu ' + _dmEsc(f.briefId) : 'Đơn mẫu mới') + '</div>';
  h += _dmRow(_dmText('Số điện thoại khách', 'phone', true) + _dmText('Tên khách', 'custName', true));
  h += _dmText('Địa chỉ nhận hàng', 'address', true);
  h += _dmArea('Thông tin đơn hàng', 'productInfo', true, 'Tên sản phẩm (nhẫn/túi: mắt cổ ghi rõ kiểu), số lượng và giá từng món, chất liệu (type A/B), loại vàng, màu đậm/nhạt, size sản phẩm, size của khách, khuyến mãi, quà tặng, có miễn phí ship không, lưu ý', 4);
  h += _dmRow(_dmCash('Giá gốc (đ)', 'priceOrig') + _dmCash('Giá sau giảm (đ)', 'priceAfter'));
  h += _dmRow(_dmCash('Tổng giá trị đơn, không gồm ship (đ)', 'totalNoShip', true) + _dmCash('Phí ship (đ)', 'shipFee', false, '40.000'));
  h += _dmRow(_dmLabel('Phân loại thanh toán', '<select id="dm-f-classification" onchange="_dmSet(\'classification\',this.value)" style="' + _dmInp + '"><option value="">— Chọn —</option>' +
    _DM_CLASS.map(function(c){ return '<option' + (f.classification === c ? ' selected' : '') + '>' + _dmEsc(c) + '</option>'; }).join('') + '</select>', true) + _dmCash('Tiền khách đã chuyển / cọc (đ)', 'deposit'));
  h += _dmArea('Ghi chú đã thuyết phục khách chuyển khoản', 'persuasion', false, '', 2);
  h += '<div id="dm-warn">' + _dmWarnHtml() + '</div>';
  h += '<div style="font-size:12px;font-weight:700">Ảnh đính kèm <span style="font-weight:400;color:var(--muted)">(bấm “Thêm ảnh” để chọn ảnh từ máy / chụp ảnh — không cần dán link)</span></div>';
  h += _dmRow(_DM_ATT.map(function(a){ return '<div style="font-size:12px;color:var(--muted)">' + _dmEsc(a[1]) + '<div id="dm-a-' + a[0] + '">' + _dmAttBoxHtml(a[0]) + '</div></div>'; }).join(''));
  h += _dmArea('Ghi chú khác', 'note', false, '', 2);
  h += '<div id="dm-msg">' + _dmMsgHtml() + '</div>';
  h += '<div style="display:flex;gap:8px;flex-wrap:wrap;padding-bottom:16px"><button class="btn primary" onclick="_dmSave(true)">📨 Lưu và chuyển tiếp</button><button class="btn" onclick="_dmSave(false)">💾 Lưu nháp</button><button class="btn" onclick="_dmClose()">Đóng</button></div>';
  return h + '</div>';
}
function _dmMsgHtml(){ return _dm.msg ? '<div style="font-size:13px;font-weight:600;color:' + (_dm.msgOk ? '#166534' : '#dc2626') + '">' + _dmEsc(_dm.msg) + '</div>' : ''; }
function _dmMsgRender(){ var m = document.getElementById('dm-msg'); if (m) m.innerHTML = _dmMsgHtml(); }
function _dmChip(st){
  var c = st === 'Nháp' ? ['#e5e7eb', '#374151'] : st === 'Chờ lên đơn' ? ['#fef3c7', '#92400e'] : st === 'Đã lên đơn' ? ['#dcfce7', '#166534'] : ['#fee2e2', '#b91c1c'];
  return '<span style="display:inline-block;padding:1px 8px;border-radius:10px;font-size:11px;font-weight:600;background:' + c[0] + ';color:' + c[1] + '">' + _dmEsc(st) + '</span>';
}
function _dmKv(label, val){ if (val == null || String(val).trim() === '') return ''; return '<div style="display:flex;gap:8px;font-size:12px;padding:1px 0"><span style="color:var(--muted);min-width:110px">' + _dmEsc(label) + '</span><span style="flex:1;white-space:pre-wrap;word-break:break-word">' + _dmEsc(val) + '</span></div>'; }
function _dmAttHtml(b){
  return _DM_ATT.map(function(a){
    var list = (b.attachments || []).filter(function(x){ return x && x.kind === a[0]; });
    if (!list.length) return '';
    return '<div style="font-size:12px;padding:1px 0"><span style="color:var(--muted)">' + _dmEsc(a[1]) + ':</span> ' + list.map(function(x, i){
      var u = String(x.url || '');
      return /^https?:\/\//i.test(u) ? '<a href="' + _dmEsc(u) + '" target="_blank" rel="noopener noreferrer">Ảnh ' + (i + 1) + '</a>' : _dmEsc(u);
    }).join(' · ') + '</div>';
  }).join('');
}
function _dmDetailHtml(b){
  var id = _dmEsc(b.briefId);
  var h = '<div style="margin-top:6px;border-top:1px solid var(--border);padding-top:6px">' +
    _dmKv('Địa chỉ', b.address) + _dmKv('Đơn hàng', b.productInfo) + _dmKv('Giá gốc', b.priceOrig ? _dmVnd(b.priceOrig) : '') + _dmKv('Giá sau giảm', b.priceAfter ? _dmVnd(b.priceAfter) : '') +
    _dmKv('Phí ship', b.shipFee ? _dmVnd(b.shipFee) : '') + _dmKv('Đã chuyển / cọc', b.deposit ? _dmVnd(b.deposit) : '') + _dmKv('Thuyết phục', b.persuasion) + _dmKv('Ghi chú', b.note) + _dmAttHtml(b) +
    _dmKv('Đã chuyển lúc', b.forwardedAt ? _dmDmyHm(b.forwardedAt) + (b.forwardedBy ? ' bởi ' + b.forwardedBy : '') : '') + _dmKv('Mã đơn chuẩn', b.orderId) + _dmKv('Lý do hủy', b.statusNote);
  if (_dm.cancel === String(b.briefId) && _dmCanCancel(b)){
    h += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><input type="text" placeholder="Lý do hủy" value="' + _dmEsc(_dm.reason) + '" oninput="_dm.reason=this.value" style="' + _dmInp + ';flex:1 1 200px;width:auto">' +
      '<button class="btn sm primary" onclick="_dmCancelDo()">Xác nhận hủy</button><button class="btn sm" onclick="_dmCancelAsk(\'\')">Không hủy</button></div>';
  } else {
    var btns = '';
    if (_dmCanOrder(b)) btns += '<button class="btn sm primary" data-id="' + id + '" onclick="_dmOpenOrder(this.dataset.id)">🧾 Lên đơn chuẩn</button>';
    if (_dmCanEdit(b)) btns += '<button class="btn sm primary" data-id="' + id + '" onclick="_dmForward(this.dataset.id)">📨 Chuyển tiếp</button><button class="btn sm" data-id="' + id + '" onclick="_dmEdit(this.dataset.id)">✎ Sửa</button>';
    if (_dmCanCancel(b)) btns += '<button class="btn sm" data-id="' + id + '" onclick="_dmCancelAsk(this.dataset.id)">Hủy đơn mẫu</button>';
    if (btns) h += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' + btns + '</div>';
  }
  return h + '</div>';
}
function _dmShown(){
  var q = _dmFold(_dm.q).trim();
  return ((_dm.data && _dm.data.briefs) || []).filter(function(b){
    return (!_dm.status || b.status === _dm.status) && (!q || _dmFold([b.briefId, b.custName, b.phone, b.saleName, b.createdBy, b.productInfo, b.orderId].join(' ')).indexOf(q) > -1);
  });
}
function _dmListHtml(){
  if (_dm.loading && !_dm.data) return '<div style="color:var(--muted);padding:14px">Đang tải…</div>';
  if (!_dm.data) return '';
  var rows = _dmShown();
  if (!rows.length) return '<div style="color:var(--muted);padding:14px">' + (_dm.data.briefs.length ? 'Không có đơn mẫu khớp bộ lọc.' : 'Chưa có đơn mẫu nào.') + '</div>';
  return rows.map(function(b){
    var id = _dmEsc(b.briefId), isOpen = _dm.open === String(b.briefId);
    return '<div style="border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:6px;max-width:760px">' +
      '<div data-id="' + id + '" onclick="_dmToggle(this.dataset.id)" style="cursor:pointer"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>' + _dmEsc(b.custName || b.phone) + '</b> ' + _dmChip(b.status) +
      '<span style="margin-left:auto;font-weight:700">' + _dmVnd(b.totalNoShip) + '</span></div>' +
      '<div style="font-size:12px;color:var(--muted);margin-top:2px">' + id + ' · ' + _dmEsc(b.phone) + (b.classification ? ' · ' + _dmEsc(b.classification) : '') + ' · ' + _dmEsc(b.saleName || b.createdBy) + ' · ' + _dmEsc(_dmDmyHm(b.createdAt)) + ' ' + (isOpen ? '▲' : '▼') + '</div></div>' +
      (isOpen ? _dmDetailHtml(b) : '') + '</div>';
  }).join('');
}
// Admin chọn ai nhận chuông "Đơn mẫu cần lên đơn" (Settings crmOrderEntryUsers). Trống = mọi admin.
function _dmRecvHtml(){
  var D = _dm.data; if (!D || !Array.isArray(D.entryUsers)) return '';   // chỉ admin mới có entryUsers
  var people = D.people || [], nm = function(u){ var p = people.filter(function(x){ return x.username === u; })[0]; return p ? p.name : u; };
  var c = _dm.cfg, dis = _dm.busy ? ' disabled' : '';
  if (!c) return '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:12px;margin-bottom:8px"><span>🔔 Người nhận chuông đơn mẫu: <b>' + (D.entryUsers.length ? D.entryUsers.map(nm).map(_dmEsc).join(', ') : 'mọi admin') + '</b></span><button class="btn sm" onclick="_dmCfgOpen()">Đổi người nhận</button></div>';
  var chips = c.users.map(function(u){ return '<button class="btn sm" data-u="' + _dmEsc(u) + '" onclick="_dmCfgDel(this.dataset.u)" title="Bỏ người này"' + dis + '>' + _dmEsc(nm(u)) + ' ✕</button>'; }).join(' ');
  var opts = people.filter(function(p){ return c.users.indexOf(p.username) < 0; }).map(function(p){ return '<option value="' + _dmEsc(p.username) + '">' + _dmEsc(p.name) + (p.name !== p.username ? ' (' + _dmEsc(p.username) + ')' : '') + '</option>'; }).join('');
  return '<div style="margin-bottom:10px;padding:8px 10px;border:1px solid var(--border);border-radius:8px"><div style="font-size:13px;font-weight:700">Ai nhận chuông khi có đơn mẫu cần lên đơn?</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px">' + chips + '<select aria-label="thêm người nhận" style="max-width:240px;flex:none" onchange="_dmCfgAdd(this.value)"' + dis + '><option value="">＋ thêm người nhận…</option>' + opts + '</select></div>' +
    '<div style="font-size:11px;color:var(--muted);margin-top:4px">Không chọn ai = tất cả admin đang hoạt động nhận chuông.</div>' + (c.msg ? '<div style="font-size:12px;font-weight:600;margin-top:4px">' + _dmEsc(c.msg) + '</div>' : '') +
    '<div style="display:flex;gap:6px;margin-top:8px"><button class="btn sm primary" onclick="_dmCfgSave()"' + dis + '>Lưu</button><button class="btn sm" onclick="_dmCfgClose()"' + dis + '>Bỏ</button></div></div>';
}
function _dmCfgOpen(){ _dm.cfg = { users: ((_dm.data && _dm.data.entryUsers) || []).slice(), msg: '' }; _dmRender(); }
function _dmCfgClose(){ _dm.cfg = null; _dmRender(); }
function _dmCfgAdd(u){ if (!_dm.cfg || !u || _dm.cfg.users.indexOf(u) > -1) return; _dm.cfg.users.push(u); _dmRender(); }
function _dmCfgDel(u){ if (!_dm.cfg) return; _dm.cfg.users = _dm.cfg.users.filter(function(x){ return x !== u; }); _dmRender(); }
async function _dmCfgSave(){
  if (!_dm.cfg || _dm.busy) return;
  _dm.busy = true; _dm.cfg.msg = ''; _dmRender();
  var d = await _dmPost({ action: 'crmBriefEntryUsers', users: _dm.cfg.users });
  _dm.busy = false;
  if (d && d.ok){ if (_dm.data){ _dm.data.entryUsers = d.entryUsers || []; _dm.data.receivers = d.receivers || []; } _dm.cfg = null; _dm.msg = '✓ Đã lưu người nhận chuông đơn mẫu.'; _dm.msgOk = true; }
  else _dm.cfg.msg = '❌ ' + ((d && (d.error || d.message)) || 'Không lưu được.');
  _dmRender();
}
function _dmHtml(){
  if (_dm.form) return _dmFormHtml();
  var all = (_dm.data && _dm.data.briefs) || [];
  var seg = function(s, t){ var n = all.filter(function(b){ return !s || b.status === s; }).length; return '<button class="btn sm' + (_dm.status === s ? ' primary' : '') + '" data-s="' + _dmEsc(s) + '" onclick="_dmFilter(this.dataset.s)">' + _dmEsc(t) + ' (' + n + ')</button>'; };
  return '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><div style="font-size:18px;font-weight:700">📝 Đơn mẫu</div>' +
    (_dmCanWrite() ? '<button class="btn primary sm" onclick="_dmNew()">+ Đơn mẫu mới</button>' : '') + '<button class="btn sm" onclick="_dmLoad()">↻ Làm mới</button></div>' +
    _dmRecvHtml() +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">' + seg('', 'Tất cả') + _DM_STATUS.map(function(s){ return seg(s, s); }).join('') + '</div>' +
    '<input type="text" placeholder="🔍 Tìm tên, SĐT, mã, sản phẩm…" value="' + _dmEsc(_dm.q) + '" oninput="_dmQ(this.value)" style="' + _dmInp + ';max-width:360px;margin-bottom:8px">' +
    '<div id="dm-msg" style="margin-bottom:6px">' + _dmMsgHtml() + '</div>' +
    (_dm.err ? '<div style="color:#dc2626;padding:6px 0">' + _dmEsc(_dm.err) + '</div>' : '') +
    (_dm.data && _dm.data.total > all.length ? '<div style="font-size:12px;color:var(--muted);margin-bottom:6px">Đang hiện ' + all.length + ' đơn mẫu mới nhất trong ' + _dm.data.total + '.</div>' : '') +
    '<div id="dm-list">' + _dmListHtml() + '</div>';
}
function _dmRender(){ var w = document.getElementById('xt-wrap-crmbriefs'); if (w) w.innerHTML = _dmHtml(); }
registerExtraTab('crmbriefs', '📝 Đơn mẫu', function(){ _dmRender(); _dmLoad(); });

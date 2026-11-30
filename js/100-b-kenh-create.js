// ════════════════════════════════════════════════════════════════════
//  ĐƠN CÁC KÊNH — bước B3/8: hộp "Tạo nhiệm vụ mới" (form lên đơn kiểu Base: SĐT = tên nhiệm vụ).
//  Backend: GAS POST kenhSave {refKey, order} (khối 36_CrmStage). Server kiểm lại toàn bộ; refKey giữ nguyên khi lỗi/thử lại → không tạo 2 đơn.
//  Cùng hộp này dùng để SỬA đơn từ trang chi tiết (_knOpenEdit → kenhUpdate, chỉ gửi trường đã đổi).
//  Bản nháp tạo mới giữ trong _knfNew: lỡ bấm ra ngoài hộp thì mở lại vẫn còn; chỉ xoá khi bấm "Huỷ" hoặc tạo xong.
//  Nạp SAU js/100-a (dùng _knEsc, _knPost, _knModal, _knLoad). Test: tools/test-kenh-create-ui.js
// ════════════════════════════════════════════════════════════════════
var _knf = null, _knfNew = null;   // _knf = form đang mở (tạo mới hoặc sửa); _knfNew = nháp tạo mới
function _knfMyName(){ try { return String((typeof currentUser !== 'undefined' && currentUser && currentUser.name) || ''); } catch(e){ return ''; } }
function _knfBlank(){
  return { phone:'', custName:'', kenh:(typeof _kn !== 'undefined' && _kn.kenh) || '', saleName:_knfMyName(), product:'', phanLoai:'', total:'', deposit:'', diffExchange:'', description:'', splitNote:'', followers:[], transferImages:[], attachments:[], refKey:'', busy:false, err:'' };
}
// Người dùng đang hoạt động (danh sách tài khoản đã tải sẵn của app) → dùng cho Sale bán / Người theo dõi / Người được giao.
function _knPeople(){
  var l = (typeof accounts !== 'undefined' && Array.isArray(accounts)) ? accounts : [];
  return l.filter(function(u){ return u && u.username && u.active !== false && u.role !== 'demo'; })
    .map(function(u){ return { username:String(u.username), name:String(u.name || u.username) }; })
    .sort(function(a, b){ return a.name.localeCompare(b.name, 'vi'); });
}
function _knPersonName(username){ var p = _knPeople().filter(function(x){ return x.username.toLowerCase() === String(username || '').toLowerCase(); })[0]; return p ? p.name : String(username || ''); }
function _knDigits(v){ return String(v == null ? '' : v).replace(/\D/g, '').replace(/^0+(?=\d)/, ''); }
// Số tiền có dấu chấm ngăn nghìn; signed = cho phép dấu trừ ở đầu (chênh đơn đổi). Trả chuỗi hiển thị.
function _knMoneyText(v, signed){
  var s = String(v == null ? '' : v).trim(), neg = signed && s.charAt(0) === '-', d = _knDigits(s);
  return (neg ? '-' : '') + d.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
// Đọc số tiền kiểu Base: 15tr · 14tr5 (=14,5 triệu) · 2tr250 · 1,5tr · 500k · 2k5 · 2.250.000 · 1.000.000đ · -200k. Rỗng → 0; không hiểu → NaN.
function _knParseMoney(v){
  var s = String(v == null ? '' : v).toLowerCase().replace(/đ|vnd|vnđ/g, '').replace(/\s+/g, ''); if (!s) return 0;
  var neg = false, m; if (s.charAt(0) === '-' || s.charAt(0) === '−'){ neg = true; s = s.slice(1); }
  var sg = neg ? -1 : 1;
  if ((m = /^(\d+)(?:tr|triệu|trieu|m)(\d{1,3})?$/.exec(s))){ var fr = m[2] ? (m[2].length === 3 ? Number(m[2]) / 1000 : Number('0.' + m[2])) : 0; return sg * Math.round((Number(m[1]) + fr) * 1e6); }
  if ((m = /^(\d+)[.,](\d+)(?:tr|triệu|trieu|m)$/.exec(s))) return sg * Math.round(Number(m[1] + '.' + m[2]) * 1e6);
  if ((m = /^(\d+)(?:k|nghìn|nghin|ngàn|ngan)(\d{1,3})?$/.exec(s))){ var f2 = m[2] ? Number('0.' + m[2]) : 0; return sg * Math.round((Number(m[1]) + f2) * 1000); }
  if ((m = /^(\d+)[.,](\d+)(?:k|nghìn|nghin|ngàn|ngan)$/.exec(s))) return sg * Math.round(Number(m[1] + '.' + m[2]) * 1000);
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return sg * Number(s.replace(/[.,]/g, ''));
  if (/^\d+$/.test(s)) return sg * Number(s);
  return NaN;
}
function _knMoneyVal(v){ var n = _knParseMoney(v); return isNaN(n) ? 0 : n; }
function _knMoneyBad(v){ return isNaN(_knParseMoney(v)); }
function _knMoneyHint(key){ var raw = _knf ? _knf[key] : ''; if (!String(raw || '').trim()) return ''; var n = _knParseMoney(raw); return isNaN(n) ? '<span style="color:#b91c1c">Không hiểu số này — nhập 15tr, 14tr5, 500k hoặc 2.250.000</span>' : (/[^\d.\-]/.test(String(raw)) ? '= ' + _knVnd(n) : ''); }
function _knfHint(key){ var h = document.getElementById('knf-hint-' + key); if (h) h.innerHTML = _knMoneyHint(key); }
function _knfMoney(el, key){
  var raw = String(el.value || '');
  if (/[^\d.,\-−\s]/.test(raw)){ _knf[key] = raw; _knfHint(key); return; }   // đang gõ kiểu 14tr5 / 500k → để nguyên, hiện "= …đ" bên dưới
  var pos = el.selectionStart == null ? raw.length : el.selectionStart, before = raw.slice(0, pos).replace(/[^\d-]/g, '').length;
  var out = _knMoneyText(raw, key === 'diffExchange');
  if (out !== raw){
    el.value = out;
    var p = 0, c = 0; while (p < out.length && c < before){ if (out.charAt(p) !== '.') c++; p++; }   // giữ con trỏ sau đúng chừng ấy ký tự
    try { el.setSelectionRange(p, p); } catch(e){}
  }
  _knf[key] = out; _knfHint(key);
}
// Rời ô tiền: "14tr5" → 14.500.000 (đọc được thì đổi sang dạng có dấu chấm; không đọc được thì giữ nguyên để báo lỗi).
function _knfMoneyDone(el, key){
  var raw = String(el.value || ''); if (!raw.trim()){ _knf[key] = ''; _knfHint(key); return; }
  var n = _knParseMoney(raw); if (isNaN(n)){ _knf[key] = raw; _knfHint(key); return; }
  if (n < 0 && key !== 'diffExchange') n = Math.abs(n);
  var out = (n < 0 ? '-' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  el.value = out; _knf[key] = out; _knfHint(key);
}
function _knfSet(key, v){ if (_knf) _knf[key] = v; }
// Kiểm trước khi gửi (cùng điều kiện với server _kenhNormalize_). Trả câu báo lỗi hoặc ''.
function _knfValidate(f){
  var ph = (typeof normPhone === 'function') ? normPhone(f.phone) : String(f.phone || '').replace(/\D/g, '');
  if (!ph || String(ph).length < 9) return 'Nhập số điện thoại khách.';
  if (!String(f.kenh).trim()) return 'Chọn Kênh bán.';
  if (!String(f.saleName).trim()) return 'Chọn Sale bán.';
  if (!String(f.product).trim()) return 'Nhập Sản phẩm order.';
  if (!String(f.phanLoai).trim()) return 'Chọn Phân loại.';
  if (_knMoneyBad(f.deposit) || _knMoneyBad(f.total) || _knMoneyBad(f.diffExchange)) return 'Có ô số tiền không hiểu được — nhập kiểu 15tr, 14tr5, 500k hoặc 2.250.000.';
  if (_knMoneyVal(f.deposit) > _knMoneyVal(f.total) && f.phanLoai !== 'Thanh toán toàn bộ') return 'Giá trị cọc không được lớn hơn tổng giá trị đơn.';
  return '';
}
function _knfPayload(f){
  return { phone:String(f.phone).trim(), custName:String(f.custName).trim(), kenh:String(f.kenh).trim(), saleName:String(f.saleName).trim(), product:String(f.product).trim(), phanLoai:f.phanLoai,
    total:_knMoneyVal(f.total), deposit:_knMoneyVal(f.deposit), diffExchange:_knMoneyVal(f.diffExchange), description:String(f.description).trim(), splitNote:String(f.splitNote || '').trim(), followers:f.followers.slice() };
}
function _knfFollowHtml(){
  var chips = _knf.followers.map(function(u, i){ return '<span class="btn sm" style="cursor:default">' + _knEsc(_knPersonName(u)) + ' <b style="cursor:pointer" title="Bỏ" onclick="_knfUnfollow(' + i + ')">✕</b></span>'; }).join('');
  var opts = _knPeople().filter(function(p){ return _knf.followers.indexOf(p.username) < 0; }).map(function(p){ return '<option value="' + _knEsc(p.username) + '">' + _knEsc(p.name) + '</option>'; }).join('');
  return '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + chips + '<select onchange="_knfFollow(this.value)" style="max-width:220px;padding:5px 8px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--surface,#fff);color:inherit"><option value="">＋ Thêm người</option>' + opts + '</select></div>';
}
function _knfFollowRender(){ var b = document.getElementById('knf-follow'); if (b) b.innerHTML = _knfFollowHtml(); }
function _knfFollow(u){ if (u && _knf.followers.indexOf(u) < 0) _knf.followers.push(u); _knfFollowRender(); }
function _knfUnfollow(i){ _knf.followers.splice(i, 1); _knfFollowRender(); }
function _knfHtml(){
  var f = _knf, E = _knEsc, d = (typeof _kn !== 'undefined' && _kn.data) || {};
  var inp = 'width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--surface,#fff);color:inherit';
  var lab = function(t, req, body, full){ return '<label style="display:block;font-size:12px;color:var(--muted);' + (full ? 'grid-column:1/-1' : '') + '">' + t + (req ? ' <b style="color:#dc2626">*</b>' : '') + body + '</label>'; };
  var text = function(k, ph, extra){ return '<input id="knf-' + k + '" value="' + E(f[k]) + '" placeholder="' + E(ph || '') + '" ' + (extra || '') + ' oninput="_knfSet(\'' + k + '\',this.value)" style="' + inp + '">'; };
  var money = function(k){ return '<input id="knf-' + k + '" type="text" inputmode="text" autocomplete="off" value="' + E(f[k]) + '" placeholder="VD: 14tr5, 500k" oninput="_knfMoney(this,\'' + k + '\')" onchange="_knfMoneyDone(this,\'' + k + '\')" style="' + inp + '"><span id="knf-hint-' + k + '" style="display:block;min-height:14px;font-size:11px;color:var(--muted)">' + _knMoneyHint(k) + '</span>'; };
  var area = function(k, rows){ return '<textarea id="knf-' + k + '" rows="' + rows + '" oninput="_knfSet(\'' + k + '\',this.value)" style="' + inp + '">' + E(f[k]) + '</textarea>'; };
  var channels = (d.channels || []).map(function(c){ return '<option value="' + E(c.name) + '">'; }).join('');
  var sales = _knPeople().map(function(p){ return '<option value="' + E(p.name) + '">'; }).join('');
  var kinds = (d.phanLoai || ['Thanh toán toàn bộ', 'Cọc trước', 'Thu COD']).map(function(k){ return '<option value="' + E(k) + '"' + (f.phanLoai === k ? ' selected' : '') + '>' + E(k) + '</option>'; }).join('');
  return '<div style="padding:16px 18px"><div style="font-weight:700;font-size:16px;margin-bottom:12px">' + (f.editId ? 'Sửa thông tin đơn' : 'Tạo nhiệm vụ mới') + '</div>' +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">' +
    lab('Tên nhiệm vụ (SĐT khách)', true, text('phone', '09…', 'inputmode="tel" autocomplete="off"')) +
    lab('Tên khách', false, text('custName')) +
    lab('Kênh bán', true, text('kenh', 'Chọn hoặc gõ kênh mới', 'list="knf-kenh-list" autocomplete="off"') + '<datalist id="knf-kenh-list">' + channels + '</datalist>') +
    lab('Sale bán (chọn nhiều nếu chung đơn)', true, '<div id="knf-sale-box">' + _knfSaleHtml() + '</div><datalist id="knf-sale-list">' + sales + '</datalist>') +
    lab('Sản phẩm order', true, area('product', 3), true) +
    lab('Phân loại', true, '<select id="knf-phanLoai" onchange="_knfSet(\'phanLoai\',this.value)" style="' + inp + '"><option value="">— Chọn —</option>' + kinds + '</select>') +
    lab('Giá trị cọc', false, money('deposit')) +
    lab('Tổng giá trị đơn (không ship)', false, money('total')) +
    lab('Giá trị chênh đơn đổi', false, money('diffExchange')) +
    lab('Mô tả', false, area('description', 2), true) +
    lab('Ghi chú chia tỷ lệ <span style="font-weight:400">(sale tự ghi — VD: sản phẩm 1 chia 2 sale, sản phẩm 2 chỉ 1 sale; chia % chi tiết do bộ phận lên đơn làm)</span>', false, area('splitNote', 2), true) +
    // Sửa đơn: tệp đính kèm thêm / gỡ ngay ở trang chi tiết, không nằm trong hộp này.
    (f.editId || typeof _knPickerHtml !== 'function' ? '' : ['transferImages', 'attachments'].map(function(k){ return '<div style="grid-column:1/-1;font-size:12px;color:var(--muted)">' + KNF_TITLES[k] + _knPickerHtml('f:' + k) + '</div>'; }).join('')) +
    (f.editId ? '' : '<div style="grid-column:1/-1;font-size:12px;color:var(--muted)">Người theo dõi<div id="knf-follow">' + _knfFollowHtml() + '</div></div>') + '</div>' +
    '<div id="knf-err" style="color:#b91c1c;font-size:12px;min-height:18px;margin-top:8px">' + E(f.err) + '</div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px"><button class="btn" onclick="_knfCancel()">Huỷ</button><button id="knf-save" class="btn primary" onclick="_knfSave()"' + (f.busy ? ' disabled' : '') + '>' + (f.busy ? (f.editId ? '⏳ Đang lưu…' : '⏳ Đang tạo…') : (f.editId ? 'Lưu' : 'Tạo nhiệm vụ')) + '</button></div></div>';
}
// Sale bán: chọn NHIỀU người nếu chung đơn. Lưu trong f.saleName dạng "A, B" (server tách theo dấu phẩy); hiện thành chip, thêm bằng Enter/chọn gợi ý.
function _knSaleList(f){ return String(f.saleName || '').split(/[,;\n]/).map(function(x){ return x.trim(); }).filter(String); }
function _knfSaleHtml(){
  var chips = _knSaleList(_knf).map(function(n, i){ return '<span class="btn sm" style="cursor:default">' + _knEsc(n) + ' <b style="cursor:pointer" title="Bỏ" onclick="_knfSaleDel(' + i + ')">✕</b></span>'; }).join('');
  return '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + chips + '<input id="knf-sale-in" list="knf-sale-list" autocomplete="off" placeholder="＋ Thêm sale (Enter)" onkeydown="if(event.key===\'Enter\'||event.key===\',\'){event.preventDefault();_knfSaleAdd(this.value)}" onchange="_knfSaleAdd(this.value)" style="flex:1;min-width:140px;padding:6px 8px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--surface,#fff);color:inherit"></div>';
}
function _knfSaleRender(focus){ var b = document.getElementById('knf-sale-box'); if (b) b.innerHTML = _knfSaleHtml(); if (focus){ var i = document.getElementById('knf-sale-in'); if (i && i.focus) i.focus(); } }
function _knfSaleAdd(v){
  if (!_knf) return; v = String(v || '').trim().replace(/[,;]+$/, ''); if (!v) return;
  var l = _knSaleList(_knf); if (l.map(function(x){ return x.toLowerCase(); }).indexOf(v.toLowerCase()) < 0) l.push(v);
  _knf.saleName = l.join(', '); _knfSaleRender(true);
}
function _knfSaleDel(i){ if (!_knf) return; var l = _knSaleList(_knf); l.splice(i, 1); _knf.saleName = l.join(', '); _knfSaleRender(false); }
function _knfRender(){ _knModal(_knfHtml(), { wide: 640 }); }
function _knOpenCreate(){
  if (!_knfNew) _knfNew = _knfBlank();
  _knf = _knfNew; _knfRender();
  var t = document.getElementById('knf-phone'); if (t && t.focus) t.focus();
}
function _knOpenEdit(o){
  var money = function(n, signed){ return Number(n) ? _knMoneyText(String(Math.round(Number(n))), signed) : ''; }, s = function(v){ return String(v == null ? '' : v); };
  _knf = { editId:String(o.id), phone:s(o.phone), custName:s(o.custName), kenh:s(o.kenh), saleName:s(o.saleName), product:s(o.product), phanLoai:s(o.phanLoai), total:money(o.total), deposit:money(o.deposit),
    diffExchange:money(o.diffExchange, true), description:s(o.description), splitNote:s(o.splitNote), followers:[], refKey:'', busy:false, err:'' };
  _knf.orig = _knfPayload(_knf); _knfRender();
}
function _knfBackToDetail(id){ if (typeof _knOpenDetail === 'function') _knOpenDetail(id); else _knModalClose(); }
function _knfCancel(){
  var id = _knf && _knf.editId; _knf = null;
  if (id) _knfBackToDetail(id); else { _knfNew = null; _knModalClose(); }
}
function _knfOpenNow(){ return !!document.getElementById('knf-save'); }
async function _knfSave(){
  var f = _knf; if (!f || f.busy) return;
  f.err = _knfValidate(f);
  if (f.err){ _knfRender(); return; }
  if (f.editId) return _knfSaveEdit(f);
  if (typeof _knUploading === 'function' && (_knUploading('f:transferImages') || _knUploading('f:attachments'))){ f.err = '⏳ Đợi tải ảnh / tệp xong rồi bấm tạo.'; _knfRender(); return; }
  if (!f.refKey) f.refKey = 'kn-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  f.busy = true; _knfRender();
  var d = null, err = '';
  try { d = await _knPost('kenhSave', { refKey:f.refKey, order:Object.assign(_knfPayload(f), { transferImages:(f.transferImages || []).slice(), attachments:(f.attachments || []).slice() }) }); }
  catch(e){ err = 'Lỗi kết nối: ' + (e && e.message || e) + '. Bấm "Tạo nhiệm vụ" lại (không bị tạo trùng).'; }
  f.busy = false;
  if (d && d.ok && d.order){
    if (_knfNew === f) _knfNew = null;
    if (_knf === f){ _knf = null; if (_knfOpenNow()) _knModalClose(); }
    // Đơn mới phải nhìn thấy ngay: bỏ lọc kênh khác / chữ tìm, nới ngày đến hôm nay.
    if (_kn.kenh && _kn.kenh !== d.order.kenh) _kn.kenh = '';
    _kn.q = ''; if (_kn.to && _kn.to < _knToday()) _kn.to = _knToday();
    _knToast('✓ Đã tạo nhiệm vụ ' + (d.order.maBoDem || d.order.id));
    _knLoad(); return;
  }
  f.err = err || (d && (d.error || d.message)) || 'Không tạo được (GAS chưa deploy kenhSave?).';
  if (_knf === f && _knfOpenNow()) _knfRender(); else _knToast('❌ ' + f.err);
}
async function _knfSaveEdit(f){
  var now = _knfPayload(f), patch = {};
  Object.keys(now).forEach(function(k){ if (k !== 'followers' && now[k] !== f.orig[k]) patch[k] = now[k]; });
  if (!Object.keys(patch).length){ _knf = null; _knfBackToDetail(f.editId); return; }
  f.busy = true; _knfRender();
  var d = null, err = '';
  try { d = await _knPost('kenhUpdate', { id:f.editId, patch:patch }); }
  catch(e){ err = 'Lỗi kết nối: ' + (e && e.message || e); }
  f.busy = false;
  if (d && d.ok){
    _knToast('✓ Đã lưu thay đổi');
    if (_knf === f){ var still = _knfOpenNow(); _knf = null; if (still) _knfBackToDetail(f.editId); }
    _knLoad(); return;
  }
  f.err = err || (d && (d.error || d.message)) || 'Không lưu được.';
  if (_knf === f && _knfOpenNow()) _knfRender(); else _knToast('❌ ' + f.err);
}

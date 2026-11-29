// ════════════════════════════════════════════════════════════════════
//  ĐƠN CÁC KÊNH — bước B3/8: form "TẠO NHIỆM VỤ MỚI" đúng như Base (ảnh 2–3 Duyên gửi) — nút "＋ Tạo nhiệm vụ" của tab 📦 Đơn các kênh (js/100-a) gọi _knOpenCreate().
//  Trường: Tên nhiệm vụ = SĐT khách (viết liền) · Kênh bán * · Sale bán * (chọn nhiều nếu chung đơn) · Sản phẩm order * · Phân loại * (Thanh toán toàn bộ / Cọc trước / Thu COD)
//          · Giá trị cọc đơn hàng (số tiền CK) * · Tổng giá trị đơn hàng (KHÔNG ship) * · Giá trị chênh đơn đổi (+ tăng / − giảm)
//          · ĐẦU VÀO giai đoạn Tiếp nhận đơn: Hình ảnh chuyển khoản · Mô tả nhiệm vụ · Người theo dõi · Tài liệu đính kèm (ảnh/tệp: tải lên ở B7 — hiện ô bị khoá).
//  Ô tiền nhập kiểu Base được: 15tr · 14tr5 · 500k · 2.250.000 · 1,5tr (hàm _knParseMoney). Bấm Lưu 2 lần không tạo 2 đơn (refKey cố định mỗi lần mở form; server chống trùng).
//  Lưu → GAS kenhSave (sheet riêng "Đơn Kênh"). Xong: đóng form, tải lại bảng, mở chi tiết đơn nếu đã có _knOpenDetail (B4). Test: tools/test-kenh-create-ui.js
//  Dùng hàm chung của js/100-a (_knPost/_knGet/_knModal/_knEsc/_knVnd…) nên nạp SAU js/100-a. Gỡ = xoá file + thẻ script.
// ════════════════════════════════════════════════════════════════════
var _knf = null;   // trạng thái form đang mở
// "14tr5" → 14.500.000 · "500k" → 500.000 · "1,5tr" → 1.500.000 · "2.250.000" → 2.250.000 · "15 triệu" · "2tr250" → 2.250.000. Không hiểu → NaN. Rỗng → 0.
function _knParseMoney(v){
  var s = String(v == null ? '' : v).toLowerCase().replace(/đ|vnd|vnđ/g, '').replace(/\s+/g, '').trim(); if (!s) return 0;
  var neg = false; if (s.charAt(0) === '-' || s.charAt(0) === '−') { neg = true; s = s.slice(1); }
  var m;
  if ((m = /^(\d+)(?:tr|triệu|trieu|m)(\d{1,3})?$/.exec(s))) { var frac = m[2] ? Number('0.' + m[2]) : 0; if (m[2] && m[2].length === 3) frac = Number(m[2]) / 1000; return (neg ? -1 : 1) * Math.round((Number(m[1]) + frac) * 1e6); }
  if ((m = /^(\d+)[.,](\d+)(?:tr|triệu|trieu|m)$/.exec(s))) return (neg ? -1 : 1) * Math.round(Number(m[1] + '.' + m[2]) * 1e6);
  if ((m = /^(\d+)(?:k|nghìn|nghin|ngàn|ngan)(\d{1,3})?$/.exec(s))) { var f2 = m[2] ? Number('0.' + m[2]) : 0; return (neg ? -1 : 1) * Math.round((Number(m[1]) + f2) * 1000); }
  if ((m = /^(\d+)[.,](\d+)(?:k|nghìn|nghin|ngàn|ngan)$/.exec(s))) return (neg ? -1 : 1) * Math.round(Number(m[1] + '.' + m[2]) * 1000);
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return (neg ? -1 : 1) * Number(s.replace(/[.,]/g, ''));   // 2.250.000 hoặc 2,250,000
  if (/^\d+$/.test(s)) return (neg ? -1 : 1) * Number(s);
  return NaN;
}
function _knFormBlank(){
  var who = ''; try { if (typeof currentUser !== 'undefined' && currentUser) who = String(currentUser.name || currentUser.username || ''); } catch(e){}
  return { phone:'', kenh:(_kn && _kn.lastKenh) || (_kn && _kn.kenh) || '', sales: who ? [who] : [], product:'', phanLoai:'', deposit:'', total:'', diff:'', description:'', followers:[],
    refKey: 'kn-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), busy:false, err:'', depTouched:false };
}
async function _knLoadUsers(){
  if (_kn.users) return _kn.users;
  try { var d = await _knGet('users', {}); _kn.users = (d && d.users) || []; } catch(e){ _kn.users = []; }
  return _kn.users;
}
function _knOpenCreate(){
  _knf = _knFormBlank(); _knFormRender();
  _knLoadUsers().then(function(){ if (_knf) _knFormRender(true); });
}
// Ô nhập chung. Nhập tới đâu ghi vào _knf tới đó (KHÔNG vẽ lại cả form → không mất con trỏ/chữ đang gõ).
function _knFld(label, req, inner, hint){
  return '<div style="display:flex;gap:12px;padding:8px 0;align-items:flex-start;flex-wrap:wrap"><div style="flex:0 0 150px;font-size:12px;font-weight:600">' + _knEsc(label) + (req ? ' *' : '') + (hint ? '<div style="font-weight:400;color:var(--muted);font-size:11px">' + _knEsc(hint) + '</div>' : '') + '</div><div style="flex:1;min-width:220px">' + inner + '</div></div>';
}
function _knIn(key, ph, extra){ return '<input id="knf-' + key + '" value="' + _knEsc(_knf[key]) + '" placeholder="' + _knEsc(ph || '') + '" oninput="_knFSet(\'' + key + '\',this.value)" ' + (extra || '') + ' style="width:100%;box-sizing:border-box">'; }
function _knChips(key, listId, ph){
  var arr = _knf[key];
  return '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + arr.map(function(n, i){ return '<span style="background:var(--surface2,#eef2ff);border:1px solid var(--border);border-radius:14px;padding:2px 8px;font-size:12px">' + _knEsc(n) + ' <a href="javascript:void 0" onclick="_knChipDel(\'' + key + '\',' + i + ')" style="text-decoration:none;color:#b91c1c">×</a></span>'; }).join('') +
    '<input id="knf-' + key + '-in" list="' + listId + '" placeholder="' + _knEsc(ph) + '" onkeydown="if(event.key===\'Enter\'||event.key===\',\'){event.preventDefault();_knChipAdd(\'' + key + '\',this.value)}" onchange="_knChipAdd(\'' + key + '\',this.value)" style="flex:1;min-width:140px"></div>';
}
function _knMoneyIn(key, ph){ return _knIn(key, ph, 'inputmode="text"') + '<div id="knf-' + key + '-hint" style="font-size:11px;color:var(--muted);min-height:14px">' + _knMoneyHint(key) + '</div>'; }
function _knMoneyHint(key){ var raw = _knf[key]; if (!String(raw).trim()) return ''; var n = _knParseMoney(raw); return isNaN(n) ? '<span style="color:#b91c1c">Không hiểu số này — nhập kiểu 15tr, 14tr5, 500k hoặc 2.250.000</span>' : '= ' + _knVnd(n); }
function _knRestHint(){
  var t = _knParseMoney(_knf.total), d = _knParseMoney(_knf.deposit); if (isNaN(t) || isNaN(d) || !_knf.phanLoai) return '';
  if (_knf.phanLoai === 'Cọc trước' || _knf.phanLoai === 'Thu COD') return 'Còn phải thu khi giao hàng (COD): <b>' + _knVnd(Math.max(0, t - d)) + '</b>';
  return '';
}
function _knFormRender(keepFocus){
  if (!_knf) return;
  var users = _kn.users || [], channels = (_kn.data && _kn.data.channels) || [];
  var names = {}; users.forEach(function(u){ [u.name, u.username].forEach(function(x){ x = String(x || '').trim(); if (x) names[x] = 1; }); });
  var dlSale = Object.keys(names).map(function(n){ return '<option value="' + _knEsc(n) + '">'; }).join('');
  var dlFollow = users.map(function(u){ var v = String(u.username || '').trim(); return v ? '<option value="' + _knEsc(v) + '">' + _knEsc(u.name || '') + '</option>' : ''; }).join('');
  var dlKenh = channels.map(function(c){ return '<option value="' + _knEsc(c.name) + '">'; }).join('');
  var phanLoai = ((_kn.data && _kn.data.phanLoai) || ['Thanh toán toàn bộ', 'Cọc trước', 'Thu COD']);
  var sel = '<select id="knf-phanLoai" onchange="_knFSet(\'phanLoai\',this.value);_knPhanLoaiChanged()" style="width:100%"><option value="">-- Lựa chọn --</option>' + phanLoai.map(function(p){ return '<option value="' + _knEsc(p) + '"' + (_knf.phanLoai === p ? ' selected' : '') + '>' + _knEsc(p) + '</option>'; }).join('') + '</select>';
  var sec = function(t){ return '<div style="text-align:center;font-size:11px;font-weight:700;letter-spacing:.06em;color:var(--muted);border-top:1px solid var(--border);margin-top:8px;padding-top:10px">' + t + '</div>'; };
  var html = '<div style="padding:0">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 18px;background:var(--surface2,#f3f4f6);border-radius:12px 12px 0 0"><div style="font-weight:800;font-size:15px">TẠO NHIỆM VỤ MỚI</div><a href="javascript:void 0" onclick="_knFormClose()" style="font-size:20px;text-decoration:none;color:var(--muted)">×</a></div>' +
    '<div style="background:#ecfdf0;color:#166534;padding:14px 18px;font-size:12px;line-height:1.9">Cú pháp tạo đơn: <b>SĐT Khách hàng viết liền tiếp</b><br><i>VD: 0987181670</i><br>Lưu ý khai báo đủ thông tin đơn hàng.</div>' +
    '<div style="padding:6px 18px 14px">' +
    _knFld('Tên nhiệm vụ', true, _knIn('phone', 'SĐT khách (VD: 0987181670)', 'inputmode="tel"')) +
    sec('TRƯỜNG DỮ LIỆU KHI NHẬP MỚI') +
    _knFld('Kênh bán', true, '<input id="knf-kenh" list="kn-dl-kenh" value="' + _knEsc(_knf.kenh) + '" placeholder="Chọn kênh hoặc gõ kênh mới" oninput="_knFSet(\'kenh\',this.value)" style="width:100%;box-sizing:border-box"><datalist id="kn-dl-kenh">' + dlKenh + '</datalist>') +
    _knFld('Sale bán', true, _knChips('sales', 'kn-dl-sale', 'Thêm sale (Enter)…') + '<datalist id="kn-dl-sale">' + dlSale + '</datalist>', 'Chọn nhiều nếu chung đơn') +
    _knFld('Sản phẩm order', true, '<textarea id="knf-product" rows="5" oninput="_knFSet(\'product\',this.value)" placeholder="Tên-số đt-địa chỉ&#10;Tên sản phẩm, số lượng kèm giá tiền từng SP, chất liệu, loại vàng, màu sắc, size, ctkm, quà tặng, có free ship không…" style="width:100%;box-sizing:border-box">' + _knEsc(_knf.product) + '</textarea>') +
    _knFld('Phân loại', true, sel) +
    _knFld('Giá trị cọc đơn hàng (số tiền ck)', true, _knMoneyIn('deposit', 'Vui lòng nhập một số (VD: 1tr, 500k)')) +
    _knFld('Tổng giá trị đơn hàng (ko ship)', true, _knMoneyIn('total', 'Vui lòng nhập một số (VD: 14tr5)') + '<div id="knf-rest" style="font-size:12px;margin-top:2px">' + _knRestHint() + '</div>') +
    _knFld('Giá trị chênh của đơn đổi', false, _knMoneyIn('diff', 'Số dương nếu giá trị đơn tăng, số âm nếu giá trị đơn giảm'), 'Số dương nếu giá trị đơn tăng, số âm nếu giảm') +
    sec('ĐẦU VÀO CHO GIAI ĐOẠN <span style="background:var(--surface2,#eef2ff);padding:2px 8px;border-radius:4px">TIẾP NHẬN ĐƠN</span>') +
    _knFld('Hình ảnh chuyển khoản', false, '<input type="file" disabled style="width:100%"><div style="font-size:11px;color:var(--muted)">Tải ảnh lên sẽ có ở bước B7 — tạm thời gửi ảnh bằng bình luận trong đơn.</div>') +
    _knFld('Mô tả nhiệm vụ', false, '<textarea id="knf-description" rows="4" oninput="_knFSet(\'description\',this.value)" placeholder="Mô tả nhiệm vụ" style="width:100%;box-sizing:border-box">' + _knEsc(_knf.description) + '</textarea>', 'Mô tả ngắn về nhiệm vụ') +
    _knFld('Người theo dõi', false, _knChips('followers', 'kn-dl-follow', 'Thêm người theo dõi…') + '<datalist id="kn-dl-follow">' + dlFollow + '</datalist>', 'Người theo dõi') +
    _knFld('Tài liệu đính kèm', false, '<input type="file" disabled style="width:100%"><div style="font-size:11px;color:var(--muted)">Đính kèm tối đa 10 tài liệu — có ở bước B7.</div>') +
    '<div id="knf-err" style="color:#b91c1c;font-size:12px;min-height:18px;margin-top:4px">' + _knEsc(_knf.err) + '</div>' +
    '<div style="display:flex;gap:10px;border-top:1px dashed var(--border);padding-top:12px;margin-top:6px"><button class="btn" style="flex:1" onclick="_knFormClose()">Bỏ qua</button><button class="btn" id="knf-save" style="flex:2;background:#22a722;color:#fff;font-weight:700" onclick="_knFormSave()"' + (_knf.busy ? ' disabled' : '') + '>' + (_knf.busy ? 'Đang tạo…' : 'Tạo nhiệm vụ mới') + '</button></div>' +
    '</div></div>';
  var active = keepFocus && document.activeElement && document.activeElement.id;
  _knModal(html, { wide: 700 });
  if (active) { var a = document.getElementById(active); if (a && a.focus) a.focus(); }
}
function _knFSet(key, v){
  if (!_knf) return; _knf[key] = v;
  if (key === 'deposit') _knf.depTouched = true;
  if (key === 'deposit' || key === 'total' || key === 'diff') {
    var h = document.getElementById('knf-' + key + '-hint'); if (h) h.innerHTML = _knMoneyHint(key);
    var r = document.getElementById('knf-rest'); if (r) r.innerHTML = _knRestHint();
    if (key === 'total') _knAutoDeposit();
  }
}
// Thanh toán toàn bộ → CK mặc định = tổng; Thu COD → 0. Chỉ tự điền khi người dùng CHƯA tự sửa ô cọc.
function _knAutoDeposit(){
  if (!_knf || _knf.depTouched) return;
  var t = _knParseMoney(_knf.total), v = '';
  if (_knf.phanLoai === 'Thanh toán toàn bộ' && !isNaN(t) && t > 0) v = String(t); else if (_knf.phanLoai === 'Thu COD') v = '0'; else return;
  _knf.deposit = v; var el = document.getElementById('knf-deposit'); if (el) el.value = v;
  var h = document.getElementById('knf-deposit-hint'); if (h) h.innerHTML = _knMoneyHint('deposit');
}
function _knPhanLoaiChanged(){ if (!_knf) return; _knf.depTouched = false; _knAutoDeposit(); var r = document.getElementById('knf-rest'); if (r) r.innerHTML = _knRestHint(); }
function _knChipAdd(key, v){
  if (!_knf) return; v = String(v || '').trim().replace(/[,;]+$/, ''); if (!v) return;
  if (_knf[key].map(function(x){ return x.toLowerCase(); }).indexOf(v.toLowerCase()) < 0) _knf[key].push(v);
  _knFormRender(false); var i = document.getElementById('knf-' + key + '-in'); if (i && i.focus) i.focus();
}
function _knChipDel(key, i){ if (!_knf) return; _knf[key].splice(i, 1); _knFormRender(false); }
function _knFormClose(){ _knf = null; _knModalClose(); }
// Kiểm tra giống server (server vẫn là nơi quyết định) → báo lỗi ngay, khỏi chờ mạng.
function _knFormCheck(f){
  var phone = String(f.phone || '').replace(/[\s.\-]/g, '');
  if (!/^(\+?84|0)\d{9}$/.test(phone)) return 'Tên nhiệm vụ phải là SĐT khách (10 số, viết liền — VD: 0987181670).';
  if (!String(f.kenh || '').trim()) return 'Chưa chọn Kênh bán.';
  if (!f.sales.length) return 'Chưa chọn Sale bán.';
  if (!String(f.product || '').trim()) return 'Chưa nhập Sản phẩm order.';
  if (!f.phanLoai) return 'Chưa chọn Phân loại.';
  var dep = _knParseMoney(f.deposit), tot = _knParseMoney(f.total), diff = _knParseMoney(f.diff);
  if (String(f.deposit).trim() === '' || isNaN(dep) || dep < 0) return 'Giá trị cọc (số tiền CK) phải là một số (nhập 0 nếu chưa CK).';
  if (String(f.total).trim() === '' || isNaN(tot) || tot < 0) return 'Tổng giá trị đơn hàng (không ship) phải là một số.';
  if (isNaN(diff)) return 'Giá trị chênh đơn đổi không hiểu được.';
  if (dep > tot && f.phanLoai !== 'Thanh toán toàn bộ') return 'Giá trị cọc không được lớn hơn tổng giá trị đơn.';
  return '';
}
function _knFormPayload(f){
  return { phone: String(f.phone).replace(/[\s.\-]/g, ''), kenh: String(f.kenh).trim(), saleName: f.sales.join(', '), product: String(f.product).trim(), phanLoai: f.phanLoai,
    deposit: _knParseMoney(f.deposit), total: _knParseMoney(f.total), diffExchange: String(f.diff).trim() ? _knParseMoney(f.diff) : 0, description: String(f.description || '').trim(), followers: f.followers.slice() };
}
async function _knFormSave(){
  if (!_knf || _knf.busy) return;
  var err = _knFormCheck(_knf); _knf.err = err;
  var e = document.getElementById('knf-err'); if (e) e.textContent = err;
  if (err) return;
  _knf.busy = true; var b = document.getElementById('knf-save'); if (b){ b.disabled = true; b.textContent = 'Đang tạo…'; }
  try {
    var d = await _knPost('kenhSave', { refKey: _knf.refKey, order: _knFormPayload(_knf) });
    if (d && d.ok && d.order){
      _kn.lastKenh = d.order.kenh; var id = d.order.id; _knf = null; _knModalClose();
      _knToast(d.duplicate ? 'Đơn đã được tạo trước đó (bấm 2 lần).' : '✓ Đã tạo nhiệm vụ ' + d.order.maBoDem);
      if (typeof _knLoad === 'function') await _knLoad();
      if (typeof _knOpenDetail === 'function') _knOpenDetail(id);
      return;
    }
    _knf.err = '❌ ' + ((d && (d.error || d.message)) || 'Không tạo được đơn (GAS chưa deploy kenhSave?).');
  } catch(ex){ _knf.err = '❌ Lỗi kết nối: ' + (ex && ex.message || ex); }
  _knf.busy = false; _knFormRender(true);
}

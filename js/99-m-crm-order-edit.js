// ═══════════════════════════════════════════════════════════════════════════════════════════════════════
//  SỬA ĐƠN CRM — giao diện (bước 3/3, Duyên chốt 1/12). Nằm trong menu 🧾 Đơn CRM → bấm mở 1 đơn → khối "✏️ Sửa đơn & lịch sử sửa".
//  Backend: GAS crmOrderEdit / crmOrderEditRespond / crmOrderEditDecide / crmOrderEdits (gas/35_CrmOrder.gs, test tools/test-crm-order-edit.js).
//  • Trưởng team / trưởng phòng / admin (cờ canEdit do SERVER trả) thấy nút "✏️ Sửa đơn": thêm/bớt sản phẩm, thêm/bớt sale, ship, giảm giá, CK, ghi chú.
//  • Người liên quan nhận thông báo 🔔 (kind crmorder_edit…) → bấm mở đúng đơn → "👍 Đồng ý" / "🚫 Không đồng ý" (bắt buộc ghi lý do).
//  • Có người không đồng ý → cấp CAO HƠN (cờ canDecide do server trả) bấm "✅ Giữ thay đổi" / "↩️ Hoàn lại" (hoàn lại bắt buộc ghi lý do).
//  Module bọc _croDetailHtml của js/99-d-crm-orders.js (nạp SAU file đó); gỡ = xoá dòng <script> trong index.html + file này.
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════
var _croEd = { edits: {}, form: null, msg: {}, busy: false, resp: null };
function _croEdState(id){ return _croEd.edits[id] || (_croEd.edits[id] = { loading: false, data: null, err: '', tried: false }); }
function _croEdRefresh(){ if (typeof _croRenderList === 'function') _croRenderList(); }
function _croEdPost(body){
  if (typeof gsUrl === 'undefined' || !gsUrl) return Promise.reject(new Error('Chưa cấu hình địa chỉ GAS.'));
  return fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify(Object.assign({ token: _croTok() }, body)) }).then(function(r){ return r.json(); });
}
async function _croEdLoad(id){
  var s = _croEdState(id); if (s.loading) return; s.loading = true; s.err = ''; s.tried = true; _croEdRefresh();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('Chưa cấu hình địa chỉ GAS.');
    var r = await fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=crmOrderEdits&orderId=' + encodeURIComponent(id) + '&token=' + encodeURIComponent(_croTok()), { redirect: 'follow' }), d = await r.json();
    if (d && d.ok) s.data = d; else s.err = (d && d.error) || 'GAS chưa có crmOrderEdits — cần deploy lại GAS.';
  } catch(e){ s.err = 'Không tải được lịch sử sửa: ' + (e && e.message || e); }
  s.loading = false; _croEdRefresh();
}
// Cập nhật đơn trong danh sách bằng đơn server trả về (giữ items cũ nếu server không gửi).
function _croEdMergeOrder(o){
  if (!o || !_cro.data) return; var l = _cro.data.orders || [];
  for (var k = 0; k < l.length; k++) if (l[k].orderId === o.orderId){ var keep = l[k]; l[k] = Object.assign({}, keep, o, { items: (o.items && o.items.length) ? o.items : keep.items }); break; }
}
function _croEdMsg(id, t){ _croEd.msg[id] = t; }
// ── Form sửa đơn ──
function _croEdOpen(id){
  var o = ((_cro.data && _cro.data.orders) || []).filter(function(x){ return x.orderId === id; })[0]; if (!o) return;
  _croEd.form = { id: id, items: (o.items || []).map(function(it){ return { code: it.code || '', name: it.name || '', qty: it.qty, price: it.price, discType: it.discType, discValue: it.discValue, taxPct: it.taxPct, note: it.note }; }),
    saleName: o.saleName || '', careName: o.careName || '', marketer: o.marketer || '', shipFee: Number(o.shipFee) || 0, surcharge: Number(o.surcharge) || 0, discValue: Number(o.orderDiscount) || 0, paid: Number(o.paid) || 0, note: o.note || '', reason: '' };
  _croEdMsg(id, ''); _croEdRefresh();
}
function _croEdCancel(){ _croEd.form = null; _croEdRefresh(); }
// Số nhập vào: nhận "50000", "50.000" (nghìn kiểu Việt, như server _crmNumStrict_); ký tự lạ → bỏ.
function _croEdNum(v){ var t = String(v == null ? '' : v).trim(); if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); return Math.max(0, Math.round(Number(t.replace(/[^\d.]/g, '')) || 0)); }
function _croEdSet(k, v){ if (_croEd.form) _croEd.form[k] = v; }
function _croEdSetNum(k, v){ if (_croEd.form) _croEd.form[k] = _croEdNum(v); }
function _croEdItem(i, k, v){ var it = _croEd.form && _croEd.form.items[i]; if (!it) return; it[k] = (k === 'qty' || k === 'price') ? _croEdNum(v) : v; }
function _croEdAddItem(){ if (_croEd.form){ _croEd.form.items.push({ code: '', name: '', qty: 1, price: 0 }); _croEdRefresh(); } }
function _croEdDelItem(i){ if (_croEd.form){ _croEd.form.items.splice(i, 1); _croEdRefresh(); } }
async function _croEdSubmit(){
  var f = _croEd.form; if (!f || _croEd.busy) return; var id = f.id;
  if (!f.items.length){ _croEdMsg(id, '⚠ Đơn phải còn ít nhất 1 sản phẩm.'); return _croEdRefresh(); }
  var bad = f.items.filter(function(it){ return !String(it.name || it.code).trim() || !(Number(it.qty) >= 1); });
  if (bad.length){ _croEdMsg(id, '⚠ Mỗi sản phẩm cần có tên/mã và số lượng từ 1 trở lên.'); return _croEdRefresh(); }
  _croEd.busy = true; _croEdMsg(id, ''); _croEdRefresh();
  try {
    var d = await _croEdPost({ action: 'crmOrderEdit', orderId: id, note: String(f.reason || '').trim(), order: { items: f.items, saleName: f.saleName, careName: f.careName, marketer: f.marketer, shipFee: f.shipFee, surcharge: f.surcharge, discType: 'amt', discValue: f.discValue, paid: f.paid, note: f.note } });
    if (d && d.ok){
      _croEdMergeOrder(d.order);
      if (d.unchanged) _croEdMsg(id, 'Không có thay đổi nào để lưu.');
      else { _croEd.form = null; _croEdMsg(id, '✓ Đã sửa đơn' + (d.notified ? ' và báo ' + d.notified + ' người liên quan.' : '.') + (d.stock && d.stock.status === 'held' ? ' ⚠ Kho: có dòng chưa trừ được (xem mục Kho).' : '')); if (d.stock) _cro.stock[id] = d.stock; _croEdState(id).tried = false; _croEdLoad(id); }
    } else _croEdMsg(id, '❌ ' + ((d && d.error) || 'Không sửa được đơn (GAS chưa deploy crmOrderEdit?).'));
  } catch(e){ _croEdMsg(id, '❌ Lỗi kết nối: ' + (e && e.message || e)); }
  _croEd.busy = false; _croEdRefresh();
}
// ── Phản hồi / quyết ──
function _croEdAsk(eid, kind, oid){ if (_croEd.busy) return; _croEd.resp = { eid: eid, kind: kind, oid: oid }; _croEdMsg(oid, ''); _croEdRefresh(); var i = document.getElementById('croed-reason'); if (i && i.focus) i.focus(); }
function _croEdAskCancel(){ _croEd.resp = null; _croEdRefresh(); }
async function _croEdAct(eid, oid, action, decision, note){
  if (_croEd.busy) return; _croEd.busy = true; _croEdMsg(oid, ''); _croEdRefresh();
  try {
    var d = await _croEdPost({ action: action, editId: eid, decision: decision, note: note || '' });
    if (d && d.ok){
      if (d.order) _croEdMergeOrder(d.order); if (d.stock) _cro.stock[oid] = d.stock;
      _croEd.resp = null; _croEdMsg(oid, d.unchanged ? 'Ý kiến của bạn không đổi.' : decision === 'agree' ? '✓ Đã ghi nhận bạn đồng ý.' : decision === 'disagree' ? '✓ Đã ghi nhận bạn KHÔNG đồng ý — đã báo cấp trên quyết.' : decision === 'keep' ? '✓ Đã giữ thay đổi — đã báo mọi người.' : '✓ Đã hoàn lại đơn về trước lần sửa — đã báo mọi người.');
      _croEdState(oid).tried = false; _croEdLoad(oid);
    } else _croEdMsg(oid, '❌ ' + ((d && d.error) || 'Không thực hiện được.'));
  } catch(e){ _croEdMsg(oid, '❌ Lỗi kết nối: ' + (e && e.message || e)); }
  _croEd.busy = false; _croEdRefresh();
}
function _croEdSubmitReason(){
  var p = _croEd.resp; if (!p) return; var i = document.getElementById('croed-reason'), note = String(i && i.value || '').trim();
  if (!note){ _croEdMsg(p.oid, '⚠ Phải ghi lý do.'); return _croEdRefresh(); }
  if (p.kind === 'disagree') _croEdAct(p.eid, p.oid, 'crmOrderEditRespond', 'disagree', note); else _croEdAct(p.eid, p.oid, 'crmOrderEditDecide', 'revert', note);
}
// ── Hiển thị ──
function _croEdPill(st){
  var m = { applied: ['Đã áp dụng', 'var(--muted)'], disputed: ['⚠ Có người không đồng ý — chờ cấp trên quyết', '#b9770e'], upheld: ['✅ Cấp trên giữ thay đổi', '#1e8449'], reverted: ['↩️ Đã hoàn lại', '#c0392b'] }[st] || [st, 'var(--muted)'];
  return '<span style="font-size:11px;font-weight:600;color:' + m[1] + '">' + _croEsc(m[0]) + '</span>';
}
function _croEdResponses(e){
  return (e.responses || []).map(function(r){ return '<div style="font-size:12px;margin-top:2px">' + (r.decision === 'agree' ? '👍 ' + _croEsc(r.name || r.user) + ' đồng ý' : '🚫 ' + _croEsc(r.name || r.user) + ' không đồng ý: ' + _croEsc(r.note)) + '</div>'; }).join('');
}
function _croEdCard(e, oid){
  var p = _croEd.resp && _croEd.resp.eid === e.editId ? _croEd.resp : null, b = [];
  var btn = function(label, js, cls){ return '<button class="btn sm ' + (cls || '') + '" data-e="' + _croEsc(e.editId) + '" data-o="' + _croEsc(oid) + '" onclick="' + js + '">' + label + '</button>'; };
  if (e.canRespond && !p){
    var mine = e.myResponse ? e.myResponse.decision : '';
    b.push(btn('👍 Đồng ý' + (mine === 'agree' ? ' ✓' : ''), "_croEdAct(this.dataset.e,this.dataset.o,'crmOrderEditRespond','agree','')"));
    b.push(btn('🚫 Không đồng ý' + (mine === 'disagree' ? ' ✓' : ''), "_croEdAsk(this.dataset.e,'disagree',this.dataset.o)"));
  }
  if (e.canDecide && !p){ b.push(btn('✅ Giữ thay đổi', "_croEdAct(this.dataset.e,this.dataset.o,'crmOrderEditDecide','keep','')")); b.push(btn('↩️ Hoàn lại', "_croEdAsk(this.dataset.e,'revert',this.dataset.o)")); }
  var ask = p ? '<div style="margin-top:6px"><div style="font-size:12px;margin-bottom:3px">' + (p.kind === 'disagree' ? 'Lý do KHÔNG đồng ý (bắt buộc):' : 'Lý do HOÀN LẠI thay đổi (bắt buộc):') + '</div><input id="croed-reason" type="text" maxlength="300" style="width:100%;padding:6px;border:1px solid var(--border);border-radius:6px;background:transparent;color:inherit;box-sizing:border-box" onkeydown="if(event.key===\'Enter\')_croEdSubmitReason()">' +
    '<div style="margin-top:4px;display:flex;gap:6px"><button class="btn sm" onclick="_croEdSubmitReason()">Gửi</button><button class="btn sm" onclick="_croEdAskCancel()">Bỏ</button></div></div>' : '';
  var need = (e.canRespond && !e.myResponse && (e.status === 'applied' || e.status === 'disputed')) || e.canDecide;
  return '<div style="border:1px solid ' + (need ? '#b9770e' : 'var(--border)') + ';border-radius:8px;padding:8px 10px;margin-top:6px">' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b style="font-size:12px">' + _croEsc(e.byName || e.byUser) + '</b><span style="font-size:11px;color:var(--muted)">' + _croEsc(_croDmyHm(e.createdAt)) + '</span>' + _croEdPill(e.status) + '</div>' +
    '<div style="font-size:12px;margin-top:3px">' + _croEsc(e.summary) + '</div>' + (e.note ? '<div style="font-size:12px;margin-top:2px;color:var(--muted)">Lý do sửa: ' + _croEsc(e.note) + '</div>' : '') +
    (Number(e.earnBefore) !== Number(e.earnAfter) ? '<div style="font-size:11px;color:var(--muted);margin-top:2px">Điểm tích của đơn: ' + e.earnBefore + ' → ' + e.earnAfter + '</div>' : '') +
    _croEdResponses(e) + (e.status === 'upheld' || e.status === 'reverted' ? '<div style="font-size:12px;margin-top:2px">⚖️ ' + _croEsc(e.decidedBy) + ' quyết' + (e.decideNote ? ': ' + _croEsc(e.decideNote) : '') + '</div>' : '') +
    (b.length ? '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">' + b.join('') + '</div>' : '') + ask + '</div>';
}
function _croEdFormHtml(o){
  var f = _croEd.form, E = _croEsc, inp = 'padding:5px;border:1px solid var(--border);border-radius:6px;background:transparent;color:inherit;box-sizing:border-box;';
  var rows = f.items.map(function(it, i){
    return '<div style="display:flex;gap:6px;margin-top:4px;align-items:center"><input type="text" value="' + E(it.name || it.code) + '" placeholder="Tên / mã sản phẩm" oninput="_croEdItem(' + i + ',\'name\',this.value)" style="flex:1;min-width:0;' + inp + '">' +
      '<input type="number" min="1" value="' + E(it.qty) + '" title="Số lượng" oninput="_croEdItem(' + i + ',\'qty\',this.value)" style="width:60px;' + inp + '">' +
      '<input type="number" min="0" value="' + E(it.price) + '" title="Đơn giá" oninput="_croEdItem(' + i + ',\'price\',this.value)" style="width:110px;' + inp + '">' +
      '<button class="btn sm" title="Bỏ sản phẩm này" onclick="_croEdDelItem(' + i + ')">✕</button></div>';
  }).join('');
  var fld = function(label, k, num, ph){ return '<label style="font-size:12px;display:block;margin-top:6px">' + label + '<input type="' + (num ? 'number' : 'text') + '"' + (num ? ' min="0"' : '') + ' value="' + E(f[k]) + '"' + (ph ? ' placeholder="' + E(ph) + '"' : '') + ' oninput="' + (num ? '_croEdSetNum' : '_croEdSet') + '(\'' + k + '\',this.value)" style="width:100%;margin-top:2px;' + inp + '"></label>'; };
  return '<div style="border:1px solid var(--border);border-radius:8px;padding:10px;margin-top:8px"><b style="font-size:13px">✏️ Sửa đơn ' + E(o.orderId) + '</b>' +
    '<div style="font-size:12px;margin-top:6px"><b>Sản phẩm</b> <span style="color:var(--muted)">(tên/mã · số lượng · đơn giá)</span></div>' + rows + '<div style="margin-top:6px"><button class="btn sm" onclick="_croEdAddItem()">➕ Thêm sản phẩm</button></div>' +
    fld('Sale (thêm/bớt sale: các tên cách nhau dấu phẩy)', 'saleName', false, 'vd: Hoa, Lan') + fld('NV chăm sóc', 'careName', false) + fld('Marketer', 'marketer', false) +
    '<div style="display:flex;gap:8px;flex-wrap:wrap"><div style="flex:1;min-width:120px">' + fld('Phí ship (đ)', 'shipFee', true) + '</div><div style="flex:1;min-width:120px">' + fld('Phụ thu (đ)', 'surcharge', true) + '</div><div style="flex:1;min-width:120px">' + fld('Giảm giá đơn (đ)', 'discValue', true) + '</div><div style="flex:1;min-width:120px">' + fld('Đã chuyển khoản (đ)', 'paid', true) + '</div></div>' +
    fld('Ghi chú đơn', 'note', false) + fld('Lý do sửa (người liên quan sẽ thấy)', 'reason', false, 'vd: khách thêm 1 sản phẩm, Lan hỗ trợ') +
    '<div style="margin-top:8px;font-size:11px;color:var(--muted)">Sửa xong sẽ được áp dụng NGAY và báo cho mọi người liên quan; ai không đồng ý có thể phản đối để cấp trên quyết. Không đổi được SĐT khách.</div>' +
    '<div style="margin-top:8px;display:flex;gap:6px"><button class="btn" ' + (_croEd.busy ? 'disabled' : '') + ' onclick="_croEdSubmit()">' + (_croEd.busy ? 'Đang lưu…' : '💾 Lưu thay đổi') + '</button><button class="btn" onclick="_croEdCancel()">Bỏ</button></div></div>';
}
function _croEdSection(o){
  var id = o.orderId, s = _croEdState(id), E = _croEsc, msg = _croEd.msg[id] || '', d = s.data;
  if (!s.tried && !s.loading) setTimeout(function(){ _croEdLoad(id); }, 0);
  var edits = (d && d.edits) || [], need = edits.some(function(e){ return e.canDecide || (e.canRespond && !e.myResponse && e.status !== 'upheld' && e.status !== 'reverted'); });
  var h = '<div style="margin-top:10px;border-top:1px dashed var(--border);padding-top:8px"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b style="font-size:13px">✏️ Sửa đơn &amp; lịch sử sửa</b>' +
    (d && d.canEdit && !(_croEd.form && _croEd.form.id === id) ? '<button class="btn sm" onclick="_croEdOpen(\'' + E(id).replace(/'/g, '') + '\')">✏️ Sửa đơn</button>' : '') + (s.loading ? '<span style="font-size:11px;color:var(--muted)">đang tải…</span>' : '') + '</div>';
  if (need) h += '<div style="margin-top:6px;padding:6px 8px;border-radius:6px;border:1px solid #b9770e;font-size:12px">👉 Có thay đổi đang chờ <b>bạn</b> phản hồi / quyết — xem bên dưới.</div>';
  if (msg) h += '<div style="margin-top:6px;font-size:12px;' + (/^❌|^⚠/.test(msg) ? 'color:#c0392b' : 'color:#1e8449') + '">' + E(msg) + '</div>';
  if (s.err) h += '<div style="margin-top:6px;font-size:12px;color:#c0392b">' + E(s.err) + ' <button class="btn sm" onclick="_croEdState(\'' + E(id).replace(/'/g, '') + '\').tried=false;_croEdRefresh()">Thử lại</button></div>';
  if (_croEd.form && _croEd.form.id === id) h += _croEdFormHtml(o);
  if (d && !edits.length) h += '<div style="margin-top:6px;font-size:12px;color:var(--muted)">Đơn này chưa có lần sửa nào.</div>';
  edits.forEach(function(e){ h += _croEdCard(e, id); });
  return h + '</div>';
}
(function(){
  var base = (typeof _croDetailHtml === 'function') ? _croDetailHtml : null; if (!base) return;
  _croDetailHtml = function(o){ var h = base(o); return h.replace(/<\/div>$/, _croEdSection(o) + '</div>'); };
})();

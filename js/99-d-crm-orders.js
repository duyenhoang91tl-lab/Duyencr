// ════════════════════════════════════════════════════════════════════
//  ĐƠN CRM — bước 3/4: tab "🧾 Đơn CRM" liệt kê + xem chi tiết các đơn CRM tự lên (sheet riêng "Đơn CRM").
//  Backend: GAS crmOrders (gas/35_CrmOrder.gs). Phạm vi xem do SERVER quyết theo cấp bậc (trả `scope`): all (admin/CEO) | dept (trưởng phòng) | team (trưởng team) | own (còn lại).
//  Xem + ĐỔI TRẠNG THÁI/HUỶ (GAS crmOrderStatus, 4a). Tạo đơn = js/99-d-crm-order.js (bước 2/4). Kho (4c-2): hiện `stock` server trả sau khi đổi trạng thái;
//  admin bấm "Chạy lại trừ kho" (GAS crmOrderStockRetry) cho đơn bị giữ / lúc đó kho tắt — server tự chống trừ 2 lần. In đơn (4d): nút "🖨 In đơn" mở cửa sổ phiếu đơn (_croPrintHtml) rồi gọi in.
//  Đường đi trạng thái ở client CHỈ để hiện nút đúng; server (CRM_ORDER_FLOW_) mới là chỗ quyết định + kiểm quyền (admin hoặc người tạo).
//  DUYỆT ĐƠN (1/12): đơn 'Mới' = chờ người duyệt (server trả `approvers`/`approver`); người duyệt bấm ✅ Duyệt (chọn bộ phận + ghi chú) và 📨 Chuyển bộ phận; admin chọn người duyệt.
//  Server cũ chưa trả `approvers` → hiện như trước.
//  Mọi số tiền lấy từ server (đã tự tính lại), client KHÔNG tính lại tiền.
//  Nạp SAU js/40 (registerExtraTab). Gỡ = xoá dòng <script> trong index.html + id 'crmorders' trong js/29.
// ════════════════════════════════════════════════════════════════════
// Luồng trạng thái mặc định (dự phòng khi máy chủ chưa trả `flow`). Luồng THẬT do admin vẽ ở Settings → 🔁 Luồng trạng thái đơn, máy chủ trả kèm trong crmOrders (`_cro.data.flow`).
var _CRO_FLOW = { 'Mới':['Đã xác nhận','Hủy'], 'Đã xác nhận':['Đang giao','Hủy'], 'Đang giao':['Đã giao','Hoàn','Hủy'], 'Đã giao':['Hoàn'], 'Hủy':[], 'Hoàn':[] };
var _CRO_SCOPE = { all:'tất cả đơn', dept:'đơn của phòng bạn quản lý', team:'đơn của team bạn làm trưởng', own:'đơn của chính bạn' };
var _cro = { from:'', to:'', q:'', data:null, loading:false, err:'', sel:'', seq:0, pend:null, busy:false, msg:'', stock:{}, phone:'', init:false, mode:'crm', page:1, pageSize:20, focusSel:false, panel:null, onlyNew:false, khoWait:false, want:'', cfg:null };
function _croTok(){ try { return localStorage.getItem('ome_sess_token') || ''; } catch(e){ return ''; } }
function _croPad(n){ return (n < 10 ? '0' : '') + n; }
function _croYmd(d){ return d.getFullYear() + '-' + _croPad(d.getMonth() + 1) + '-' + _croPad(d.getDate()); }
function _croToday(){ return _croYmd(new Date()); }
function _croAddDays(ymd, n){ var m = String(ymd).match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return ymd; return _croYmd(new Date(+m[1], +m[2] - 1, +m[3] + n)); }
function _croEsc(s){ return (typeof esc === 'function') ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
function _croVnd(n){ n = Math.round(Number(n) || 0); return (n < 0 ? '-' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; }
function _croFold(s){ return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim(); }
// createdAt = mili-giây (server) → "dd/mm/yyyy hh:mm" giờ máy người xem.
function _croDmyHm(ts){ var n = Number(ts); if (!n) return ''; var d = new Date(n); if (isNaN(d.getTime())) return ''; return _croPad(d.getDate()) + '/' + _croPad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + _croPad(d.getHours()) + ':' + _croPad(d.getMinutes()); }
// Lọc phía client theo ô tìm: mã đơn (kể cả MÃ ĐƠN POS dạng M49578 và MÃ BỘ ĐẾM), tên/SĐT khách, người nhận, sale, thẻ, người tạo, tên sản phẩm/mã SP.
function _croFiltered(orders, q){
  var f = _croFold(q); if (!f) return (orders || []).slice();
  return (orders || []).filter(function(o){
    var hay = [o.orderId, o.custName, o.phone, o.recvName, o.recvPhone, o.saleName, o.tags, o.createdBy, o.status, o.nguon, o.marketer, o.orderCode, o.posId, o.maBoDem, o.tracking, o.carrier].concat((o.items || []).map(function(i){ return (i.name || '') + ' ' + (i.code || ''); })).join(' ');
    return _croFold(hay).indexOf(f) > -1;
  });
}
function _croTotals(orders){
  var t = { n: 0, total: 0, paid: 0, due: 0 };
  (orders || []).forEach(function(o){ t.n++; t.total += Number(o.total) || 0; t.paid += Number(o.paid) || 0; t.due += Number(o.due) || 0; });
  return t;
}
function _croKv(label, val){ if (val == null || String(val).trim() === '') return ''; return '<div style="display:flex;gap:6px;font-size:12px;padding:1px 0"><span style="color:var(--muted);min-width:92px">' + _croEsc(label) + '</span><span style="flex:1;word-break:break-word">' + _croEsc(val) + '</span></div>'; }
function _croBlock(title, inner){ if (!inner) return ''; return '<div style="flex:1 1 240px;min-width:220px"><div style="font-size:12px;font-weight:700;margin-bottom:3px">' + _croEsc(title) + '</div>' + inner + '</div>'; }
function _croItemsHtml(items){
  if (!items || !items.length) return '<div style="font-size:12px;color:var(--muted)">Đơn không có dòng sản phẩm.</div>';
  var th = 'padding:4px 6px;text-align:right;font-size:11px;color:var(--muted);font-weight:600', td = 'padding:4px 6px;text-align:right;font-size:12px;border-top:1px solid var(--border)';
  var h = '<div style="overflow:auto"><table style="width:100%;border-collapse:collapse"><thead><tr><th style="' + th + ';text-align:left">Sản phẩm</th><th style="' + th + '">SL</th><th style="' + th + '">Đơn giá</th><th style="' + th + '">Giảm</th><th style="' + th + '">Thành tiền</th></tr></thead><tbody>';
  items.forEach(function(i){
    var dis = Number(i.discount) || 0, dTxt = dis ? '-' + _croVnd(dis).replace('-', '') + (i.discType === 'pct' && Number(i.discValue) ? ' (' + Number(i.discValue) + '%)' : '') : '';
    h += '<tr><td style="' + td + ';text-align:left">' + (i.code ? '<b>' + _croEsc(i.code) + '</b> · ' : '') + _croEsc(i.name || '') + (i.note ? '<div style="font-size:11px;color:var(--muted)">' + _croEsc(i.note) + '</div>' : '') + (Number(i.tax) ? '<div style="font-size:11px;color:var(--muted)">Thuế ' + (Number(i.taxPct) || 0) + '%: +' + _croVnd(i.tax).replace('-', '') + '</div>' : '') + '</td>' +
      '<td style="' + td + '">' + (Number(i.qty) || 0) + '</td><td style="' + td + '">' + _croVnd(i.price) + '</td><td style="' + td + '">' + _croEsc(dTxt) + '</td><td style="' + td + ';font-weight:600">' + _croVnd(i.amount) + '</td></tr>';
  });
  return h + '</tbody></table></div>';
}
function _croMoneyHtml(o){
  var row = function(l, v, strong, color){ return '<div style="display:flex;justify-content:space-between;gap:10px;font-size:' + (strong ? 13 : 12) + 'px;' + (strong ? 'font-weight:700;border-top:1px solid var(--border);margin-top:3px;padding-top:3px;' : '') + (color ? 'color:' + color + ';' : '') + '"><span>' + _croEsc(l) + '</span><span>' + v + '</span></div>'; };
  var h = row('Tạm tính (' + (Number(o.qty) || 0) + ' sản phẩm)', _croVnd(o.gross));
  if (Number(o.itemDiscount)) h += row('Giảm giá dòng', '-' + _croVnd(o.itemDiscount));
  if (Number(o.orderDiscount)) h += row('Giảm giá đơn', '-' + _croVnd(o.orderDiscount));
  if (Number(o.tax)) h += row('Thuế', _croVnd(o.tax));
  if (Number(o.pointsUsed)) h += row('Dùng ' + Number(o.pointsUsed) + ' điểm' + (String(o.status) === 'Hủy' || String(o.status) === 'Hoàn' ? ' (đã hoàn lại cho khách)' : ''), '-' + _croVnd(o.pointsDiscount));
  // Đơn Hủy/Hoàn: điểm ĐÃ TÍCH của đơn không trừ ngay mà trừ lúc chốt tháng (Duyên chốt 28/11) → nói rõ để nhân viên không tưởng điểm bị sai
  if (Number(o.pointsRevokePending) > 0) h += row('Điểm đã tích ' + Number(o.pointsRevokePending) + ' ⏳ sẽ trừ khi chốt tháng', '');
  else if (Number(o.pointsRevoked) > 0) h += row('Điểm đã tích ' + Number(o.pointsEarned || o.pointsRevoked) + ' ✓ đã trừ khi chốt tháng', '-' + Number(o.pointsRevoked) + ' điểm');
  h += row('Phí vận chuyển', _croVnd(o.shipFee));
  if (Number(o.surcharge)) h += row('Phụ thu', _croVnd(o.surcharge));
  h += row('Tiền cần thu', _croVnd(o.total), true);
  h += row('Đã chuyển khoản', _croVnd(o.paid));
  h += row('Còn thiếu', _croVnd(o.due), true, Number(o.due) > 0 ? '#c0392b' : '');
  return '<div style="max-width:340px;margin-left:auto">' + h + '</div>';
}
// Kết quả kho server trả (`stock`) → câu tiếng Việt. Trả { text, warn } hoặc null.
var _CRO_STOCK_OK = ['Đã xác nhận', 'Đang giao', 'Đã giao'];
function _croStockInfo(st){
  if (!st || !st.status) return null;
  var n = Number(st.lines) || 0, unk = (st.unknown && st.unknown.length) ? ' Mã không thuộc kho nào (bỏ qua): ' + st.unknown.join(', ') + '.' : '';
  if (st.status === 'off') return { text: 'Kho: đang TẮT trừ kho — tồn kho không đổi.', warn: false };
  if (st.status === 'already') return { text: 'Kho: đơn đã trừ trước đó (' + n + ' dòng) — không trừ lần 2.', warn: false };
  if (st.status === 'held') return { text: '⚠ Kho GIỮ đơn, CHƯA trừ: ' + ((st.reasons || []).join('; ') || 'không rõ lý do') + '.', warn: true };
  if (st.status === 'no_stock') return { text: 'Kho: không có dòng nào thuộc kho đang theo dõi — không trừ.' + unk, warn: !!unk };
  if (st.status === 'deducted'){
    var sh = (st.shortage && st.shortage.length) ? ' ⚠ Thiếu tồn: ' + [].concat(st.shortage).join('; ') + '.' : '';
    return { text: '✓ Kho: đã trừ ' + n + ' dòng.' + sh + unk, warn: !!(sh || unk) };
  }
  if (st.status === 'returned') return { text: '✓ Kho: đã cộng trả ' + n + ' dòng.', warn: false };
  if (st.status === 'none') return { text: 'Kho: đơn chưa trừ nên không phải cộng trả.', warn: false };
  return { text: 'Kho: ' + st.status, warn: true };
}
function _croIsAdmin(){ try { return !!(typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'admin'); } catch(e){ return false; } }
function _croStockHtml(o){
  var info = _croStockInfo(_cro.stock[o.orderId]), canRetry = _croIsAdmin() && _CRO_STOCK_OK.indexOf(String(o.status)) > -1;
  var h = info ? '<div style="font-size:12px;margin-top:6px;word-break:break-word;' + (info.warn ? 'color:#b45309;font-weight:600' : '') + '">' + _croEsc(info.text) + '</div>' : '';
  if (canRetry) h += '<div style="margin-top:6px"><button class="btn sm" data-id="' + _croEsc(o.orderId) + '" onclick="_croStockRetry(this.dataset.id)" title="Dùng khi đơn bị giữ (thiếu mã, combo chưa khai báo…) hoặc lúc xác nhận kho đang tắt. Đơn đã trừ sẽ không bị trừ lần 2."' + (_cro.busy ? ' disabled' : '') + '>🔁 Chạy lại trừ kho</button></div>';
  return h;
}
async function _croStockRetry(id){
  if (_cro.busy || !_croIsAdmin()) return;
  var q = 'Chạy lại trừ kho cho đơn ' + id + '?';
  var okc = (typeof uiConfirm === 'function') ? await uiConfirm(q) : (typeof confirm === 'function' ? confirm(q) : true);
  if (!okc || _cro.busy) return;
  _cro.busy = true; _cro.msg = ''; _croRenderList();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('Chưa cấu hình địa chỉ GAS.');
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'crmOrderStockRetry', token:_croTok(), orderId:id }) }), d = await r.json();
    if (d && d.ok && d.stock) _cro.stock[id] = d.stock;
    else _cro.msg = '❌ ' + ((d && (d.error || d.message)) || 'Không chạy được trừ kho (GAS chưa deploy crmOrderStockRetry?).');
  } catch(e){ _cro.msg = '❌ Lỗi kết nối: ' + (e && e.message || e); }
  _cro.busy = false; _croRenderList();
}
// ── IN ĐƠN (4d): phiếu gửi theo đơn — chỉ thông tin khách cần (KHÔNG in ghi chú nội bộ, sale, nguồn, thẻ). Khổ giấy chọn ở hộp thoại in.
function _croPrintHtml(o){
  var E = _croEsc, money = function(v){ return _croVnd(v); }, st = String(o.status || 'Mới');
  var addr = [o.address, o.ward, o.district, o.province].filter(function(x){ return x && String(x).trim(); }).join(', ');
  var rows = (o.items || []).map(function(i, k){
    return '<tr><td class="c">' + (k + 1) + '</td><td>' + E(i.name || '') + (i.code ? ' <small>[' + E(i.code) + ']</small>' : '') + (i.note ? '<br><small>' + E(i.note) + '</small>' : '') + '</td><td class="c">' + (Number(i.qty) || 0) + '</td><td class="r">' + money(i.price) + '</td><td class="r">' + money(i.amount) + '</td></tr>';
  }).join('');
  var line = function(l, v, b){ return '<tr' + (b ? ' class="b"' : '') + '><td>' + l + '</td><td class="r">' + v + '</td></tr>'; };
  var sum = line('Tạm tính', money(o.gross));
  var disc = (Number(o.itemDiscount) || 0) + (Number(o.orderDiscount) || 0); if (disc) sum += line('Giảm giá', '-' + money(disc));
  if (Number(o.tax)) sum += line('Thuế', money(o.tax));
  if (Number(o.pointsUsed)) sum += line('Dùng ' + Number(o.pointsUsed) + ' điểm', '-' + money(o.pointsDiscount));
  if (Number(o.shipFee)) sum += line('Phí vận chuyển', money(o.shipFee));
  if (Number(o.surcharge)) sum += line('Phụ thu', money(o.surcharge));
  sum += line('Tổng cộng', money(o.total), true);
  if (Number(o.paid)) sum += line('Đã chuyển khoản', money(o.paid));
  sum += line('CÒN PHẢI THU', money(o.due), true);
  var kv = function(l, v){ return v && String(v).trim() ? '<div><b>' + l + ':</b> ' + E(v) + '</div>' : ''; };
  return '<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + E(o.orderId) + '</title><style>' +
    '@page{margin:8mm}body{font:13px/1.45 Arial,Helvetica,sans-serif;color:#000;background:#fff;margin:0;padding:12px}h1{font-size:18px;margin:0}table{width:100%;border-collapse:collapse;margin-top:8px}' +
    '.it th,.it td{border:1px solid #000;padding:4px 6px;text-align:left;vertical-align:top}.c{text-align:center!important}.r{text-align:right!important;white-space:nowrap}.sum{max-width:320px;margin-left:auto}.sum td{padding:2px 6px}.sum tr.b td{font-weight:bold;border-top:1px solid #000;font-size:14px}' +
    '.void{border:3px solid #000;text-align:center;font-size:20px;font-weight:bold;padding:4px;margin:8px 0}.note{margin-top:10px;white-space:pre-wrap;border:1px dashed #000;padding:6px}.bar{margin-bottom:10px}@media print{.bar{display:none}body{padding:0}}</style></head><body>' +
    '<div class="bar"><button onclick="window.print()">🖨 In</button> <button onclick="window.close()">Đóng</button></div>' +
    '<h1>ĐƠN HÀNG ' + E(o.orderId) + '</h1><div>' + E(_croDmyHm(o.createdAt)) + '</div>' +
    (st === 'Hủy' || st === 'Hoàn' ? '<div class="void">ĐƠN ĐÃ ' + (st === 'Hủy' ? 'HUỶ' : 'HOÀN') + ' — KHÔNG GỬI</div>' : '') +
    '<div style="margin-top:8px">' + kv('Người nhận', o.recvName || o.custName) + kv('Điện thoại', o.recvPhone || o.phone) + kv('Địa chỉ', addr) + kv('Đơn vị vận chuyển', o.carrier) + kv('Mã vận đơn', o.shipCode) + kv('Ngày giao dự kiến', o.expectedDate) + '</div>' +
    '<table class="it"><thead><tr><th class="c">#</th><th>Sản phẩm</th><th class="c">SL</th><th class="r">Đơn giá</th><th class="r">Thành tiền</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<table class="sum"><tbody>' + sum + '</tbody></table>' +
    (o.printNote ? '<div class="note"><b>Ghi chú:</b> ' + E(o.printNote) + '</div>' : '') + '</body></html>';
}
// In 1 đơn (object đơn như `crmOrders` trả). `w` = cửa sổ ĐÃ mở sẵn (màn Tạo đơn mở ngay lúc bấm F4 rồi mới lưu, để trình duyệt không chặn popup);
// bỏ trống thì tự mở. Trả true nếu đã gửi lệnh in, false nếu trình duyệt chặn cửa sổ.
function _croPrintOrder(o, w){
  if (!w){ try { w = window.open('', '_blank'); } catch(e){} }
  if (!w) return false;
  w.document.open(); w.document.write(_croPrintHtml(o)); w.document.close();
  setTimeout(function(){ try { w.focus(); w.print(); } catch(e){} }, 300);
  return true;
}
function _croPrint(id){
  var o = ((_cro.data && _cro.data.orders) || []).filter(function(x){ return x.orderId === id; })[0]; if (!o) return;
  if (!_croPrintOrder(o)){ _cro.msg = '❌ Trình duyệt đang chặn cửa sổ in — cho phép mở cửa sổ (popup) cho trang này rồi bấm lại.'; _croRenderList(); }
}
// ── DUYỆT ĐƠN + CHUYỂN BỘ PHẬN (quyền thật do server kiểm; ở đây chỉ hiện đúng nút) ──
function _croGated(){ return !!(_cro.mode === 'crm' && _cro.data && _cro.data.approvers); }
function _croIsApprover(){ return !!(_cro.data && _cro.data.approver); }
function _croApproverNames(){ var a = (_cro.data && _cro.data.approvers) || []; return a.length ? a.join(', ') : 'admin'; }
function _croHandoffText(h){ var who = (h.userNames || []).join(', '), dp = (h.depts || []).join(', '); return dp ? dp + (who ? ' (' + who + ')' : '') : who; }
function _croHandoffHtml(o){
  return (o.handoffs || []).map(function(h){
    return '<div style="font-size:12px;margin-top:4px;word-break:break-word">📨 <b>' + _croEsc(_croHandoffText(h) || 'Ghi chú') + '</b> <span style="color:var(--muted)">· ' + _croEsc(h.byName || h.by) + ' · ' + _croEsc(_croDmyHm(h.at)) + '</span>' + (h.note ? '<div>' + _croEsc(h.note) + '</div>' : '') + '</div>';
  }).join('');
}
// Chip người đã chọn + ô chọn thêm người (dùng chung cho bảng duyệt/chuyển và bảng chọn người duyệt).
function _croPeopleHtml(chosen, addFn, delFn, label){
  var people = (_cro.data && _cro.data.people) || [], dis = _cro.busy ? ' disabled' : '';
  var chips = chosen.map(function(u){ var p = people.filter(function(x){ return x.username === u; })[0];
    return '<button class="btn sm" data-u="' + _croEsc(u) + '" onclick="' + delFn + '(this.dataset.u)" title="Bỏ người này"' + dis + '>' + _croEsc(p ? p.name : u) + ' ✕</button>'; }).join(' ');
  return '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px">' + chips + '<select class="ml-q" aria-label="' + _croEsc(label) + '" style="max-width:240px;flex:none" onchange="' + addFn + '(this.value)"' + dis + '><option value="">＋ ' + _croEsc(label) + '…</option>' +
    people.filter(function(p){ return chosen.indexOf(p.username) < 0; }).map(function(p){ return '<option value="' + _croEsc(p.username) + '">' + _croEsc(p.name) + (p.name !== p.username ? ' (' + _croEsc(p.username) + ')' : '') + '</option>'; }).join('') + '</select></div>';
}
function _croPanelHtml(o){
  var p = _cro.panel, appr = p.mode === 'approve', dis = _cro.busy ? ' disabled' : '', any = p.depts.length || p.users.length;
  var depts = ((_cro.data && _cro.data.depts) || []).map(function(d){ var none = !Number(d.count);
    return '<label style="display:inline-flex;gap:5px;align-items:center;font-size:13px;padding:5px 10px;border:1px solid var(--border);border-radius:8px;' + (none ? 'opacity:.55' : 'cursor:pointer') + '"><input type="checkbox" data-k="' + _croEsc(d.key) + '" onchange="_croPanelDept(this.dataset.k,this.checked)"' + (p.depts.indexOf(d.key) > -1 ? ' checked' : '') + (none || _cro.busy ? ' disabled' : '') + '> ' + _croEsc(d.label) + ' <span style="color:var(--muted);font-size:11px">' + (none ? 'chưa có người' : Number(d.count) + ' người') + '</span></label>';
  }).join('');
  return '<div class="cro-panel" style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border)"><div style="font-size:13px;font-weight:700;margin-bottom:6px">' + (appr ? 'Duyệt đơn — chuyển cho bộ phận nào xử lý tiếp?' : 'Chuyển đơn cho bộ phận nào xử lý tiếp?') + '</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' + depts + '</div>' + _croPeopleHtml(p.users, '_croPanelUser', '_croPanelUserDel', 'thêm người cụ thể') +
    '<input id="cro-hnote" class="ml-q" maxlength="300" placeholder="Ghi chú cho bộ phận (vd: gói quà, giao trong hôm nay)" value="' + _croEsc(p.note) + '" oninput="_croPanelNote(this.value)" style="display:block;width:100%;box-sizing:border-box;margin-top:6px"' + dis + '>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn sm primary" onclick="_croPanelSubmit()"' + dis + '>' + (appr ? (any ? '✅ Duyệt &amp; chuyển' : '✅ Duyệt đơn') : '📨 Chuyển') + '</button><button class="btn sm" onclick="_croPanelClose()"' + dis + '>Bỏ</button></div></div>';
}
function _croOpenPanel(id, mode){ if (_cro.busy) return; _cro.msg = ''; _cro.pend = null; _cro.panel = { id: id, mode: mode === 'forward' ? 'forward' : 'approve', depts: [], users: [], note: '' }; _croRenderList(); }
function _croPanelClose(){ _cro.panel = null; _cro.msg = ''; _croRenderList(); }
function _croPanelDept(k, on){ var p = _cro.panel; if (!p) return; p.depts = p.depts.filter(function(x){ return x !== k; }); if (on) p.depts.push(k); _croRenderList(); }
function _croPanelUser(u){ var p = _cro.panel; if (!p || !u || p.users.indexOf(u) > -1) return; p.users.push(u); _croRenderList(); }
function _croPanelUserDel(u){ var p = _cro.panel; if (!p) return; p.users = p.users.filter(function(x){ return x !== u; }); _croRenderList(); }
function _croPanelNote(v){ if (_cro.panel) _cro.panel.note = String(v || ''); }
async function _croPanelSubmit(){
  var p = _cro.panel; if (!p || _cro.busy) return;
  var any = p.depts.length || p.users.length, note = p.note.trim(), h = { depts: p.depts.slice(), users: p.users.slice(), note: note };
  if (!any && (p.mode === 'forward' || note)){ _cro.msg = '⚠ Chọn bộ phận hoặc người nhận đã.'; _croRenderList(); return; }
  if (p.mode === 'forward') return _croForward(p.id, h);
  if (!any){
    var q = 'Duyệt đơn ' + p.id + ' mà chưa chuyển cho bộ phận nào? (chuyển sau được)';
    var okc = (typeof uiConfirm === 'function') ? await uiConfirm(q) : (typeof confirm === 'function' ? confirm(q) : true);
    if (!okc || _cro.panel !== p || _cro.busy) return;
  }
  return _croSetStatus(p.id, 'Đã xác nhận', '', any ? h : null);
}
function _croHandoffMsg(h){
  if (!h) return '';
  if (h.error) return ' ⚠ Chưa ghi được phần chuyển bộ phận: ' + h.error + ' — bấm 📨 Chuyển bộ phận để làm lại.';
  var t = _croHandoffText(h); return t ? ' Đã chuyển cho ' + t + ' (báo chuông ' + (Number(h.sent) || 0) + ' người).' : '';
}
async function _croForward(id, handoff){
  _cro.busy = true; _cro.msg = ''; _croRenderList();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('Chưa cấu hình địa chỉ GAS.');
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'crmOrderForward', token:_croTok(), orderId:id, handoff:handoff }) }), d = await r.json();
    if (d && d.ok){
      ((_cro.data && _cro.data.orders) || []).forEach(function(o){ if (o.orderId === id) o.handoffs = d.handoffs || o.handoffs; });
      _cro.panel = null; _cro.msg = '✓' + _croHandoffMsg(d.handoff);
    } else _cro.msg = '❌ ' + ((d && (d.error || d.message)) || 'Không chuyển được (GAS chưa deploy crmOrderForward?).');
  } catch(e){ _cro.msg = '❌ Lỗi kết nối: ' + (e && e.message || e); }
  _cro.busy = false; _croRenderList();
}
// Admin chọn người duyệt đơn (để trống = tài khoản tên "Thơm Xuxi").
function _croApproverBarHtml(){
  if (!_croGated()) return '';
  var admin = !!_cro.data.approverUsers, none = !_cro.data.approvers.length, c = _cro.cfg;
  var h = '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:12px;margin-bottom:8px">' + (none ? '<span style="color:#b45309;font-weight:600">⚠ Chưa tìm thấy tài khoản người duyệt đơn — đang chờ admin duyệt.</span>' : '<span>Người duyệt đơn: <b>' + _croEsc(_croApproverNames()) + '</b></span>') +
    (admin && !c ? '<button class="btn sm" onclick="_croCfgOpen()">Đổi người duyệt</button>' : '') + '</div>';
  if (admin && c) h += '<div style="margin-bottom:10px;padding:8px 10px;border:1px solid var(--border);border-radius:8px"><div style="font-size:13px;font-weight:700">Ai được duyệt đơn?</div>' + _croPeopleHtml(c.users, '_croCfgAdd', '_croCfgDel', 'thêm người duyệt') +
    '<div style="font-size:11px;color:var(--muted);margin-top:4px">Không chọn ai = tài khoản tên "Thơm Xuxi". Admin luôn duyệt được.</div>' + (c.msg ? '<div style="font-size:12px;font-weight:600;margin-top:4px">' + _croEsc(c.msg) + '</div>' : '') +
    '<div style="display:flex;gap:6px;margin-top:8px"><button class="btn sm primary" onclick="_croCfgSave()"' + (_cro.busy ? ' disabled' : '') + '>Lưu</button><button class="btn sm" onclick="_croCfgClose()"' + (_cro.busy ? ' disabled' : '') + '>Bỏ</button></div></div>';
  return h;
}
function _croCfgOpen(){ _cro.cfg = { users: ((_cro.data && _cro.data.approverUsers) || []).slice(), msg: '' }; _croRender(); }
function _croCfgClose(){ _cro.cfg = null; _croRender(); }
function _croCfgAdd(u){ if (!_cro.cfg || !u || _cro.cfg.users.indexOf(u) > -1) return; _cro.cfg.users.push(u); _croRender(); }
function _croCfgDel(u){ if (!_cro.cfg) return; _cro.cfg.users = _cro.cfg.users.filter(function(x){ return x !== u; }); _croRender(); }
async function _croCfgSave(){
  var c = _cro.cfg; if (!c || _cro.busy) return; _cro.busy = true; c.msg = ''; _croRender();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('Chưa cấu hình địa chỉ GAS.');
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'crmOrderApprovers', token:_croTok(), users:c.users }) }), d = await r.json();
    if (d && d.ok){ _cro.cfg = null; _cro.busy = false; return _croLoad(); }
    c.msg = '❌ ' + ((d && (d.error || d.message)) || 'Không lưu được.');
  } catch(e){ c.msg = '❌ Lỗi kết nối: ' + (e && e.message || e); }
  _cro.busy = false; _croRender();
}
function _croToggleKhoWait(){   // lọc "Đơn chờ kho xử lý" (nhân sự kho / admin)
  _cro.khoWait = !_cro.khoWait; _cro.onlyNew = false; _cro.page = 1; _cro.sel = ''; _cro.panel = null;
  if (_cro.khoWait){ _cro.from = ''; _cro.to = ''; _cro.phone = ''; } else { _cro.to = _croToday(); _cro.from = _cro.to.slice(0, 8) + '01'; }
  _cro.data = null; _croLoad();
}
async function _croKhoDone(id, khoId){
  if (_cro.busy) return;
  _cro.busy = true; _cro.msg = ''; _croRenderList();
  try {
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'crmOrderKhoDone', token:_croTok(), orderId:id, khoId:khoId }) }), d = await r.json();
    if (d && d.ok){
      ((_cro.data && _cro.data.orders) || []).forEach(function(o){ if (o.orderId === id) (o.khoAssign || []).forEach(function(a){ if (a.khoId === khoId) { a.done = true; a.can = false; } }); });
      if (_cro.khoWait && _cro.data) _cro.data.orders = _cro.data.orders.filter(function(o){ return o.orderId !== id || (o.khoAssign || []).some(function(a){ return !a.done; }); });
      _cro.msg = '✓ Đã đánh dấu kho đã xuất hàng.';
    } else _cro.msg = '❌ ' + ((d && (d.error || d.message)) || 'Không đánh dấu được.');
  } catch(e){ _cro.msg = '❌ Lỗi kết nối: ' + (e && e.message || e); }
  _cro.busy = false; _croRenderList();
}
function _croToggleNew(){
  _cro.onlyNew = !_cro.onlyNew; _cro.khoWait = false; _cro.page = 1; _cro.sel = ''; _cro.panel = null;
  if (_cro.onlyNew){ _cro.from = ''; _cro.to = ''; _cro.phone = ''; } else { _cro.to = _croToday(); _cro.from = _cro.to.slice(0, 8) + '01'; }
  _cro.data = null; _croLoad();
}
function _croStatusHtml(o){
  var cur = String(o.status || 'Mới'), F = (_cro.data && _cro.data.flow && typeof _cro.data.flow === 'object') ? _cro.data.flow : _CRO_FLOW, next = Array.isArray(F[cur]) ? F[cur] : (_CRO_FLOW[cur] || []), pend = _cro.pend && _cro.pend.id === o.orderId ? _cro.pend : null;
  var gated = _croGated(), isAp = gated && _croIsApprover(), waiting = gated && cur === 'Mới', panel = isAp && _cro.panel && _cro.panel.id === o.orderId ? _cro.panel : null;
  if (waiting) next = next.filter(function(to){ return to !== 'Đã xác nhận'; });   // 'Mới' → 'Đã xác nhận' = DUYỆT, đi qua nút riêng
  var h = '<div style="margin-bottom:10px;padding:8px 10px;border:1px solid var(--border);border-radius:8px"><div style="font-size:12px"><b>Trạng thái: ' + _croEsc(waiting ? 'Chờ duyệt' : cur) + '</b>' +
    (o.statusBy ? ' <span style="color:var(--muted)">· ' + _croEsc(o.statusBy) + (_croDmyHm(o.statusAt) ? ' · ' + _croEsc(_croDmyHm(o.statusAt)) : '') + '</span>' : '') + '</div>' +
    (o.statusNote ? '<div style="font-size:12px;margin-top:2px">Lý do: ' + _croEsc(o.statusNote) + '</div>' : '');
  if (waiting && !isAp) h += '<div style="font-size:13px;margin-top:4px">⏳ Chờ <b>' + _croEsc(_croApproverNames()) + '</b> duyệt rồi mới chuyển bộ phận xử lý.</div>';
  h += _croHandoffHtml(o);
  if (panel) h += _croPanelHtml(o);
  else if (!next.length) h += '<div style="font-size:11px;color:var(--muted);margin-top:4px">Trạng thái cuối — không đổi tiếp được (bán tiếp thì lên đơn mới).</div>';
  else if (pend) h += '<div style="margin-top:6px"><div style="font-size:12px;margin-bottom:4px">Lý do ' + (pend.to === 'Hủy' ? 'huỷ' : 'hoàn') + ' đơn (bắt buộc):</div><div style="display:flex;gap:6px;flex-wrap:wrap"><input id="cro-reason" class="ml-q" maxlength="300" placeholder="Nhập lý do…" style="flex:1 1 220px"' + (_cro.busy ? ' disabled' : '') + '>' +
    '<button class="btn sm" style="background:#c0392b;color:#fff;border-color:#c0392b" onclick="_croSubmitReason()"' + (_cro.busy ? ' disabled' : '') + '>Xác nhận ' + _croEsc(pend.to) + '</button><button class="btn sm" onclick="_croCancelPend()"' + (_cro.busy ? ' disabled' : '') + '>Bỏ</button></div></div>';
  else h += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' + (waiting && isAp ? '<button class="btn sm primary" data-id="' + _croEsc(o.orderId) + '" onclick="_croOpenPanel(this.dataset.id,\'approve\')"' + (_cro.busy ? ' disabled' : '') + '>✅ Duyệt đơn</button>' : '') + next.map(function(to){ var bad = to === 'Hủy' || to === 'Hoàn';
    return '<button class="btn sm" data-id="' + _croEsc(o.orderId) + '" data-to="' + _croEsc(to) + '" onclick="_croAskStatus(this.dataset.id,this.dataset.to)" style="' + (bad ? 'color:#c0392b;border-color:#c0392b' : '') + '"' + (_cro.busy ? ' disabled' : '') + '>' + (bad ? '' : '→ ') + _croEsc(to) + '</button>'; }).join('') + (isAp && !waiting ? '<button class="btn sm" data-id="' + _croEsc(o.orderId) + '" onclick="_croOpenPanel(this.dataset.id,\'forward\')"' + (_cro.busy ? ' disabled' : '') + '>📨 Chuyển bộ phận</button>' : '') + '</div>';
  if (!panel && !next.length && isAp && !waiting) h += '<div style="margin-top:6px"><button class="btn sm" data-id="' + _croEsc(o.orderId) + '" onclick="_croOpenPanel(this.dataset.id,\'forward\')"' + (_cro.busy ? ' disabled' : '') + '>📨 Chuyển bộ phận</button></div>';
  if (_cro.msg && _cro.sel === o.orderId) h += '<div style="font-size:12px;font-weight:600;margin-top:6px">' + _croEsc(_cro.msg) + '</div>';
  return h + _croStockHtml(o) + '</div>';
}
// Kho đang xuất hàng cho đơn Online + nút Chuyển kho (chỉ hiện cho nhân sự kho đang giữ / admin). Thuần: o.khoAssign + danh sách kho Online → HTML.
function _croKhoHtml(o, online){
  var as = o && o.khoAssign; if (!as || !as.length) return '';
  online = online || (_cro.data && _cro.data.khoOnline) || [];
  var E = _croEsc;
  return '<div style="margin-top:10px;font-size:13px;border:1px solid var(--border);border-radius:8px;padding:8px 10px"><b>📦 Kho xuất hàng</b>' + as.map(function(a){
    var opts = online.filter(function(k){ return k.id !== a.khoId; }).map(function(k){ return '<option value="' + E(k.id) + '">' + E(k.name) + '</option>'; }).join('');
    return '<div style="margin-top:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span><b>' + E(a.khoName) + '</b>: ' + (a.lines || []).map(function(l){ return E(l.maHang) + ' ×' + l.qty; }).join(', ') + '</span>' +
      (a.can && opts ? '<select id="cro-kt-' + E(a.khoId) + '" style="font-size:12px"><option value="">Chuyển sang kho…</option>' + opts + '</select><button class="btn sm" data-id="' + E(o.orderId) + '" data-from="' + E(a.khoId) + '" onclick="_croKhoTransfer(this.dataset.id,this.dataset.from)">🔁 Chuyển kho</button>' : '') +
      (a.done ? '<span style="color:#15803d;font-weight:600">✓ Đã xuất</span>' : (a.can ? '<button class="btn sm primary" data-id="' + E(o.orderId) + '" data-from="' + E(a.khoId) + '" onclick="_croKhoDone(this.dataset.id,this.dataset.from)">✓ Đã xuất</button>' : '')) + '</div>';
  }).join('') + '</div>';
}
async function _croKhoTransfer(id, from){
  if (_cro.busy) return;
  var sel = document.getElementById('cro-kt-' + from), to = sel ? sel.value : '';
  if (!to){ _cro.msg = '⚠ Chọn kho nhận đã.'; _croRenderList(); return; }
  var note = ''; try { note = prompt('Lý do chuyển kho (hết hàng / lệch tồn / nhường đơn…):', '') || ''; } catch(e){}
  _cro.busy = true; _cro.msg = ''; _croRenderList();
  try {
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'crmOrderKhoTransfer', token:_croTok(), orderId:id, fromKhoId:from, toKhoId:to, note:note }) }), d = await r.json();
    if (d && d.ok){
      var nm = {}; ((_cro.data && _cro.data.khoOnline) || []).forEach(function(k){ nm[k.id] = k.name; });
      ((_cro.data && _cro.data.orders) || []).forEach(function(o){ if (o.orderId === id) o.khoAssign = (d.assigned || []).map(function(x){ return { khoId: x.khoId, khoName: x.khoName, lines: x.lines, note: x.note, can: false }; }); });
      _cro.msg = '✓ Đã chuyển sang ' + (nm[to] || to) + ' và báo kho nhận.' + ((d.shortage || []).length ? ' ⚠ Kho nhận thiếu: ' + d.shortage.join('; ') : '');
    } else _cro.msg = '❌ ' + ((d && (d.error || d.message)) || 'Không chuyển kho được.');
  } catch(e){ _cro.msg = '❌ Lỗi kết nối: ' + (e && e.message || e); }
  _cro.busy = false; _croRenderList();
}
function _croDetailHtml(o){
  var addr = [o.address, o.ward, o.district, o.province].filter(function(x){ return x && String(x).trim(); }).join(', ');
  var h = '<div style="padding:8px 12px 12px;border-top:1px solid var(--border);background:var(--bg2,transparent)">' + _croStatusHtml(o) + '<div style="text-align:right;margin-bottom:6px"><button class="btn sm" data-id="' + _croEsc(o.orderId) + '" onclick="_croPrint(this.dataset.id)">🖨 In đơn</button></div>' + _croItemsHtml(o.items) + '<div style="margin-top:8px">' + _croMoneyHtml(o) + '</div>' +
    '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:10px">' +
    _croBlock('Khách hàng', _croKv('Tên', o.custName) + _croKv('SĐT', o.phone) + _croKv('Giới tính', o.gender) + _croKv('Email', o.email) + _croKv('Sinh nhật', o.birthday)) +
    _croBlock('Nhận hàng', _croKv('Người nhận', o.recvName) + _croKv('SĐT nhận', o.recvPhone) + _croKv('Địa chỉ', addr) + _croKv('Ngày dự kiến', o.expectedDate) + _croKv('ĐVVC', o.carrier) + _croKv('Mã vận đơn', o.shipCode) + _croKv('Kích thước (cm)', o.dims ? String(o.dims).replace(/x/g, ' × ') : '') + _croKv('Phí ship', o.shipOnlyIfReturn ? 'Chỉ thu nếu hoàn' : '')) +
    _croBlock('Xử lý đơn', _croKv('Nguồn', o.source) + _croKv('Kho', o.warehouse) + _croKv('Sale', o.saleName) + _croKv('NV đóng hàng', o.packerName) + _croKv('NV CS', o.careName) + _croKv('Marketer', o.marketer) + _croKv('Thẻ', o.tags) + _croKv('Người tạo', o.createdBy) + _croKv('Mã tham chiếu', o.refKey)) +
    '</div>' +
    _croKhoHtml(o) +
    (o.note ? '<div style="margin-top:8px;font-size:12px"><b>Ghi chú nội bộ:</b> ' + _croEsc(o.note) + '</div>' : '') +
    (o.printNote ? '<div style="margin-top:4px;font-size:12px"><b>Ghi chú để in:</b> ' + _croEsc(o.printNote) + '</div>' : '') + '</div>';
  return h;
}
function _croCardHtml(o, open){
  var due = Number(o.due) || 0;
  return '<div style="border:1px solid var(--border);border-radius:10px;margin-bottom:8px;overflow:hidden">' +
    '<div data-id="' + _croEsc(o.orderId) + '" onclick="_croSel(this.dataset.id)" style="cursor:pointer;padding:8px 12px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">' +
    '<b style="font-size:13px">' + _croEsc(o.orderId) + '</b>' +
    _croPill(_croGated() && String(o.status || 'Mới') === 'Mới' ? 'Chờ duyệt' : o.status || 'Mới') +
    '<span style="font-size:12px;color:var(--muted)">' + _croEsc(_croDmyHm(o.createdAt)) + '</span>' +
    '<span style="font-size:12px">' + _croEsc(o.custName || '(chưa có tên)') + ' · ' + _croEsc(o.phone) + '</span>' +
    (o.saleName ? '<span style="font-size:12px;color:var(--muted)">Sale: ' + _croEsc(o.saleName) + '</span>' : '') +
    '<span style="margin-left:auto;text-align:right;font-size:12px"><b style="font-size:13px">' + _croVnd(o.total) + '</b>' +
    (due > 0 ? ' <span style="color:#c0392b">· thiếu ' + _croVnd(due) + '</span>' : ' <span style="color:var(--muted)">· đã đủ</span>') + '</span>' +
    '<span style="font-size:11px;color:var(--muted)">' + (open ? '▲' : '▼') + '</span></div>' + (open ? _croDetailHtml(o) : '') + '</div>';
}
// ── ĐƠN POS (chỉ XEM, tách riêng khỏi đơn CRM; nguồn sheet "dữ liệu đơn" qua GAS posOrders). POS không có: người nhận/địa chỉ, ship, thuế, giảm theo dòng.
function _croYmdToDmy(y){ var m = String(y || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(y || ''); }
function _croPosTotals(orders){
  var t = { n: 0, total: 0, cod: 0, paid: 0 };
  (orders || []).forEach(function(o){ t.n++; t.total += Number(o.total) || 0; t.cod += Number(o.cod) || 0; t.paid += Number(o.paid) || 0; });
  return t;
}
function _croPosItemsHtml(items){
  if (!items || !items.length) return '<div style="font-size:12px;color:var(--muted)">Đơn không có thông tin sản phẩm.</div>';
  var th = 'padding:4px 6px;text-align:left;font-size:11px;color:var(--muted);font-weight:600', td = 'padding:4px 6px;font-size:12px;border-top:1px solid var(--border)';
  var h = '<div style="overflow:auto"><table style="width:100%;border-collapse:collapse"><thead><tr><th style="' + th + '">Mã</th><th style="' + th + '">Sản phẩm</th><th style="' + th + ';text-align:right">SL</th></tr></thead><tbody>';
  items.forEach(function(i){ h += '<tr><td style="' + td + ';white-space:nowrap">' + _croEsc(i.code || '') + '</td><td style="' + td + '">' + _croEsc(i.name || '') + '</td><td style="' + td + ';text-align:right;font-weight:600">' + (Number(i.qty) || 0) + '</td></tr>'; });
  return h + '</tbody></table></div>';
}
function _croPosMoneyHtml(o){
  var row = function(l, v, strong){ return '<div style="display:flex;justify-content:space-between;gap:10px;font-size:' + (strong ? 13 : 12) + 'px;' + (strong ? 'font-weight:700;border-top:1px solid var(--border);margin-top:3px;padding-top:3px;' : '') + '"><span>' + _croEsc(l) + '</span><span>' + v + '</span></div>'; };
  var h = '';
  if (Number(o.listTotal)) h += row('Tổng giá niêm yết', _croVnd(o.listTotal));
  if (Number(o.discount)) h += row('Giảm giá', '-' + _croVnd(o.discount));
  h += row('Giá trị đơn (sau giảm)', _croVnd(o.total), true);
  h += row('COD (thu khi giao)', _croVnd(o.cod));
  if (Number(o.paid)) h += row('Khách đã chuyển trước', _croVnd(o.paid));
  return '<div style="max-width:340px;margin-left:auto">' + h + '</div>';
}
function _croPosDetailHtml(o){
  return '<div style="padding:8px 12px 12px;border-top:1px solid var(--border);background:var(--bg2,transparent)">' +
    '<div style="font-size:11px;color:var(--muted);margin-bottom:6px">Đơn lấy từ POS — chỉ xem. POS không có người nhận/địa chỉ, phí ship, thuế.</div>' +
    (o.lineMismatch ? '<div style="font-size:12px;color:#b45309;margin-bottom:6px">⚠ Tên/mã/số lượng sản phẩm của đơn này không tách chắc từng dòng được (tên có dấu phẩy hoặc lệch cột). Chuỗi gốc: ' + _croEsc(o.productRaw || '') + '</div>' : '') +
    _croPosItemsHtml(o.items) + '<div style="margin-top:8px">' + _croPosMoneyHtml(o) + '</div>' +
    '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:10px">' +
    _croBlock('Khách hàng', _croKv('Tên', o.custName) + _croKv('SĐT', o.phone)) +
    _croBlock('Đơn POS', _croKv('Mã đơn', o.orderCode) + _croKv('Mã bộ đếm', o.maBoDem) + _croKv('Mã vận đơn', o.tracking) + _croKv('Đơn vị VC', o.carrier) + _croKv('Ngày tạo', _croYmdToDmy(o.date) || o.dateRaw) + _croKv('Trạng thái', o.status) + _croKv('Nguồn', o.nguon) + _croKv('Sale', o.saleName) + _croKv('Marketer', o.marketer) + _croKv('Dòng trong sheet', Number(o.posRow) >= 1000000 ? (Number(o.posRow) - 1000000) + ' (sheet pos)' : o.posRow)) +
    '</div>' + (o.note ? '<div style="margin-top:8px;font-size:12px"><b>Ghi chú:</b> ' + _croEsc(o.note) + '</div>' : '') + '</div>';
}
function _croPosCardHtml(o, open){
  var cod = Number(o.cod) || 0;
  return '<div style="border:1px solid var(--border);border-radius:10px;margin-bottom:8px;overflow:hidden">' +
    '<div data-id="' + _croEsc(o.orderId) + '" onclick="_croSel(this.dataset.id)" style="cursor:pointer;padding:8px 12px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">' +
    '<b style="font-size:13px">' + _croEsc(o.orderCode || o.orderId) + '</b>' +
    (o.status ? _croPill(o.status) : '') +
    '<span style="font-size:12px;color:var(--muted)">' + _croEsc(_croYmdToDmy(o.date) || o.dateRaw) + '</span>' +
    '<span style="font-size:12px">' + _croEsc(o.custName || '(chưa có tên)') + ' · ' + _croEsc(o.phone) + '</span>' +
    (o.saleName ? '<span style="font-size:12px;color:var(--muted)">Sale: ' + _croEsc(o.saleName) + '</span>' : '') +
    (o.tracking ? '<span style="font-size:12px" title="Mã vận đơn (từ POS)">🚚 ' + (o.carrier ? _croEsc(o.carrier) + ': ' : '') + _croEsc(o.tracking) + '</span>' : '') +
    '<span style="margin-left:auto;text-align:right;font-size:12px"><b style="font-size:13px">' + _croVnd(o.total) + '</b>' + (cod > 0 ? ' <span style="color:var(--muted)">· COD ' + _croVnd(cod) + '</span>' : '') + '</span>' +
    '<span style="font-size:11px;color:var(--muted)">' + (open ? '▲' : '▼') + '</span></div>' + (open ? _croPosDetailHtml(o) : '') + '</div>';
}
function _croPosSumHtml(list){
  var t = _croPosTotals(list), cell = function(l, v){ return '<div style="padding:6px 12px;border:1px solid var(--border);border-radius:8px"><div style="font-size:11px;color:var(--muted)">' + l + '</div><div style="font-size:15px;font-weight:700">' + v + '</div></div>'; };
  return '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">' + cell('Số đơn', t.n) + cell('Tổng giá trị đơn', _croVnd(t.total)) + cell('Tổng COD', _croVnd(t.cod)) + cell('Đã chuyển trước', _croVnd(t.paid)) + '</div>';
}
function _croSumHtml(list){
  var t = _croTotals(list), cell = function(l, v, c){ return '<div style="padding:6px 12px;border:1px solid var(--border);border-radius:8px"><div style="font-size:11px;color:var(--muted)">' + l + '</div><div style="font-size:15px;font-weight:700;' + (c ? 'color:' + c : '') + '">' + v + '</div></div>'; };
  return '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">' + cell('Số đơn', t.n) + cell('Tổng cần thu', _croVnd(t.total)) + cell('Đã chuyển khoản', _croVnd(t.paid)) + cell('Còn thiếu', _croVnd(t.due), t.due > 0 ? '#c0392b' : '') + '</div>';
}
// ── Nhãn trạng thái dạng viên thuốc + chân phân trang (UI-LAYOUT-PLAN L2, kiểu clip "CRM mẫu") ──
// Màu DỊU theo nhóm trạng thái; trạng thái đơn POS là chữ tự do nên nhận nhóm theo từ khoá (không dấu). Chỉ đổi cách HIỂN THỊ, không đổi dữ liệu/luật trạng thái.
var _CRO_PILL = { grey:['#eef1f5', '#475569'], blue:['#e0ecff', '#1d4ed8'], orange:['#fff1dc', '#b45309'], green:['#dcf5e4', '#15803d'], red:['#fde4e4', '#b91c1c'], purple:['#f0e6fb', '#7e22ce'] };
function _croPillKind(status){
  var f = _croFold(status);
  if (!f) return 'grey';
  // "huy"/"hoan" phải khớp NGUYÊN TỪ: "van c-huy-en" chứa "huy" (đã từng tô đỏ nhầm "Đang vận chuyển")
  if (/(^| )huy( |$)/.test(f) || f.indexOf('khong thanh') > -1 || f.indexOf('that bai') > -1) return 'red';
  if (f.indexOf('hoan thanh') > -1 || f.indexOf('da giao') > -1 || f.indexOf('thanh cong') > -1 || f.indexOf('da nhan') > -1) return 'green';
  if (/(^| )hoan( |$)/.test(f) || f.indexOf('tra hang') > -1 || f.indexOf('tra lai') > -1) return 'purple';
  if (f.indexOf('cho duyet') > -1 || f.indexOf('dang giao') > -1 || f.indexOf('van chuyen') > -1 || f.indexOf('dang chuyen') > -1) return 'orange';
  if (f.indexOf('xac nhan') > -1 || f.indexOf('xu ly') > -1 || f.indexOf('chuan bi') > -1 || f.indexOf('dong goi') > -1) return 'blue';
  return 'grey';
}
function _croPill(status){
  var c = _CRO_PILL[_croPillKind(status)];
  return '<span class="cro-pill" style="font-size:11px;font-weight:600;padding:2px 10px;border-radius:999px;background:' + c[0] + ';color:' + c[1] + ';white-space:nowrap">' + _croEsc(status || 'Mới') + '</span>';
}
var _CRO_PAGE_SIZES = [10, 20, 50, 100];
// Hàm thuần: tổng số dòng + trang hiện tại + cỡ trang → { size, pages, page (đã kẹp), from, to (1-based, 0 nếu rỗng) }
function _croPageInfo(total, page, size){
  total = Math.max(0, Math.floor(Number(total) || 0)); size = Number(size); if (_CRO_PAGE_SIZES.indexOf(size) < 0) size = 20;
  var pages = Math.max(1, Math.ceil(total / size)); page = Math.min(pages, Math.max(1, Math.floor(Number(page) || 1)));
  return { size: size, pages: pages, page: page, from: total ? (page - 1) * size + 1 : 0, to: Math.min(total, page * size), total: total };
}
function _croPagerHtml(pi){
  var nav = function(label, to, off, title){ return '<button class="btn sm" title="' + title + '" onclick="_croGoPage(' + to + ')"' + (off ? ' disabled' : '') + '>' + label + '</button>'; };
  return '<div class="cro-pager" style="display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;justify-content:space-between;margin-top:10px;padding:8px 2px;font-size:12px;color:var(--muted)">' +
    '<span>' + pi.from + '–' + pi.to + ' trên ' + pi.total + ' đơn</span>' +
    '<span>Dòng / trang <select onchange="_croSetPageSize(this.value)" style="padding:3px 6px;border:1px solid var(--border);border-radius:6px">' +
      _CRO_PAGE_SIZES.map(function(n){ return '<option value="' + n + '"' + (n === pi.size ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></span>' +
    '<span style="display:inline-flex;gap:4px;align-items:center">' + nav('«', 1, pi.page <= 1, 'Trang đầu') + nav('‹', pi.page - 1, pi.page <= 1, 'Trang trước') +
      '<span style="padding:0 6px">Trang <b>' + pi.page + '</b> / ' + pi.pages + '</span>' + nav('›', pi.page + 1, pi.page >= pi.pages, 'Trang sau') + nav('»', pi.pages, pi.page >= pi.pages, 'Trang cuối') + '</span></div>';
}
function _croGoPage(n){ _cro.page = Math.max(1, Math.floor(Number(n) || 1)); _croRenderList(); }
function _croSetPageSize(v){ _cro.pageSize = _CRO_PAGE_SIZES.indexOf(Number(v)) > -1 ? Number(v) : 20; _cro.page = 1; _croRenderList(); }
function _croListHtml(){
  var all = (_cro.data && _cro.data.orders) || [], list = _croFiltered(all, _cro.q);
  if (_cro.loading && !_cro.data) return '<div class="ml-empty">Đang tải…</div>';
  if (_cro.err) return '<div class="ml-empty" style="color:#b91c1c">' + _croEsc(_cro.err) + ' <button class="btn sm" onclick="_croLoad()">Thử lại</button></div>';
  if (!_cro.data) return '';
  var pos = _cro.mode === 'pos', h = pos ? _croPosSumHtml(list) : _croSumHtml(list);
  if (_cro.data.total > all.length) h += '<div style="font-size:12px;color:#b45309;margin-bottom:6px">⚠ Có ' + _cro.data.total + ' đơn trong khoảng này, chỉ hiện ' + all.length + ' đơn mới nhất — thu hẹp khoảng ngày để xem đủ.</div>';
  if (!list.length) return h + '<div class="ml-empty">' + (all.length ? 'Không có đơn nào khớp ô tìm.' : (_cro.onlyNew && !pos ? 'Không có đơn nào đang chờ duyệt. 🎉' : pos ? 'Không có đơn POS nào trong khoảng ngày này (hoặc ngoài phạm vi bạn được xem).' : 'Chưa có đơn CRM nào trong khoảng ngày này.')) + '</div>';
  if (_cro.focusSel){   // vừa mở từ nơi khác với 1 đơn cụ thể → nhảy tới trang có đơn đó (1 lần)
    _cro.focusSel = false;
    for (var k = 0; k < list.length; k++) if (list[k].orderId === _cro.sel){ _cro.page = Math.floor(k / _croPageInfo(list.length, 1, _cro.pageSize).size) + 1; break; }
  }
  var pi = _croPageInfo(list.length, _cro.page, _cro.pageSize); _cro.page = pi.page;
  list.slice(pi.from - 1, pi.to).forEach(function(o){ h += (pos ? _croPosCardHtml : _croCardHtml)(o, _cro.sel === o.orderId); });
  return h + _croPagerHtml(pi);
}
function _croScopeHtml(){ var sc = _cro.data && _cro.data.scope; return sc ? 'Bạn đang xem: <b>' + _croEsc(_CRO_SCOPE[sc] || sc) + '</b>.' : ''; }
function _croRenderList(){ var l = document.getElementById('cro-list'); if (l) l.innerHTML = _croListHtml(); }
function _croRender(){
  var w = document.getElementById('xt-wrap-crmorders'); if (!w) return;
  var btn = function(label, k){ return '<button class="btn sm" onclick="_croSetRange(\'' + k + '\')">' + label + '</button>'; };
  var pos = _cro.mode === 'pos', mb = function(m, label){ return '<button class="btn sm' + (_cro.mode === m ? ' primary' : '') + '" onclick="_croSetMode(\'' + m + '\')">' + label + '</button>'; };
  w.innerHTML = '<div style="padding:14px 18px"><div style="font-size:18px;font-weight:700;margin-bottom:6px">🧾 Đơn hàng</div>' +
    '<div class="ml-bar">' + mb('crm', 'Đơn CRM') + mb('pos', 'Đơn POS (chỉ xem)') + '</div>' +
    '<div style="font-size:12px;color:var(--muted);margin-bottom:10px">' + (pos ? 'Đơn export từ POS (sheet "dữ liệu đơn"), CHỈ XEM — không gộp với đơn CRM, không đổi trạng thái được. Bấm một đơn để xem chi tiết.' : 'Các đơn CRM tự lên (sheet riêng "Đơn CRM", đang TEST — chưa vào DT Tổng/báo cáo). Bấm một đơn để xem chi tiết.') + '</div>' +
    '<div id="cro-scope" style="font-size:12px;margin-bottom:8px">' + _croScopeHtml() + '</div>' + _croApproverBarHtml() +
    (_cro.want ? '<div style="font-size:13px;color:#b45309;margin-bottom:8px">Không thấy đơn ' + _croEsc(_cro.want) + ' (đơn ngoài phạm vi bạn được xem).</div>' : '') +
    (_croGated() && (_croIsApprover() || _cro.onlyNew) ? '<div class="ml-bar"><button class="btn sm' + (_cro.onlyNew ? ' primary' : '') + '" onclick="_croToggleNew()">⏳ ' + (_cro.onlyNew ? 'Đang xem đơn chờ duyệt (' + (Number(_cro.data.total) || 0) + ') ✕' : 'Xem đơn chờ duyệt') + '</button></div>' : '') +
    (!pos && ((_cro.data && _cro.data.khoOnline && _cro.data.khoOnline.length) || _cro.khoWait) ? '<div class="ml-bar"><button class="btn sm' + (_cro.khoWait ? ' primary' : '') + '" onclick="_croToggleKhoWait()">📦 ' + (_cro.khoWait ? 'Đang xem đơn chờ kho (' + (Number(_cro.data && _cro.data.total) || 0) + ') ✕' : 'Đơn chờ kho xử lý') + '</button></div>' : '') +
    '<div class="ml-bar"><span style="font-size:12px;color:var(--muted)">Từ</span><input type="date" class="ml-q" style="max-width:150px;flex:none" value="' + _croEsc(_cro.from) + '" onchange="_croSetDate(\'from\',this.value)">' +
    '<span style="font-size:12px;color:var(--muted)">đến</span><input type="date" class="ml-q" style="max-width:150px;flex:none" value="' + _croEsc(_cro.to) + '" onchange="_croSetDate(\'to\',this.value)">' +
    btn('Hôm nay', 'today') + btn('7 ngày', '7d') + btn('Tháng này', 'month') + btn('Tất cả', 'all') + '<button class="btn sm" onclick="_croLoad()">↻ Làm mới</button>' + (!pos && typeof amisExportOpen === 'function' && typeof amisCan_ === 'function' && amisCan_() ? '<button class="btn sm" onclick="amisExportOpen()" title="Xuất các đơn đang hiện ra file mẫu AMIS của kế toán">📤 Xuất HĐ AMIS</button>' : '') + '</div>' +
    (_cro.phone ? '<div class="ml-bar"><span style="font-size:12px">Chỉ đơn của khách <b>' + _croEsc(_cro.phone) + '</b></span><button class="btn sm" onclick="_croClearPhone()">✕ Bỏ lọc khách</button></div>' : '') +
    '<div class="ml-bar"><input id="cro-q" class="ml-q" placeholder="' + (pos ? 'Tìm mã đơn POS (M…), mã bộ đếm, tên/SĐT khách, sale, sản phẩm…' : 'Tìm mã đơn, tên/SĐT khách, sale, sản phẩm…') + '" value="' + _croEsc(_cro.q) + '" oninput="_croSetQ(this.value)"></div>' +
    '<div id="cro-list">' + _croListHtml() + '</div></div>';
}
function _croClearPhone(){ _cro.phone = ''; _cro.page = 1; _croLoad(); }
function _croSetMode(m){ m = (m === 'pos') ? 'pos' : 'crm'; if (_cro.mode === m) return; _cro.mode = m; _cro.page = 1; _cro.data = null; _cro.sel = ''; _cro.pend = null; _cro.panel = null; _cro.onlyNew = false; _cro.want = ''; _cro.cfg = null; _cro.msg = ''; _cro.err = ''; _croLoad(); }
// Mở tab Đơn CRM từ chỗ khác. opts: { orderId } (đơn vừa lưu → khoảng hôm nay, tự mở chi tiết; thêm anyDate:true khi đơn có thể từ ngày trước, vd bấm chuông) | { phone } (mọi đơn của 1 khách, mọi thời gian).
function croOpen(opts){
  opts = opts || {}; _cro.mode = (opts.mode === 'pos') ? 'pos' : 'crm'; _cro.data = null; _cro.init = true; _cro.q = ''; _cro.page = 1; _cro.pend = null; _cro.panel = null; _cro.onlyNew = false; _cro.want = ''; _cro.cfg = null; _cro.msg = ''; _cro.sel = '';
  if (opts.phone){ _cro.phone = String(opts.phone); _cro.from = ''; _cro.to = ''; }
  else { _cro.phone = ''; _cro.from = opts.anyDate ? '' : _croToday(); _cro.to = _cro.from; if (opts.orderId){ _cro.sel = String(opts.orderId); _cro.focusSel = true; } }
  if (typeof switchTab === 'function') switchTab('crmorders', document.querySelector('[data-bar-id="crmorders"]') || document.createElement('div'));
}
function _croSel(id){ _cro.sel = (_cro.sel === id) ? '' : id; _cro.pend = null; _cro.panel = null; _cro.msg = ''; _croRenderList(); }
function _croCancelPend(){ _cro.pend = null; _croRenderList(); }
async function _croAskStatus(id, to){
  if (_cro.busy) return; _cro.msg = '';
  if (to === 'Hủy' || to === 'Hoàn'){ _cro.pend = { id: id, to: to }; _croRenderList(); var i = document.getElementById('cro-reason'); if (i && i.focus) i.focus(); return; }
  var okc = (typeof uiConfirm === 'function') ? await uiConfirm('Chuyển đơn ' + id + ' sang "' + to + '"?') : (typeof confirm === 'function' ? confirm('Chuyển đơn ' + id + ' sang "' + to + '"?') : true);
  if (okc) _croSetStatus(id, to, '');
}
function _croSubmitReason(){
  var p = _cro.pend; if (!p || _cro.busy) return; var i = document.getElementById('cro-reason'), note = String(i && i.value || '').trim();
  if (!note){ _cro.msg = '⚠ Phải ghi lý do ' + (p.to === 'Hủy' ? 'huỷ' : 'hoàn') + ' đơn.'; _croRenderList(); return; }
  _croSetStatus(p.id, p.to, note);
}
// Câu báo điểm sau khi Hủy/Hoàn: điểm khách ĐÃ DÙNG được trả lại, điểm đơn ĐÃ TÍCH bị trừ (không để âm).
function _croPtsMsg(d){
  var back = Number(d.pointsRefunded) || 0, off = Number(d.pointsRevoked) || 0, wait = Number(d.pointsRevokePending) || 0, s = '';
  if (back > 0) s += ' Đã hoàn ' + back + ' điểm cho khách.';
  if (wait > 0) s += ' ' + wait + ' điểm đã tích của đơn này sẽ được trừ khi chốt tháng.';   // Duyên chốt 28/11: Hủy/Hoàn KHÔNG trừ ngay, chỉ trừ lúc chốt tháng
  if (off > 0) s += ' Đã trừ lại ' + off + ' điểm đã tích' + (d.pointsRevokeCapped ? ' (khách đã dùng bớt nên chỉ trừ phần còn lại).' : '.');
  else if (d.pointsRevokeCapped) s += ' Khách đã dùng hết điểm tích của đơn nên không trừ thêm.';
  return s;
}
async function _croSetStatus(id, to, note, handoff){
  _cro.busy = true; _cro.msg = ''; _croRenderList();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('Chưa cấu hình địa chỉ GAS.');
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'crmOrderStatus', token:_croTok(), orderId:id, status:to, note:note, handoff:handoff || undefined }) }), d = await r.json();
    if (d && d.ok && d.order){
      var l = (_cro.data && _cro.data.orders) || [];
      for (var k = 0; k < l.length; k++) if (l[k].orderId === id){ var keep = l[k]; l[k] = Object.assign({}, keep, d.order, { items: (d.order.items && d.order.items.length) ? d.order.items : keep.items }); break; }
      if (d.stock) _cro.stock[id] = d.stock;
      if (d.handoffs) l.forEach(function(x){ if (x.orderId === id) x.handoffs = d.handoffs; });
      var approved = _cro.panel && _cro.panel.id === id && to === 'Đã xác nhận';
      _cro.pend = null; _cro.panel = null; _cro.msg = d.unchanged ? 'Đơn đã ở trạng thái "' + to + '" rồi.' : (approved ? '✓ Đã duyệt đơn.' : '✓ Đã chuyển sang "' + to + '".') + _croPtsMsg(d) + _croHandoffMsg(d.handoff);
    } else _cro.msg = '❌ ' + ((d && (d.error || d.message)) || 'Không đổi được trạng thái (GAS chưa deploy crmOrderStatus?).');
  } catch(e){ _cro.msg = '❌ Lỗi kết nối: ' + (e && e.message || e); }
  _cro.busy = false; _croRenderList();
}
function _croSetQ(v){ _cro.q = String(v || ''); _cro.page = 1; _croRenderList(); }
function _croSetDate(k, v){ _cro[k] = String(v || ''); _cro.page = 1; _croLoad(); }
function _croSetRange(k){
  var t = _croToday(); _cro.page = 1; _cro.onlyNew = false;
  if (k === 'today'){ _cro.from = t; _cro.to = t; }
  else if (k === '7d'){ _cro.from = _croAddDays(t, -6); _cro.to = t; }
  else if (k === 'month'){ _cro.from = t.slice(0, 8) + '01'; _cro.to = t; }
  else { _cro.from = ''; _cro.to = ''; }
  _croLoad();
}
async function _croLoad(){
  var my = ++_cro.seq; _cro.loading = true; _cro.err = ''; _cro.want = '';
  _croRender();
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) throw new Error('Chưa cấu hình địa chỉ GAS.');
    var url = gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=' + (_cro.mode === 'pos' ? 'posOrders' : 'crmOrders') + '&limit=500&token=' + encodeURIComponent(_croTok()) + (_cro.phone ? '&phone=' + encodeURIComponent(_cro.phone) : '') +
      (_cro.from ? '&from=' + encodeURIComponent(_cro.from) : '') + (_cro.to ? '&to=' + encodeURIComponent(_cro.to) : '') + (_cro.onlyNew && _cro.mode === 'crm' ? '&status=' + encodeURIComponent('Mới') : '') + (_cro.khoWait && _cro.mode === 'crm' ? '&khoWait=1' : '');
    var r = await fetch(url, { redirect:'follow' }), d = await r.json();
    if (my !== _cro.seq) return;   // đã có lần tải mới hơn → bỏ kết quả cũ
    if (d && d.ok){ _cro.data = { total: Number(d.total) || (d.orders || []).length, orders: d.orders || [], scope: String(d.scope || ''), approver: !!d.approver, approvers: d.approvers, depts: d.depts, people: d.people, approverUsers: d.approverUsers, flow: d.flow, khoOnline: d.khoOnline || [] };
      if (_cro.sel && !_cro.data.orders.some(function(o){ return o.orderId === _cro.sel; })){ if (_cro.focusSel) _cro.want = _cro.sel; _cro.sel = ''; _cro.focusSel = false; } }
    else { _cro.err = (d && (d.error || d.message)) || 'GAS chưa có action ' + (_cro.mode === 'pos' ? 'posOrders' : 'crmOrders') + ' — cần deploy lại GAS.'; }
  } catch(e){ if (my !== _cro.seq) return; _cro.err = 'Lỗi kết nối: ' + (e && e.message || e); }
  _cro.loading = false; _croRender();
}
registerExtraTab('crmorders', '🧾 Đơn CRM', function(){ if (!_cro.init){ _cro.init = true; _cro.from = _croToday().slice(0, 8) + '01'; _cro.to = _croToday(); } if (_cro.data) _croRender(); _croLoad(); });
// ── Hồ sơ khách: nút "🧾 Đơn CRM của khách" (không gọi GAS khi mở hồ sơ; bấm mới sang tab Đơn CRM lọc theo SĐT). Gỡ = xoá khối này.
function _croDpHost(){
  var host = document.getElementById('dp-cro');
  if (!host){
    var tabs = document.querySelector('#dp .dp-tabs'); if (!tabs) return null;
    host = document.createElement('div'); host.id = 'dp-cro'; host.style.cssText = 'margin:8px 12px';
    tabs.parentNode.insertBefore(host, tabs);
  }
  return host;
}
function _croDpRender(){ var h = _croDpHost(); if (h) h.innerHTML = '<button class="btn sm" onclick="_croDpOpen(\'crm\')">🧾 Đơn CRM của khách</button> <button class="btn sm" onclick="_croDpOpen(\'pos\')">🧾 Đơn POS của khách</button>'; }
function _croDpOpen(mode){
  var ph = (typeof currentPhone !== 'undefined') ? currentPhone : ''; if (!ph) return;
  if (typeof closeDp === 'function'){ try { closeDp(); } catch(e){} }
  croOpen({ phone: ph, mode: mode });
}
(function(){
  if (typeof openDp === 'function'){ var _o = openDp; openDp = function(p){ var r = _o.apply(this, arguments); try { _croDpRender(); } catch(e){ console.warn('[crm-orders]', e); } return r; }; }
  if (typeof renderDpTab === 'function'){ var _r = renderDpTab; renderDpTab = function(t){ var r = _r.apply(this, arguments); try { _croDpRender(); } catch(e){ console.warn('[crm-orders]', e); } return r; }; }
})();

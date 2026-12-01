// ═══ BÁO CÁO K — CHỐT THÁNG (Duyên yêu cầu 2026-11-10) ═══
// Chỉ sale thuộc phòng kinh doanh (đội Online + Văn phòng) và phòng ban Sale; chỉ 2 số: Doanh thu và Doanh thu sau hoàn/hủy.
// Nguồn: GAS posMonthK (gas_v13.js posKReport_). Trừ hoàn/hủy = số lúc CHỐT tháng trước − số tính lại hiện tại; chưa chốt tháng trước thì không trừ.
// Nút "Chốt tháng" dùng lại _srPosMonthClose_ (js/11) — chỉ Admin. Báo cáo B giờ tính bình thường, không còn khối chốt.
function _srKMonth_(){
  if (!_srState.kMonth) { var n = new Date(); _srState.kMonth = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0'); }
  return _srState.kMonth;
}
function _srKSetMonth_(v){ if (!/^\d{4}-\d{2}$/.test(String(v || ''))) return; _srState.kMonth = v; _srLoad(); }
function _srKShift_(d){ var p = _srKMonth_().split('-'), t = new Date(+p[0], +p[1] - 1 + d, 1); _srKSetMonth_(t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0')); }
async function _srKLoad_(){
  _srState.dataK = await _srFetch('posMonthK', { month: _srKMonth_() });
}
function _srKCsv_(){
  var d = _srState.dataK; if (!d || !d.ok) return;
  var q = function(s){ return '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"'; };
  var lines = [['Sale', 'Nhóm', 'Doanh thu', 'Trừ hoàn/hủy ' + d.prevMonth, 'Doanh thu sau hoàn/hủy'].map(q).join(',')];
  (d.rows || []).forEach(function(r){ lines.push([q(r.name), q(r.group), r.revenue, r.deduction, r.net].join(',')); });
  lines.push([q('TỔNG'), q(''), d.total.revenue, d.total.deduction, d.total.net].join(','));
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = 'BaoCao_K_ChotThang_' + d.month + '.csv'; document.body.appendChild(a); a.click(); a.remove();
}
// Tách _srKBodyHtml_ thành 4 phần để khuôn chung (js/76 uiReportFrame_) xếp lại: cảnh báo · thẻ số · bảng · đối chiếu. SỐ LIỆU/HTML từng phần giữ nguyên như cũ.
var _srKCell_ = 'padding:8px 10px;border-bottom:1px solid var(--border)', _srKNum_ = _srKCell_ + ';text-align:right;white-space:nowrap';
function _srKNoticeHtml_(d){
  if (!d.applied) return '<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:8px 10px;margin-bottom:10px;font-size:12px">⚠ ' + esc(d.reason || '') + '</div>';
  return '<div style="font-size:12px;color:var(--muted);margin-bottom:10px">Đã trừ phần hoàn/hủy phát sinh của tháng <b>' + esc(d.prevMonth) + '</b> sau mốc chốt ' + esc(d.closedAt) + '.</div>';
}
function _srKStats_(d){ return [{ label: 'Doanh thu', value: _srMoney(d.total.revenue) }, { label: 'Doanh thu sau hoàn/hủy', value: _srMoney(d.total.net) }]; }
function _srKTableHtml_(d){
  var cell = _srKCell_, num = _srKNum_;
  var h = '<div style="overflow-x:auto"><table class="dash-table" style="width:100%;border-collapse:collapse"><thead><tr><th style="text-align:left;' + cell + '">Sale</th><th style="text-align:left;' + cell + '">Nhóm</th>' +
    '<th style="' + num + '">Doanh thu</th><th style="' + num + '">Trừ hoàn/hủy ' + esc(d.prevMonth) + '</th><th style="' + num + '">Sau hoàn/hủy</th></tr></thead><tbody>';
  (d.rows || []).forEach(function(r){
    h += '<tr><td style="' + cell + '">' + esc(r.name) + '</td><td style="' + cell + ';color:var(--muted)">' + esc(r.group) + '</td><td style="' + num + '">' + _srMoney(r.revenue) + '</td>' +
      '<td style="' + num + ';color:' + (r.deduction ? '#dc2626' : 'var(--muted)') + '">' + (r.deduction ? ((r.deduction > 0 ? '−' : '+') + _srMoney(Math.abs(r.deduction))) : '—') + '</td>' +
      '<td style="' + num + ';font-weight:600">' + _srMoney(r.net) + '</td></tr>';
  });
  if (!(d.rows || []).length) h += '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:16px">Chưa có sale nào thuộc phòng kinh doanh / phòng Sale có doanh thu trong tháng này.</td></tr>';
  else h += '<tr style="font-weight:700"><td style="' + cell + '" colspan="2">TỔNG (' + d.rows.length + ' sale)</td><td style="' + num + '">' + _srMoney(d.total.revenue) + '</td><td style="' + num + '">' + (d.total.deduction ? '−' + _srMoney(d.total.deduction) : '—') + '</td><td style="' + num + '">' + _srMoney(d.total.net) + '</td></tr>';
  return h + '</tbody></table></div>';
}
function _srKReconHtml_(d){
  var cell = _srKCell_, num = _srKNum_, h = '';
  var rc = d.recon;   // Duyên 2026-11-11: đối chiếu với tổng Báo cáo B để thấy ngay khoản bị loại khỏi K (K chỉ cộng sale Online/Văn phòng/Phòng Sale)
  if (rc) {
    var out = rc.outside || [], un = Math.round(rc.unattributed || 0);
    h += '<div class="dash-section-title" style="margin-top:18px">🔎 Đối chiếu với Báo cáo B (tháng ' + esc(d.month) + ')</div>' +
      '<div style="font-size:12px;margin-bottom:8px;line-height:1.7">Tổng doanh thu Báo cáo B: <b>' + _srMoney(rc.allTotal) + '</b> = Trong K <b>' + _srMoney(rc.inScope) + '</b> + Sale ngoài phạm vi K <b>' + _srMoney(rc.outsideTotal) + '</b>' +
      (Math.abs(un) > 1 ? ' + Không gán được cho sale nào <b>' + _srMoney(un) + '</b>' : '') + '.</div>';
    if (out.length) {
      h += '<div style="font-size:12px;color:var(--muted);margin-bottom:6px">Các sale <b>không nằm trong phạm vi K</b> (chưa phân Online/Văn phòng/Phòng Sale, thử việc, hoặc tên chưa gộp về đúng người) — nếu có người đáng lẽ phải tính thì vào Cài đặt kênh/phòng ban để xếp nhóm:</div>' +
        '<div style="overflow-x:auto"><table class="dash-table" style="width:100%;border-collapse:collapse"><thead><tr><th style="text-align:left;' + cell + '">Sale ngoài phạm vi</th><th style="' + num + '">Doanh thu</th></tr></thead><tbody>' +
        out.map(function(o){ return '<tr><td style="' + cell + '">' + esc(o.name) + '</td><td style="' + num + '">' + _srMoney(o.revenue) + '</td></tr>'; }).join('') +
        (rc.outsideCount > out.length ? '<tr><td style="' + cell + ';color:var(--muted)" colspan="2">… và ' + (rc.outsideCount - out.length) + ' sale khác</td></tr>' : '') + '</tbody></table></div>';
    }
  }
  return h;
}
// Bản cũ (không dùng khuôn): giữ làm dự phòng khi js/76 chưa nạp và cho test cũ — ghép đúng 4 phần ở trên.
function _srKBodyHtml_(d){
  if (_srState.loading) return '<div style="color:var(--muted);text-align:center;padding:40px">Đang tải...</div>';
  if (!d || !d.ok) return '<div style="color:#dc2626;padding:12px">Không tải được: ' + esc((d && d.error) || _srState.lastFetchError || 'lỗi không rõ') + '</div>';
  var cards = _srKStats_(d).map(function(c){ return '<div style="flex:1;min-width:150px;border:1px solid var(--border);border-radius:8px;padding:10px 12px"><div style="font-size:11px;color:var(--muted)">' + esc(c.label) + '</div><div style="font-size:20px;font-weight:700">' + c.value + '</div></div>'; }).join('');
  return _srKNoticeHtml_(d) + '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px">' + cards + '</div>' + _srKTableHtml_(d) + _srKReconHtml_(d);
}
function _srKCloseHtml_(d){
  if (!_srIsAdmin()) return '';
  var prev = (d && d.prevMonth) || '', cm = (d && d.closedMonths) || [];
  var closeDef = (d && d.canClose) ? _srKMonth_() : prev;
  return '<div class="dash-section-title" style="margin-top:22px">🔒 Chốt tháng</div>' +
    '<div style="font-size:12px;color:var(--muted);margin-bottom:8px">Làm vào <b>ngày cuối tháng</b> (hoặc mùng 1) sau khi cập nhật đủ dữ liệu: bấm <b>Chốt</b> để lưu mốc doanh thu. Đơn của tháng đã chốt bị hoàn/hủy về sau sẽ tự trừ vào tháng kế tiếp.' +
    (cm.length ? ' Đã chốt: <b>' + cm.map(esc).join(', ') + '</b>.' : ' Chưa chốt tháng nào.') + '</div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span style="font-size:12px">Chốt tháng:</span>' +
    '<input type="month" id="sr-posm-close" value="' + esc(closeDef) + '" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface)">' +
    '<button class="btn sm" onclick="_srPosMonthClose_()">🔒 Chốt tháng này làm mốc</button></div>';
}
// ═══ ĐƠN THẤT BẠI TRÊN BASE (Duyên 2026-11-29, chốt tháng): liệt kê đơn Pos đã bị LOẠI khỏi doanh thu vì đơn gốc Base Thất bại + nút xuất riêng. Chỉ Admin.
// Nguồn: GAS posBaseFailed (gas_v13.js posBaseFailed_). Chỉ LIỆT KÊ — doanh thu Pos đã không tính các đơn này nên KHÔNG trừ thêm (trừ nữa là trừ đôi). TẢI LƯỜI (báo cáo nặng): chỉ gọi khi bấm.
function _srKBFHtml_(){
  if (!_srIsAdmin()) return '';
  var b = _srState.kBF || {}, m = _srKMonth_(), d = (b.data && b.data.month === m) ? b.data : null, cell = _srKCell_, num = _srKNum_;
  var h = '<div class="dash-section-title" style="margin-top:22px">📋 Đơn thất bại trên Base</div><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px">' +
    '<button class="btn sm" onclick="_srKBFLoad_()"' + (b.loading ? ' disabled' : '') + '>' + (b.loading ? 'Đang tải…' : 'Xem tháng ' + esc(m)) + '</button>' +
    (d && d.orders.length ? '<button class="btn sm secondary" onclick="_srKBFCsv_()">⬇ Xuất riêng (CSV)</button>' : '') + '</div>';
  if (b.err) return h + '<div style="color:#dc2626;font-size:12px">' + esc(b.err) + '</div>';
  if (!d) return h;
  h += '<div style="font-size:12px;margin-bottom:8px;line-height:1.7"><b>' + d.soDon + '</b> đơn · <b>' + _srMoney(d.tongGiaTri) + '</b> đã loại khỏi doanh thu Pos (không trừ thêm).' +
    (d.phatSinhSauChot ? ' Phát sinh sau chốt ' + esc(d.closedAt) + ': <b>' + d.phatSinhSauChot.soDon + '</b> đơn · <b>' + _srMoney(d.phatSinhSauChot.tongGiaTri) + '</b>.' : '') + '</div>';
  if (!d.orders.length) return h;
  h += '<div style="overflow-x:auto"><table class="dash-table" style="width:100%;border-collapse:collapse"><thead><tr><th style="text-align:left;' + cell + '">Sale (ước tính chia đều)</th><th style="' + num + '">Đơn</th><th style="' + num + '">Giá Pos</th></tr></thead><tbody>' +
    d.bySale.map(function(r){ return '<tr><td style="' + cell + '">' + esc(r.name) + '</td><td style="' + num + '">' + r.orders + '</td><td style="' + num + '">' + _srMoney(r.giaTri) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  return h + '<div style="font-size:12px;color:var(--muted);margin-top:6px">Chi tiết từng đơn (ngày, khách, SĐT, mã đơn, ghi chú) nằm trong file xuất.</div>';
}
function _srKBFCsv_(){
  var d = (_srState.kBF || {}).data; if (!d || !d.ok) return;
  var q = function(s){ return '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"'; };
  var lines = [['Ngày', 'Khách', 'SĐT', 'Sale', 'Giá Pos', 'Mã đơn', 'Ghi chú'].map(q).join(',')];
  d.orders.forEach(function(o){ lines.push([q(o.ngay), q(o.khach), q('="' + String(o.sdt || '') + '"'), q(o.sales), o.giaPos, q(o.maDon), q(o.ghiChu)].join(',')); });
  lines.push([q('TỔNG ' + d.soDon + ' đơn'), q(''), q(''), q(''), d.tongGiaTri, q(''), q('')].join(','));
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = 'DonThatBaiBase_' + d.month + '.csv'; document.body.appendChild(a); a.click(); a.remove();
}
async function _srKBFLoad_(){
  var m = _srKMonth_(), b = _srState.kBF = { loading: true, data: null, err: '' }, wrap = _srState.kBFWrap;
  if (wrap) renderSalesReportTabK_(wrap);
  var d = await _srFetch('posBaseFailed', { month: m }, false, 180000);
  _srState.kBF = (d && d.ok) ? { data: d } : { err: 'Không tải được: ' + ((d && d.error) || _srState.lastFetchError || 'GAS chưa có action posBaseFailed — cần deploy lại GAS') };
  if (_srState.kBFWrap) renderSalesReportTabK_(_srState.kBFWrap);
}
function renderSalesReportTabK_(wrap, subTabs){
  _srState.kBFWrap = wrap;
  var m = _srKMonth_(), inp = 'padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface)';
  var d = _srState.dataK;
  var nav = '<button class="btn sm" onclick="_srKShift_(-1)" title="Tháng trước">◀</button>' +
    '<input type="month" value="' + esc(m) + '" onchange="_srKSetMonth_(this.value)" style="' + inp + '">' +
    '<button class="btn sm" onclick="_srKShift_(1)" title="Tháng sau">▶</button>';
  var desc = 'Báo cáo chốt tháng — chỉ sale phòng kinh doanh (Online, Văn phòng) và phòng Sale · chỉ doanh thu và doanh thu sau hoàn/hủy.';
  var close = _srState.loading ? '' : _srKCloseHtml_(d);
  if (typeof uiReportFrame_ !== 'function') {   // dự phòng: js/76 chưa nạp → giao diện cũ
    wrap.innerHTML = _srBarHtml_(nav + '<button class="btn sm secondary" onclick="_srKCsv_()" title="Tải bảng này (CSV)">⬇ CSV</button>') +
      '<div style="font-size:12px;color:var(--muted);margin:6px 0 10px">' + desc + '</div>' + _srKBodyHtml_(d) + close + _srKBFHtml_();
    return;
  }
  var ready = !_srState.loading && d && d.ok;
  var o = { id: 'K', desc: desc, barHtml: _srBarHtml_(nav), loading: !!_srState.loading, retry: '_srLoad()',
    error: (!_srState.loading && !ready) ? 'Không tải được: ' + ((d && d.error) || _srState.lastFetchError || 'lỗi không rõ') : '' };
  if (ready) {
    o.noticeHtml = _srKNoticeHtml_(d); o.stats = _srKStats_(d); o.tableHtml = _srKTableHtml_(d); o.afterHtml = _srKReconHtml_(d);
    o.exports = [{ label: 'Tải CSV', icon: '⬇', kind: 'excel', onclick: '_srKCsv_()' }];
  }
  wrap.innerHTML = uiReportFrame_(o) + close + _srKBFHtml_();
}
if (typeof module !== 'undefined') module.exports = { _srKBFHtml_: _srKBFHtml_, _srKBFCsv_: _srKBFCsv_, _srKBFLoad_: _srKBFLoad_, _srKBodyHtml_: _srKBodyHtml_, _srKTableHtml_: _srKTableHtml_, _srKReconHtml_: _srKReconHtml_ };

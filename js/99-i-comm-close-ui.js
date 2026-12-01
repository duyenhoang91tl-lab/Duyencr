// ═════════════════════════════════════════════════════════════════
//  7c CHỐT KỲ HOA HỒNG — tab "💵 Chốt hoa hồng" (CHỈ ADMIN). Bước 4/4.
//  Luồng: chọn THÁNG đã kết thúc → tải Báo cáo B cả tháng (không lọc sale) → _cmlLinesFromOrders_ (js/99-h, cùng luật Báo cáo E)
//  → Xem trước (commClosePreview, không ghi) → Chốt (commCloseSave, ghi sổ CommLedger). Đơn thiếu "mã bộ đếm" (cột R) KHÔNG chốt được → liệt kê riêng.
//  Gỡ = xoá file + thẻ <script> + mục 'commclose' trong js/29-sidenav.js.
// ═════════════════════════════════════════════════════════════════
var _ccl = { period: '', data: null, lines: null, missing: null, prev: null, err: '', busy: false, closed: null, nOrders: 0 };
function _cclTok(){ try { return localStorage.getItem('ome_sess_token') || ''; } catch(e){ return ''; } }
function _cclEsc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
function _cclMoney(n){ return (typeof _srMoney === 'function') ? _srMoney(n) : String(Math.round(n || 0)); }
function _cclDefaultPeriod(){ var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
function _cclRange(period){
  var m = /^(\d{4})-(\d{2})$/.exec(period); if (!m) return null;
  var last = new Date(+m[1], +m[2], 0).getDate();
  return { from: period + '-01', to: period + '-' + ('0' + last).slice(-2) };
}
function _cclIsAdmin(){ try { return !!(typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'admin'); } catch(e){ return false; } }
function _cclRender(){
  var w = document.getElementById('xt-wrap-commclose'); if (!w) return;
  if (!_cclIsAdmin()){ w.innerHTML = '<div style="padding:18px">Chỉ admin được chốt kỳ hoa hồng.</div>'; return; }
  if (!_ccl.period) _ccl.period = _cclDefaultPeriod();
  var inp = 'padding:6px 8px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--card,#fff);color:inherit', h = '';
  h += '<div style="padding:14px 18px"><div style="font-size:18px;font-weight:700;margin-bottom:4px">💵 Chốt kỳ hoa hồng</div>' +
    '<div style="font-size:12.5px;color:var(--muted);margin-bottom:10px">Kỳ = THÁNG theo ngày lên đơn. Đơn Hủy/Hoàn không có hoa hồng; đơn đã trả mà sau đó Hoàn sẽ bị TRỪ ở kỳ chốt sau (phần âm chuyển kỳ kế tiếp). Mỗi đơn chỉ trả một lần (khoá = mã bộ đếm, cột R).</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px"><input type="month" id="ccl-period" value="' + _cclEsc(_ccl.period) + '" style="' + inp + '" onchange="_cclSetPeriod(this.value)">' +
    '<button class="btn primary" onclick="_cclLoad()"' + (_ccl.busy ? ' disabled' : '') + '>① Tải đơn của tháng</button>' +
    (_ccl.lines ? '<button class="btn" onclick="_cclRun(false)"' + (_ccl.busy ? ' disabled' : '') + '>② Xem trước</button>' : '') +
    (_ccl.prev ? '<button class="btn" style="background:#15803d;color:#fff" onclick="_cclRun(true)"' + (_ccl.busy ? ' disabled' : '') + '>③ CHỐT KỲ</button>' : '') + '</div>';
  if (_ccl.busy) h += '<div style="color:var(--muted)">Đang xử lý…</div>';
  if (_ccl.err) h += '<div style="color:#b91c1c;margin-bottom:8px">' + _cclEsc(_ccl.err) + '</div>';
  if (_ccl.lines){
    var tot = 0; _ccl.lines.forEach(function(l){ tot += l.commission; });
    h += '<div style="margin-bottom:8px">Đã tải <b>' + _ccl.nOrders + '</b> đơn · <b>' + _ccl.lines.length + '</b> dòng hoa hồng (' + _cclMoney(tot) + ')' +
      (_ccl.missing && _ccl.missing.length ? ' · <span style="color:#b45309">⚠ ' + _ccl.missing.length + ' dòng thiếu mã bộ đếm/ngày — KHÔNG chốt được (' + _cclMoney(_ccl.missing.reduce(function(s, x){ return s + x.commission; }, 0)) + ')</span>' : '') + '</div>';
    if (_ccl.missing && _ccl.missing.length){
      h += '<details style="margin-bottom:10px"><summary style="cursor:pointer">Xem đơn thiếu mã bộ đếm</summary><table class="tbl" style="font-size:12px;margin-top:6px"><tr><th>Dòng Pos</th><th>Ngày</th><th>Khách</th><th>Sale</th><th>Hoa hồng</th></tr>' +
        _ccl.missing.slice(0, 200).map(function(x){ return '<tr><td>' + _cclEsc(x.posRow) + '</td><td>' + _cclEsc(x.ngay) + '</td><td>' + _cclEsc(x.khach) + '</td><td>' + _cclEsc(x.sale) + '</td><td style="text-align:right">' + _cclMoney(x.commission) + '</td></tr>'; }).join('') + '</table></details>';
    }
  }
  if (_ccl.prev){
    var p = _ccl.prev, names = Object.keys(p.settle.sales).sort(), t = p.settle.totals;
    h += '<div style="font-weight:600;margin:6px 0">' + (p.saved ? '✅ ĐÃ CHỐT kỳ ' : 'Xem trước kỳ ') + _cclEsc(p.settle.period) + (p.prevPeriod ? ' (nhận chuyển từ kỳ ' + _cclEsc(p.prevPeriod) + ')' : '') + '</div>' +
      '<table class="tbl" style="font-size:12.5px"><tr><th>Sale</th><th>Hoa hồng kỳ</th><th>Trừ đơn hoàn</th><th>Chuyển từ kỳ trước</th><th>Thực trả</th><th>Chuyển kỳ sau</th></tr>' +
      names.map(function(n){ var s = p.settle.sales[n]; return '<tr><td>' + _cclEsc(n) + '</td><td style="text-align:right">' + _cclMoney(s.commission) + '</td><td style="text-align:right">' + _cclMoney(s.clawback) + '</td><td style="text-align:right">' + _cclMoney(s.carryIn) + '</td><td style="text-align:right"><b>' + _cclMoney(s.payable) + '</b></td><td style="text-align:right">' + _cclMoney(s.carryOut) + '</td></tr>'; }).join('') +
      '<tr style="font-weight:700;border-top:2px solid var(--border)"><td>Tổng</td><td style="text-align:right">' + _cclMoney(t.commission) + '</td><td style="text-align:right">' + _cclMoney(t.clawback) + '</td><td></td><td style="text-align:right">' + _cclMoney(t.payable) + '</td><td style="text-align:right">' + _cclMoney(t.carryOut) + '</td></tr></table>' +
      '<div style="font-size:12px;color:var(--muted);margin-top:4px">' + p.rows + ' dòng sổ' + (p.dup ? ' · bỏ ' + p.dup + ' dòng trùng' : '') + (p.refundNow ? ' · ' + p.refundNow + ' đơn nay Hủy/Hoàn' : '') + '</div>';
  }
  h += '<div style="margin-top:16px;font-weight:600">Các kỳ đã chốt</div>' + (_ccl.closed && _ccl.closed.length ?
    '<table class="tbl" style="font-size:12.5px"><tr><th>Kỳ</th><th>Chốt lúc</th><th>Bởi</th><th>Thực trả</th><th>Trừ hoàn</th></tr>' + _ccl.closed.slice().reverse().map(function(c){ return '<tr><td>' + _cclEsc(c.period) + '</td><td>' + _cclEsc(c.closedAt) + '</td><td>' + _cclEsc(c.closedBy) + '</td><td style="text-align:right">' + _cclMoney((c.totals || {}).payable) + '</td><td style="text-align:right">' + _cclMoney((c.totals || {}).clawback) + '</td></tr>'; }).join('') + '</table>' : '<div style="color:var(--muted);font-size:12.5px">Chưa có kỳ nào.</div>');
  w.innerHTML = h + '</div>';
}
function _cclSetPeriod(v){ _ccl.period = v; _ccl.lines = null; _ccl.missing = null; _ccl.prev = null; _ccl.err = ''; _cclRender(); }
async function _cclLoadClosed(){
  try {
    var r = await fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=commCloseState&token=' + encodeURIComponent(_cclTok()), { redirect:'follow' }), d = await r.json();
    if (d && d.ok) _ccl.closed = d.closed; else if (d && d.error) _ccl.err = d.error;
  } catch(e){ _ccl.err = 'Lỗi kết nối: ' + (e && e.message || e); }
}
async function _cclLoad(){
  var rg = _cclRange(_ccl.period); if (!rg){ toast('Chọn tháng'); return; }
  _ccl.busy = true; _ccl.err = ''; _ccl.prev = null; _cclRender();
  try {
    var d = await _srFetch('salesReportB', { dateFrom: rg.from, dateTo: rg.to, sale: '', fresh: '1' }, false);
    if (!d || !d.orders){ _ccl.err = _srState.lastFetchError || 'Không tải được đơn của tháng.'; _ccl.lines = null; }
    else {
      var orders = d.orders.map(function(o){ return Object.assign({}, o, { saleBan: (o.saleBanValid !== undefined ? o.saleBanValid : o.theSale), giaTriDon: o.giaTriSauGiam, ngayTao: o.ngayTaoDon }); });
      var res = _cmlLinesFromOrders_(orders); _ccl.lines = res.lines; _ccl.missing = res.missing; _ccl.nOrders = orders.length;
    }
  } catch(e){ _ccl.err = 'Lỗi: ' + (e && e.message || e); }
  _ccl.busy = false; _cclRender();
}
async function _cclRun(save){
  if (!_ccl.lines) return;
  if (save && !confirm('CHỐT kỳ ' + _ccl.period + '?\nSau khi chốt không chốt lại được; các đơn đã trả sẽ không trả lần nữa.' + (_ccl.missing && _ccl.missing.length ? '\n\n⚠ ' + _ccl.missing.length + ' dòng thiếu mã bộ đếm sẽ KHÔNG được trả trong kỳ này.' : ''))) return;
  _ccl.busy = true; _ccl.err = ''; _cclRender();
  try {
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action: save ? 'commCloseSave' : 'commClosePreview', token: _cclTok(), period: _ccl.period, lines: _ccl.lines }) }), j = await r.json();
    if (!j || !j.ok) _ccl.err = (j && j.error) || 'Không xử lý được (GAS chưa deploy bản mới?)';
    else { _ccl.prev = { settle: j.settle, rows: j.rows, dup: j.dup, refundNow: j.refundNow, prevPeriod: j.prevPeriod, saved: !!j.saved }; if (j.saved){ toast('✓ Đã chốt kỳ ' + _ccl.period); await _cclLoadClosed(); } }
  } catch(e){ _ccl.err = 'Lỗi kết nối: ' + (e && e.message || e); }
  _ccl.busy = false; _cclRender();
}
if (typeof registerExtraTab === 'function') registerExtraTab('commclose', '💵 Chốt hoa hồng', function(){ _cclRender(); _cclLoadClosed().then(_cclRender); });

// ═══════════════════════════════════════════════════════════════════════════
//  BÁO CÁO B — MỤC 16 "PHÒNG KD 1 / KD 2 THEO KÊNH" (Duyên chốt 2026-12-20 là mục 15; 21/12 thêm mục 14 = DS sale theo Boss, toàn công ty = 15 → mục này thành 16): xem các kênh chạy ra sao.
//  Doanh thu mỗi đơn thuộc về CHỦ CỦA PAGE bán (cấu hình ở mục 10, js/99-q-b-boss.js):
//    · sale phòng KD chạy page Boss → doanh thu tính cho BOSS (không tính vào kênh công ty);
//    · sale kênh Boss bán page công ty → doanh thu tính cho PAGE CÔNG TY (không tính vào Boss);
//    · cột "Tổng" của từng sale / phòng vẫn HIỆN HẾT (mọi page) — đó là doanh thu của người quản lý, giống mục 3.1.
//  Hàm tính THUẦN (test: tools/test-b-kd-channel.js). Cần js/99-q-b-boss.js (_bbOwnerOfPage_, _bbPageKey_, _bbCfg_) + js/11 (_srOrderShares_, _srTeamFold_).
// ═══════════════════════════════════════════════════════════════════════════
var _BK_OWNERS_ = ['company', 'tam', 'hung', 'huy', 'xoan', ''];
function _bkOwnerLabel_(o){ return o === '' ? 'Page chưa gán' : (typeof _bbLabelOf_ === 'function' ? _bbLabelOf_(o) : o); }
function _bkZero_(){ var o = {}; _BK_OWNERS_.forEach(function(k){ o[k] = 0; }); return o; }
// deptSets: [{ key, label, set }] (set = tên đã bỏ dấu của thành viên phòng). Trả { owners, depts }.
function _bkCalc_(d, cfg, deptSets){
  var all = {}; _BK_OWNERS_.forEach(function(k){ all[k] = { orders: 0, giaTri: 0, cod: 0 }; });
  var depts = (deptSets || []).map(function(ds){ return { key: ds.key, label: ds.label, set: ds.set || {}, rows: {}, pages: {}, orders: 0, giaTri: 0, byOwner: _bkZero_(), ordersByOwner: _bkZero_() }; });
  ((d && d.orders) || []).forEach(function(o){
    var ow = _bbOwnerOfPage_(o && o.nguonDon, cfg) || '', sh = _srOrderShares_(o, 'adj'), pk = _bbPageKey_(o && o.nguonDon) || '(chưa có nguồn)', any = false;
    sh.forEach(function(x){ any = true; all[ow].giaTri += Number(x.giaTri) || 0; all[ow].cod += Number(x.cod) || 0; });
    if (any) all[ow].orders++;
    depts.forEach(function(dp){
      var inD = false;
      sh.forEach(function(x){
        var k = _srTeamFold_(x.name), g = Number(x.giaTri) || 0; if (!dp.set[k]) return;
        inD = true;
        var r = dp.rows[k] || (dp.rows[k] = { name: x.name, orders: 0, giaTri: 0, by: _bkZero_() });
        r.orders++; r.giaTri += g; r.by[ow] += g; dp.giaTri += g; dp.byOwner[ow] += g;
        var pg = dp.pages[pk] || (dp.pages[pk] = { label: String((o && o.nguonDon) || pk), owner: ow, orders: 0, giaTri: 0, _last: null });
        pg.giaTri += g;
        if (pg._last !== o){ pg._last = o; pg.orders++; }   // 1 đơn chỉ đếm 1 lần cho page dù nhiều sale cùng phòng chia
      });
      if (inD){ dp.orders++; dp.ordersByOwner[ow]++; }
    });
  });
  depts.forEach(function(dp){
    dp.rowList = Object.keys(dp.rows).map(function(k){ return dp.rows[k]; }).sort(function(a, b){ return b.giaTri - a.giaTri; });
    dp.pageList = Object.keys(dp.pages).map(function(k){ var p = dp.pages[k]; delete p._last; return p; }).sort(function(a, b){ return b.giaTri - a.giaTri; });
    dp.rows = undefined; dp.pages = undefined;
  });
  return { owners: all, depts: depts };
}
function _bkM_(n){ return typeof _srMoney === 'function' ? _srMoney(n) : String(Math.round(n || 0)); }
function _bkF_(n){ return typeof fmt === 'function' ? fmt(n) : String(n || 0); }
function _bkE_(s){ return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function _bkCard_(v, l, c){ return '<div class="kpi-card" style="border:1.5px solid ' + c + '"><div class="kpi-val" style="color:' + c + '">' + v + '</div><div class="kpi-label"><b>' + l + '</b></div></div>'; }
function _bkDeptHtml_(dp){
  var h = '<div style="font-weight:700;font-size:14px;color:#6d28d9;margin:16px 0 6px">' + _bkE_(dp.label) + '</div>';
  if (!dp.rowList.length) return h + '<div class="sr-empty sr-empty-lg">Chưa có ai trong phòng này có đơn trong bộ lọc (hoặc chưa có team "KD 1"/"KD 2" trong Quản lý Team).</div>';
  var bossGt = dp.byOwner.tam + dp.byOwner.hung + dp.byOwner.huy + dp.byOwner.xoan;
  h += '<div class="kpi-grid" style="margin-bottom:10px">' + _bkCard_(_bkM_(dp.giaTri), 'Tổng doanh thu (hiện hết)', '#6d28d9') + _bkCard_(_bkM_(dp.byOwner.company), 'Trên kênh công ty', '#0e7490') +
    _bkCard_(_bkM_(bossGt), 'Chạy kênh Boss (tính cho Boss)', '#9333ea') + _bkCard_(_bkM_(dp.byOwner['']), 'Page chưa gán', '#64748b') + '</div>';
  var cols = _BK_OWNERS_.map(function(k){ return '<th class="r">' + _bkE_(k === 'company' ? 'Kênh công ty' : (k === '' ? 'Page chưa gán' : _bkOwnerLabel_(k))) + '</th>'; }).join('');
  h += '<div style="overflow-x:auto"><table class="dash-table"><thead><tr><th>Sale</th><th class="r">Số đơn</th><th class="r">Tổng (hiện hết)</th>' + cols + '</tr></thead><tbody>';
  dp.rowList.forEach(function(r){
    h += '<tr><td>' + _bkE_(typeof _staffShort_ === 'function' ? _staffShort_(r.name) : r.name) + '</td><td class="r">' + _bkF_(r.orders) + '</td><td class="r"><b>' + _bkM_(r.giaTri) + '</b></td>' + _BK_OWNERS_.map(function(k){ return '<td class="r">' + _bkM_(r.by[k]) + '</td>'; }).join('') + '</tr>';
  });
  var tot = ['Tổng (' + dp.rowList.length + ' người)', _bkF_(dp.orders), _bkM_(dp.giaTri)].concat(_BK_OWNERS_.map(function(k){ return _bkM_(dp.byOwner[k]); }));
  h += (typeof _srTotalRowHtml_ === 'function' ? _srTotalRowHtml_(tot) : '') + '</tbody></table></div>';
  h += '<div class="dash-section-title" style="margin-top:10px">Theo page — phần của ' + _bkE_(dp.label) + '</div><table class="dash-table"><thead><tr><th>Page / Nguồn đơn</th><th>Chủ page</th><th class="r">Số đơn</th><th class="r">Doanh thu</th></tr></thead><tbody>';
  dp.pageList.forEach(function(p){ h += '<tr><td>' + _bkE_(p.label) + '</td><td>' + _bkE_(_bkOwnerLabel_(p.owner)) + '</td><td class="r">' + _bkF_(p.orders) + '</td><td class="r">' + _bkM_(p.giaTri) + '</td></tr>'; });
  return h + '</tbody></table>';
}
function _bkSectionHtml_(d, deptSets){
  var cfg = (typeof _bbCfg_ === 'function') ? _bbCfg_() : { pages: {}, staff: {} };
  var R = _bkCalc_(d, cfg, deptSets);
  var h = '<div class="sr-sub" style="margin-bottom:8px">Quy tắc: doanh thu đơn thuộc về <b>chủ của page bán</b> (cài ở mục 10). Sale công ty chạy page Boss → tính cho Boss; sale kênh Boss bán page công ty → tính cho page công ty. Cột "Tổng" vẫn hiện hết mọi page.</div>';
  h += '<div class="dash-section-title">Doanh thu theo chủ kênh <span class="sr-sub">(mọi sale bán trên page đó)</span></div><table class="dash-table"><thead><tr><th>Kênh</th><th class="r">Số đơn</th><th class="r">Doanh thu</th><th class="r">COD</th></tr></thead><tbody>';
  _BK_OWNERS_.forEach(function(k){ var a = R.owners[k]; h += '<tr><td>' + _bkE_(k === 'company' ? 'Kênh công ty (page công ty)' : _bkOwnerLabel_(k)) + '</td><td class="r">' + _bkF_(a.orders) + '</td><td class="r">' + _bkM_(a.giaTri) + '</td><td class="r">' + _bkM_(a.cod) + '</td></tr>'; });
  h += '</tbody></table>';
  R.depts.forEach(function(dp){ h += _bkDeptHtml_(dp); });
  return h;
}

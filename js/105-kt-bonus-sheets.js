// ═══════════════════════════════════════════════════════════════════════════════════════════════
//  FILE THƯỞNG ONLINE / OFFLINE CHI TIẾT THEO CHƯƠNG TRÌNH THƯỞNG (Duyên 02/12/2026, đi kèm đối soát kế toán). THUẦN: chỉ dựng mảng-của-mảng.
//  Đầu vào x = kết quả _srGBuildExport_(d) của Báo cáo G (js/12) — CHÍNH engine thưởng đang chạy ở web (_computeBonusData_ + BONUS_PROGRAMS ở "🏆 Chương trình thưởng"),
//  nên số thưởng khớp 100% màn Báo cáo G. Ở đây chỉ TÁCH theo "Loại Sale" (cột C của sheet chi tiết): Online / Offline / Thử việc.
//  Chỉ Sale đội Online + Offline + Thử việc có thưởng (G đã lọc _srGEligible_), nên file này tự nằm trong phạm vi đội sale.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
var KT_BONUS_COL_ = { loai: 2, program: 7, amount: 10 };   // vị trí cột trong x.detail (xem _srGBuildExport_)
var KT_BONUS_GROUPS_ = [{ id: 'Online', sheet: 'Thưởng Online' }, { id: 'Offline', sheet: 'Thưởng Offline' }, { id: 'Thử việc', sheet: 'Thưởng Thử việc (offline)' }];

function _ktbCol_(i){ var s = ''; i = i + 1; while (i > 0){ var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function _ktbNum_(v){ var n = Number(v); return isFinite(n) ? n : 0; }

function ktBonusSheets_(x, info){
  info = info || {};
  var head = x.detail[0], det = x.detail.slice(1), C = KT_BONUS_COL_, items = [];
  var loaiOf = function(r){ return String(r[C.loai] || ''); };
  var known = {}; KT_BONUS_GROUPS_.forEach(function(g){ known[g.id] = 1; });
  var other = det.filter(function(r){ return !known[loaiOf(r)]; });

  // Từng sheet chi tiết: các lượt thưởng của loại đó + dòng TỔNG (công thức SUM cột Tiền thưởng)
  var groupDet = {};
  KT_BONUS_GROUPS_.forEach(function(g){
    var rows = det.filter(function(r){ return loaiOf(r) === g.id; });
    groupDet[g.id] = rows;
    var out = [['CHI TIẾT THƯỞNG — ' + g.id.toUpperCase() + ' (theo chương trình thưởng đã cài)'], ['Kỳ', (info.dateFrom || '') + ' → ' + (info.dateTo || '') + ' · theo ngày lên đơn trên Base'], [], head];
    var first = out.length + 1;
    rows.forEach(function(r){ out.push(r.slice()); });
    if (rows.length){
      var tot = head.map(function(_, i){ return i === 0 ? 'TỔNG' : ''; }), last = out.length, col = _ktbCol_(C.amount);
      tot[C.amount] = { t: 'n', v: Math.round(rows.reduce(function(a, r){ return a + _ktbNum_(r[C.amount]); }, 0)), f: 'SUM(' + col + first + ':' + col + last + ')' };
      out.push(tot);
    } else out.push(['(không có lượt thưởng nào của nhóm này trong kỳ)']);
    items.push({ name: g.sheet, rows: out, mode: 'num', widths: [11, 20, 12, 14, 16, 10, 16, 36, 50, 30, 14, 16, 10, 16] });
  });
  if (other.length){
    var oo = [['Lượt thưởng của Sale CHƯA PHÂN LOẠI Online/Offline'], [], head].concat(other);
    items.push({ name: 'Thưởng chưa phân loại', rows: oo, mode: 'num', widths: [11, 20, 12, 14, 16, 10, 16, 36, 50, 30, 14, 16, 10, 16] });
  }

  // Tổng hợp: số theo loại + từng Sale (lấy từ x.summary: kể cả Sale 0 thưởng)
  var sum = [['THƯỞNG SALE ONLINE / OFFLINE — TỔNG HỢP'], ['Kỳ', (info.dateFrom || '') + ' → ' + (info.dateTo || '') + ' · tính theo đơn gốc, ngày lên đơn trên Base'], ['Xuất lúc', info.at || ''], ['Người xuất', info.user || ''],
    ['Nguồn', 'Báo cáo G của CRM (đúng chương trình thưởng cài ở "🏆 Chương trình thưởng")'], ['Số đơn Pos dùng để tính', info.orderCount != null ? info.orderCount : (x.orders.length - 1)], [],
    ['Loại Sale', 'Số Sale', 'Số lượt thưởng', 'Tổng thưởng (đ)']];
  var sRows = x.summary.slice(1).filter(function(r){ return r[1] && !/TỔNG/.test(String(r[0])); });
  var byLoai = {};
  sRows.forEach(function(r){ var l = String(r[2] || 'Chưa phân loại'); var o = byLoai[l] || (byLoai[l] = { sales: {}, n: 0, tot: 0 }); o.sales[r[1]] = 1; o.n += _ktbNum_(r[4]); o.tot += _ktbNum_(r[5]); });
  var order = ['Online', 'Offline', 'Thử việc'].concat(Object.keys(byLoai).filter(function(l){ return !known[l]; }));
  var s0 = sum.length + 1;
  order.forEach(function(l){ var o = byLoai[l] || { sales: {}, n: 0, tot: 0 }; sum.push([l, Object.keys(o.sales).length, o.n, Math.round(o.tot)]); });
  var s1 = sum.length;
  sum.push(['TỔNG', { t: 'n', v: sum.slice(s0 - 1).reduce(function(a, r){ return a + _ktbNum_(r[1]); }, 0), f: 'SUM(B' + s0 + ':B' + s1 + ')' },
    { t: 'n', v: sum.slice(s0 - 1).reduce(function(a, r){ return a + _ktbNum_(r[2]); }, 0), f: 'SUM(C' + s0 + ':C' + s1 + ')' },
    { t: 'n', v: sum.slice(s0 - 1).reduce(function(a, r){ return a + _ktbNum_(r[3]); }, 0), f: 'SUM(D' + s0 + ':D' + s1 + ')' }]);
  sum.push([], ['TỪNG SALE'], ['Loại Sale', 'Sale', 'Số lượt thưởng', 'Tổng thưởng (đ)']);
  var p0 = sum.length + 1;
  order.forEach(function(l){
    sRows.filter(function(r){ return String(r[2] || 'Chưa phân loại') === l; }).sort(function(a, b){ return _ktbNum_(b[5]) - _ktbNum_(a[5]); })
      .forEach(function(r){ sum.push([l, r[1], _ktbNum_(r[4]), Math.round(_ktbNum_(r[5]))]); });
  });
  var p1 = sum.length;
  if (p1 >= p0) sum.push(['TỔNG', '', { t: 'n', v: sum.slice(p0 - 1).reduce(function(a, r){ return a + _ktbNum_(r[2]); }, 0), f: 'SUM(C' + p0 + ':C' + p1 + ')' }, { t: 'n', v: sum.slice(p0 - 1).reduce(function(a, r){ return a + _ktbNum_(r[3]); }, 0), f: 'SUM(D' + p0 + ':D' + p1 + ')' }]);
  items.unshift({ name: 'Thưởng - Tổng hợp', rows: sum, mode: 'num', widths: [16, 26, 16, 18] });

  // Theo chương trình × loại Sale
  var progs = {}, pOrder = [];
  det.forEach(function(r){ var p = String(r[C.program] || ''); var o = progs[p]; if (!o){ o = progs[p] = {}; pOrder.push(p); } var l = known[loaiOf(r)] ? loaiOf(r) : 'Khác'; var c = o[l] || (o[l] = { n: 0, t: 0 }); c.n++; c.t += _ktbNum_(r[C.amount]); });
  pOrder.sort(function(a, b){ var ta = 0, tb = 0; Object.keys(progs[a]).forEach(function(l){ ta += progs[a][l].t; }); Object.keys(progs[b]).forEach(function(l){ tb += progs[b][l].t; }); return tb - ta; });
  var pr = [['THƯỞNG THEO CHƯƠNG TRÌNH — Online / Offline / Thử việc'], [], ['Chương trình', 'Online: lượt', 'Online: tiền', 'Offline: lượt', 'Offline: tiền', 'Thử việc: lượt', 'Thử việc: tiền', 'Tổng lượt', 'Tổng tiền (đ)']];
  var q0 = pr.length + 1;
  pOrder.forEach(function(p, i){
    var o = progs[p], g = function(l, f){ return o[l] ? (f === 'n' ? o[l].n : Math.round(o[l].t)) : 0; }, r = q0 + i;
    var all = ['Online', 'Offline', 'Thử việc', 'Khác'].reduce(function(a, l){ return { n: a.n + (o[l] ? o[l].n : 0), t: a.t + (o[l] ? o[l].t : 0) }; }, { n: 0, t: 0 });
    pr.push([p, g('Online', 'n'), g('Online', 't'), g('Offline', 'n'), g('Offline', 't'), g('Thử việc', 'n'), g('Thử việc', 't'),
      { t: 'n', v: all.n, f: 'B' + r + '+D' + r + '+F' + r + (o['Khác'] ? '+' + o['Khác'].n : '') }, { t: 'n', v: Math.round(all.t), f: 'C' + r + '+E' + r + '+G' + r + (o['Khác'] ? '+' + Math.round(o['Khác'].t) : '') }]);
  });
  if (pOrder.length){
    var q1 = pr.length, tt = ['TỔNG'];
    for (var ci = 1; ci <= 8; ci++){ var cl = _ktbCol_(ci); tt.push({ t: 'n', v: pr.slice(q0 - 1).reduce(function(a, r){ var c = r[ci]; return a + _ktbNum_(c && typeof c === 'object' ? c.v : c); }, 0), f: 'SUM(' + cl + q0 + ':' + cl + q1 + ')' }); }
    pr.push(tt);
  } else pr.push(['(chưa có lượt thưởng nào trong kỳ)']);
  items.splice(1, 0, { name: 'Theo chương trình', rows: pr, mode: 'num', widths: [40, 12, 16, 12, 16, 14, 16, 12, 18] });

  items.push({ name: 'Đơn Pos tính thưởng', rows: x.orders, mode: 'num', widths: [12, 30, 24, 28, 40, 16, 14, 18, 14] });
  return items;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { ktBonusSheets_: ktBonusSheets_ };

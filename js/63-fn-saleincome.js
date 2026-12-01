// ── THU NHẬP TỪNG SALE (Báo cáo E, mục "Tổng hợp") — Duyên yêu cầu 2026-11-03 ──
// Gộp cho MỖI Sale: hoa hồng theo mức đơn (≥/<ngưỡng) + hoa hồng kênh/nguồn/Facebook (% riêng) + hoa hồng từ đơn chia với
// CỬA HÀNG (Báo cáo L) + thưởng thử việc + thưởng chính thức (chương trình thưởng). KHÔNG tính thưởng/phạt đội (js/60-team-bonus).
// Hàm THUẦN (không đụng DOM) để test bằng Node: tools/test-sale-income.js. Dùng lại đúng _computeCommissionData_ / _computeBonusData_
// (không viết lại cách tính). Đơn chia cửa hàng: doanh thu chia (credits, đã trừ đơn Trùng) × % theo mức đơn GỐC của người đó.
function _incomeIsTrialProgram_(name) {
  var p = (typeof BONUS_PROGRAMS !== 'undefined' ? BONUS_PROGRAMS : []).filter(function (x) { return x && x.name === name; })[0];
  return !!(p && p.probationDay && p.probationDay.enabled);
}
function _computeSaleIncome_(orders, storeData) {
  var by = {};
  function ens(name) {
    return by[name] || (by[name] = { name: name, channel: _saleChannelOf_(name), tier: 0, channelComm: 0, store: 0, trial: 0, official: 0, total: 0, lines: [] });
  }
  function add(r, kind, line) {
    line.kind = kind; r.lines.push(line);
    r[kind] += line.amount;
  }
  var c = _computeCommissionData_(orders || []);
  c.bySale.forEach(function (s) {
    var r = ens(s.name), srcs = s.sourceBreakdown || {};
    Object.keys(srcs).forEach(function (k) {
      var b = srcs[k];
      if (b.nAbove) add(r, 'tier', { group: 'Hoa hồng theo mức đơn', source: k, bucket: '≥' + _commThrLabel_(), orders: b.nAbove, revenue: b.revAbove, rate: s.rateAbove15, amount: b.revAbove * s.rateAbove15 / 100, ref: s.sourceAbove15 });
      if (b.nBelow) add(r, 'tier', { group: 'Hoa hồng theo mức đơn', source: k, bucket: '<' + _commThrLabel_(), orders: b.nBelow, revenue: b.revBelow, rate: s.rateBelow15, amount: b.revBelow * s.rateBelow15 / 100, ref: s.sourceBelow15 });
    });
    Object.keys(s.channelBreakdown || {}).forEach(function (k) {
      var cb = s.channelBreakdown[k];
      add(r, 'channelComm', { group: 'Hoa hồng kênh/nguồn % riêng', source: k, bucket: '', orders: 0, revenue: cb.revenue, rate: cb.rate, amount: cb.revenue * cb.rate / 100, ref: 'Cài ở Cài đặt % theo kênh' });
    });
  });
  // Hoa hồng từ đơn chia với cửa hàng (Báo cáo L): chỉ dòng khách ĐÃ đến, đơn không phải hoàn, phần chia không bị đánh dấu Trùng
  ((storeData && storeData.rows) || []).forEach(function (row) {
    if (row.koDen) return;
    (row.orders || []).forEach(function (o) {
      if (o.excluded) return;
      (o.credits || []).forEach(function (cr) {
        if (cr.dup || !(Number(cr.amount) > 0)) return;
        var rate = _resolveCommissionRate_(cr.sale), above = Number(o.giaTri) >= COMMISSION_THRESHOLD, pct = above ? rate.above15 : rate.below15;
        add(ens(cr.sale), 'store', { group: 'Hoa hồng đơn chia với cửa hàng', source: 'Khách qua cửa hàng', bucket: (above ? '≥' : '<') + _commThrLabel_(), orders: 1, revenue: Number(cr.amount) || 0, rate: pct,
          amount: (Number(cr.amount) || 0) * pct / 100, date: o.ymd || o.ngay || '', ref: [row.tenKh, _srStorePhonesText_(row), o.nguonDon, 'Pos dòng ' + o.posRow].filter(Boolean).join(' · ') });
      });
    });
  });
  // Thưởng từ chương trình (thử việc / chính thức tách theo chương trình có bật "ngày thứ mấy kể từ ngày bắt đầu")
  var bn = _computeBonusData_(orders || []);
  (bn.bySale || []).forEach(function (s) {
    var r = ens(s.name);
    (s.items || []).forEach(function (it) {
      var trial = _incomeIsTrialProgram_(it.program);
      add(r, trial ? 'trial' : 'official', { group: trial ? 'Thưởng thử việc' : 'Thưởng chính thức', source: it.program, bucket: it.scope || '', orders: 0, revenue: 0, rate: 0, amount: Number(it.amount) || 0,
        date: it.date || '', ref: String(it.detail || '').replace(/<[^>]*>/g, '') + (it.maDonPos ? ' · ' + String(it.maDonPos).split('\n')[0] : '') });
    });
  });
  var rows = Object.keys(by).filter(function (n) { return n !== '(chưa gán sale)'; }).map(function (n) {
    var r = by[n];
    ['tier', 'channelComm', 'store', 'trial', 'official'].forEach(function (k) { r[k] = Math.round(r[k]); });
    r.total = r.tier + r.channelComm + r.store + r.trial + r.official;
    r.lines.forEach(function (l) { l.amount = Math.round(l.amount); l.revenue = Math.round(l.revenue); });
    return r;
  }).sort(function (a, b) { return b.total - a.total; });
  var tot = { tier: 0, channelComm: 0, store: 0, trial: 0, official: 0, total: 0 };
  rows.forEach(function (r) { Object.keys(tot).forEach(function (k) { tot[k] += r[k]; }); });
  return { rows: rows, totals: tot };
}

// ── Giao diện mục "Thu nhập từng Sale" của Báo cáo E ──
var _INCOME_GROUPS_ = [['tier', 'Hoa hồng theo mức đơn (theo nguồn đơn)'], ['channelComm', 'Hoa hồng kênh/nguồn % riêng (Facebook, Nguồn…)'], ['store', 'Hoa hồng đơn chia với cửa hàng'], ['trial', 'Thưởng thử việc'], ['official', 'Thưởng chính thức']];
function _srIncomeLinesHtml_(r) {
  var h = '<table class="dash-table" style="margin:0"><thead><tr><th>Nguồn / chương trình</th><th>Mức / phạm vi</th><th style="text-align:right">Số đơn</th><th style="text-align:right">Doanh thu tính</th><th style="text-align:right">%</th><th style="text-align:right">Tiền</th><th>Ngày · ghi chú</th></tr></thead><tbody>';
  _INCOME_GROUPS_.forEach(function (g) {
    var ls = r.lines.filter(function (l) { return l.kind === g[0]; });
    if (!ls.length) return;
    ls.sort(function (a, b) { return (a.date || '').localeCompare(b.date || '') || b.amount - a.amount; });
    h += '<tr style="background:var(--surface);font-weight:700"><td colspan="5">' + esc(g[1]) + '</td><td style="text-align:right">' + _srMoney(r[g[0]]) + '</td><td></td></tr>';
    ls.forEach(function (l) {
      h += '<tr><td>' + esc(l.source) + '</td><td>' + esc(l.bucket) + '</td><td style="text-align:right">' + (l.orders ? fmt(l.orders) : '') + '</td><td style="text-align:right">' + (l.revenue ? _srMoney(l.revenue) : '') + '</td><td style="text-align:right">' + (l.rate ? l.rate + '%' : '') + '</td><td style="text-align:right">' + _srMoney(l.amount) +
        '</td><td style="font-size:11px;color:var(--muted)">' + esc([l.date, l.ref].filter(Boolean).join(' · ')) + '</td></tr>';
    });
  });
  return h + '</tbody></table>';
}
function _srIncomeSectionHtml_(d) {
  var inc = _computeSaleIncome_(d.orders || [], _srState.dataEStore), q = String(_srState.eSaleSearch || '').toLowerCase();
  var rows = inc.rows.filter(function (r) { return !q || r.name.toLowerCase().indexOf(q) !== -1; }), T = inc.totals;
  var h = '<div class="dash-section-title" style="margin-top:6px">Thu nhập từng Sale — hoa hồng + thưởng <span style="font-weight:400;color:var(--muted);font-size:11px">(không gồm thưởng/phạt đội ở Quản lý Team)</span></div>';
  if (!_srState.dataEStore) h += '<div style="background:#fff7ed;border:1px solid #fdba74;color:#9a3412;border-radius:8px;padding:8px 12px;margin-bottom:8px;font-size:12px">⚠ Chưa tải được dữ liệu đơn chia với cửa hàng' + (_srState.dataEStoreErr ? ' (' + esc(_srState.dataEStoreErr) + ')' : '') + ' — cột "Đơn chia cửa hàng" đang là 0.</div>';
  h += '<div style="margin-bottom:6px"><button class="btn sm" onclick="_srIncomeExportXlsx()">⬇ Xuất Excel (tổng hợp + chi tiết từng nguồn)</button></div>';
  h += '<table class="dash-table"><thead><tr><th>Sale</th><th style="text-align:right">Hoa hồng mức đơn</th><th style="text-align:right">Kênh/nguồn %</th><th style="text-align:right">Đơn chia cửa hàng</th><th style="text-align:right">Thưởng thử việc</th><th style="text-align:right">Thưởng chính thức</th><th style="text-align:right"><b>Tổng nhận</b></th><th></th></tr></thead><tbody>';
  rows.forEach(function (r, i) {
    var rid = 'in_' + i, open = _srState.incomeOpen === rid, chn = r.channel === 'online' ? 'Online' : (r.channel === 'probation' ? 'Thử việc' : (r.channel === 'offline' ? 'Offline' : ''));
    h += '<tr><td>' + esc(r.name) + (chn ? ' <span style="font-size:10px;color:var(--muted)">(' + chn + ')</span>' : '') + '</td>' +
      [r.tier, r.channelComm, r.store, r.trial, r.official].map(function (v) { return '<td style="text-align:right">' + (v ? _srMoney(v) : '—') + '</td>'; }).join('') +
      '<td style="text-align:right"><b>' + _srMoney(r.total) + '</b></td><td><button class="btn sm" onclick="_srState.incomeOpen=' + (open ? "''" : "'" + rid + "'") + ';renderSalesReportTab()">' + (open ? 'Ẩn' : 'Chi tiết') + '</button></td></tr>';
    if (open) h += '<tr><td colspan="8" style="background:var(--surface2);padding:8px 14px">' + _srIncomeLinesHtml_(r) + '</td></tr>';
  });
  if (!rows.length) h += '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:14px">Không có dữ liệu</td></tr>';
  else h += _srTotalRowHtml_(['Tổng', _srMoney(T.tier), _srMoney(T.channelComm), _srMoney(T.store), _srMoney(T.trial), _srMoney(T.official), '<b>' + _srMoney(T.total) + '</b>', '']);
  return h + '</tbody></table><div class="guide-text" style="font-size:11px;color:var(--muted);margin:6px 0 16px">Đơn chia cửa hàng = doanh thu chia ở Báo cáo L (bỏ đơn Trùng/chưa đến/hoàn) × % theo mức đơn của người đó. Bấm "Chi tiết" để xem nhận từ nguồn nào.</div>';
}

// ── Xuất Excel: sheet "Tong hop" (mỗi Sale 1 dòng) + "Chi tiet" (từng nguồn/chương trình/đơn chia cửa hàng) — để kế toán/Sale đối chiếu ──
function _incomeExportRows_(inc) {
  var sum = [['Sale', 'Kênh', 'Hoa hồng theo mức đơn', 'Hoa hồng kênh/nguồn % riêng', 'Hoa hồng đơn chia cửa hàng', 'Thưởng thử việc', 'Thưởng chính thức', 'TỔNG NHẬN']];
  var det = [['Sale', 'Nhóm', 'Nguồn / chương trình', 'Mức / phạm vi', 'Số đơn', 'Doanh thu tính (đ)', '% hoa hồng', 'Tiền (đ)', 'Ngày', 'Ghi chú']];
  inc.rows.forEach(function (r) {
    var chn = r.channel === 'online' ? 'Online' : (r.channel === 'probation' ? 'Thử việc' : (r.channel === 'offline' ? 'Offline' : ''));
    sum.push([r.name, chn, r.tier, r.channelComm, r.store, r.trial, r.official, r.total]);
    _INCOME_GROUPS_.forEach(function (g) {
      r.lines.filter(function (l) { return l.kind === g[0]; }).sort(function (a, b) { return (a.date || '').localeCompare(b.date || '') || b.amount - a.amount; }).forEach(function (l) {
        det.push([r.name, g[1], l.source, l.bucket, l.orders || '', l.revenue || '', l.rate || '', l.amount, l.date || '', l.ref || '']);
      });
    });
  });
  var t = inc.totals; sum.push(['TỔNG', '', t.tier, t.channelComm, t.store, t.trial, t.official, t.total]);
  return { sum: sum, det: det };
}
function _srIncomeExportXlsx() {
  var d = _srState.dataE;
  if (!d) { alert('Chưa có dữ liệu — đợi tải xong rồi bấm lại.'); return; }
  if (typeof XLSX === 'undefined') { alert('Thư viện xuất Excel chưa tải xong — thử lại sau vài giây.'); return; }
  var x = _incomeExportRows_(_computeSaleIncome_(d.orders || [], _srState.dataEStore)), wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(x.sum), 'Tong hop');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(x.det), 'Chi tiet');
  XLSX.writeFile(wb, 'ThuNhapSale_' + (_srState.eDateFrom || '') + '_' + (_srState.eDateTo || '') + '.xlsx');
}

// ── BÁO CÁO B "Theo Sale": gộp PHẦN SALE 30% ĐƠN QUẦY (Báo cáo L) vào doanh thu từng sale — Duyên chọn hướng 2 (2026-11-03) ──
// NGUYÊN NHÂN GỐC: Báo cáo B chỉ cộng đơn Pos nên thiếu phần Sale 30% của đơn quầy mà KT cộng vào → biểu đồ tròn lệch KT (T10: 58.215.300đ trên 18 sale).
// Cùng quy tắc với "Thu nhập từng Sale" (Báo cáo E): bỏ dòng khách KHÔNG đến, đơn excluded (hoàn), phần chia bị đánh dấu Trùng / ≤0.
// Hàm THUẦN để test bằng Node: tools/test-store-share-b.js.
function _srStoreForBOk_() {
  var st = (typeof _srState !== 'undefined' && _srState) || {};
  if (!st.bChiaQuay) return false;   // Duyen 2026-12-01: chi cong doanh thu chia quay khi tich o 'Chia quay' (khong tich = tinh Pos nhu binh thuong)
  return ['bNguon', 'bMarketer', 'bSanPham', 'bCareStatus', 'bKhStatus', 'bZaloStatus', 'bNickZalo'].every(function (k) {
    var v = st[k]; return Array.isArray(v) ? !v.length : !v;
  });   // đang lọc nguồn/marketer/sản phẩm/CS… thì KHÔNG cộng đơn quầy (đơn quầy không có các trường này)
}
// ── BÁO CÁO B "Theo Team Sale": gộp phần Sale 30% đơn quầy theo TEAM (Duyên 2026-11-26) ──
// NGUYÊN NHÂN GỐC: "Theo Sale" đã gộp phần quầy (hàm trên) nhưng "Theo Team Sale" dùng thẳng byTeamSale của GAS (không có phần quầy) → team lệch Theo Sale.
// GAS gắn sẵn credits[].team (cùng bộ giải quyết team với Báo cáo B). Cùng quy tắc lọc với _srMergeStoreIntoBySale_; số đơn đếm 1 lần cho mỗi (đơn, team).
// Hàm THUẦN để test bằng Node: tools/test-store-share-b-team.js.
function _srMergeStoreIntoByTeam_(byTeam, storeData) {
  var out = (byTeam || []).map(function (r) { return Object.assign({}, r); }), idx = {}, total = 0, seen = {};
  out.forEach(function (r, i) { idx[String(r.name || '').toLowerCase()] = i; });
  ((storeData && storeData.rows) || []).forEach(function (row) {
    if (row.koDen) return;
    (row.orders || []).forEach(function (o) {
      if (o.excluded) return;
      (o.credits || []).forEach(function (cr) {
        var amt = Number(cr.amount) || 0, tn = String(cr.team || '').trim();
        if (cr.dup || !(amt > 0) || !cr.sale || !tn) return;   // thiếu team (GAS cũ chưa deploy) → không đoán team
        var k = tn.toLowerCase(), i = idx[k];
        if (i === undefined) { out.push({ name: tn, orders: 0, giaTri: 0, cod: 0, trungBinhDon: 0 }); i = idx[k] = out.length - 1; }
        out[i].giaTri = (out[i].giaTri || 0) + amt;
        var ok = (o.posRow != null ? o.posRow : (o.ngay + '|' + o.giaTri)) + '|' + k;
        if (!seen[ok]) { seen[ok] = true; out[i].orders = (out[i].orders || 0) + 1; }
        out[i].storeAmt = (out[i].storeAmt || 0) + amt;
        total += amt;
      });
    });
  });
  out.forEach(function (r) { r.trungBinhDon = r.orders ? Math.round((r.giaTri || 0) / r.orders) : 0; });
  out.sort(function (a, b) { return (b.giaTri || 0) - (a.giaTri || 0); });
  return { rows: out, storeTotal: total };
}
function _srMergeStoreIntoBySale_(bySale, storeData) {
  var out = (bySale || []).map(function (r) { return Object.assign({}, r); }), idx = {}, total = 0, count = 0;
  out.forEach(function (r, i) { idx[String(r.name || '').toLowerCase()] = i; });
  ((storeData && storeData.rows) || []).forEach(function (row) {
    if (row.koDen) return;
    (row.orders || []).forEach(function (o) {
      if (o.excluded) return;
      (o.credits || []).forEach(function (cr) {
        var amt = Number(cr.amount) || 0;
        if (cr.dup || !(amt > 0) || !cr.sale) return;
        var k = String(cr.sale).toLowerCase(), i = idx[k];
        if (i === undefined && typeof _cfgAliasesOf === 'function') {   // tên khác của CÙNG người (vd đơn quầy ghi 'Thuydinh1995' = tài khoản thuydinh95) → gộp vào dòng đã có, không tách dòng riêng
          var als = _cfgAliasesOf(cr.sale) || [];
          for (var ai = 0; ai < als.length && i === undefined; ai++) i = idx[String(als[ai]).toLowerCase()];
        }
        if (i === undefined) { out.push({ name: cr.sale, orders: 0, giaTri: 0, cod: 0 }); i = idx[k] = out.length - 1; }
        out[i].giaTri = (out[i].giaTri || 0) + amt; out[i].orders = (out[i].orders || 0) + 1;
        out[i].storeAmt = (out[i].storeAmt || 0) + amt; out[i].storeOrders = (out[i].storeOrders || 0) + 1;
        total += amt; count++;
      });
    });
  });
  out.sort(function (a, b) { return (b.giaTri || 0) - (a.giaTri || 0); });
  return { rows: out, storeTotal: total, storeOrders: count };
}

// ── EXCEL B / ĐỐI SOÁT: 2 sheet "Chia quầy" khi đã tích ô "Chia quầy" (Duyên 2026-12-01) ──
// NGUYÊN NHÂN GỐC: Excel B chỉ lấy d.bySale của GAS (Pos), phần Sale 30% đơn quầy chỉ cộng ở trình duyệt → Sale mở file không thấy doanh thu chia quầy.
// Trả [{name, rows, widths}]: (1) "Theo Sale + quầy" = Pos + quầy + tổng từng Sale (cùng _srMergeStoreIntoBySale_ như màn hình), (2) "Chi tiết chia quầy" = từng khoản chia (SĐT, mã đơn, dòng Pos...).
// Hàm THUẦN để test: tools/test-b-chia-quay-excel.js. storeData rỗng/lỗi → chỉ sheet báo lý do (không làm hỏng file).
function _srBChiaQuaySheets_(dB, storeData, prefix) {
  prefix = prefix || '';
  if (!storeData || storeData.ok === false || storeData.error || !storeData.rows) {
    return [{ name: prefix + 'Chia quầy (lỗi)', rows: [['Đã tích "Chia quầy" nhưng KHÔNG tải được dữ liệu đơn chia quầy (Báo cáo L): ' + ((storeData && storeData.error) || 'không có phản hồi') + '. Doanh thu từng Sale trong file này CHƯA gồm phần chia quầy — bấm "Lọc" lại rồi xuất.']] }];
  }
  var m = _srMergeStoreIntoBySale_((dB && dB.bySale) || [], storeData);
  var sum = [['Doanh thu từng Sale = Pos + phần chia quầy (Sale 30%) — cùng số với bảng "Theo Sale" khi tích "Chia quầy"'], [], ['Sale', 'Doanh thu Pos', 'Doanh thu chia quầy', 'Tổng', 'Số lượt đơn quầy']];
  var tP = 0, tS = 0;
  m.rows.forEach(function (r) {
    var st = Number(r.storeAmt) || 0, tot = Number(r.giaTri) || 0, pos = tot - st;
    tP += pos; tS += st;
    sum.push([r.name, Math.round(pos), Math.round(st), Math.round(tot), r.storeOrders || 0]);
  });
  sum.push(['TỔNG', Math.round(tP), Math.round(tS), Math.round(tP + tS), m.storeOrders]);
  var det = [['Sale nhận', 'SĐT', 'Khách (trang tính CH)', 'Ngày đơn Pos', 'Nguồn đơn', 'Mã bộ đếm', 'Dòng Pos', 'Giá trị đơn', 'Doanh thu chia cho Sale', 'Dòng trang tính cửa hàng']], dTot = 0;
  storeData.rows.forEach(function (row) {
    if (row.koDen) return;
    (row.orders || []).forEach(function (o) {
      if (o.excluded) return;
      (o.credits || []).forEach(function (cr) {
        var amt = Number(cr.amount) || 0;
        if (cr.dup || !(amt > 0) || !cr.sale) return;
        dTot += amt;
        det.push([cr.sale, _srStorePhonesText_(row), row.tenKh || '', o.ngay || '', o.nguonDon || '', (o.codes || []).join(' ; '), o.posRow || '', Number(o.giaTri) || 0, Math.round(amt), row.row || '']);
      });
    });
  });
  det.push(['TỔNG', '', '', '', '', '', '', '', Math.round(dTot), '']);
  return [{ name: prefix + 'Theo Sale + quầy', rows: sum, widths: [30, 18, 20, 18, 16] }, { name: prefix + 'Chi tiết chia quầy', rows: det, widths: [24, 14, 24, 14, 22, 20, 10, 16, 22, 14] }];
}

// ── DÒ SĐT CHIA QUẦY ngay trên màn hình B (Duyên 2026-12-01): gõ SĐT → xem dòng trang tính "Khách Sale qua cửa hàng" + đơn Pos ghép được + phần chia / lý do bị bỏ. Hàm THUẦN (test: tools/test-b-chia-quay-tra.js).
// Quy tắc đang áp (đúng như Duyên mô tả): dòng trang tính CH (cột B tháng, C ngày, G sale, I SĐT) + đơn Pos cùng SĐT, ngày lệch ≤ 1 → chia phần Sale cho tên ở cột G; Ko đến / hoàn / đã có thẻ Sale trên Pos thì bỏ.
function _srChiaQuayTraSdt_(storeData, text, dateFrom, dateTo) {
  var tail = function (p) { var d = String(p || '').replace(/[^0-9]/g, ''); return d.length > 9 ? d.slice(-9) : d; };
  var want = [], seen = {};
  String(text || '').split(/[^0-9+]+/).forEach(function (t) { var k = tail(t); if (k.length >= 8 && !seen[k]) { seen[k] = 1; want.push(k); } });
  var out = [];
  want.forEach(function (k) {
    var rows = ((storeData && storeData.rows) || []).filter(function (r) { return (r.phones && r.phones.length ? r.phones : [r.phone]).some(function (x) { return tail(x) === k; }); }), lines = [];
    if (!rows.length) lines.push('KHÔNG có dòng nào trong dữ liệu trang tính cửa hàng đã tải cho SĐT này (khoảng ngày ' + (dateFrom || '...') + ' → ' + (dateTo || '...') + '). Kiểm tra: ngày qua CH (cột B tháng + C ngày) có nằm trong khoảng lọc / có điền không · cột I có đúng SĐT không · tên Sale cột G có nằm trong bộ lọc Sale đang chọn không.');
    rows.forEach(function (r) {
      lines.push('Dòng ' + r.row + (r.phones && r.phones.length > 1 ? ' · SĐT: ' + r.phones.join(' / ') : '') + ' · ngày qua CH ' + ((r.visitDates || []).join(' ; ') || '(thiếu)') + ' · Sale ghi "' + (r.saleRaw || '') + '" → ' + ((r.sales || []).map(function (x) { return x.name; }).join(', ') || 'KHÔNG khớp tên Sale nào') + ((r.flags || []).length ? ' · ⚠ ' + r.flags.join(' | ') : ''));
      if (r.koDen) { lines.push('   → ghi "Ko đến" nên BỎ QUA, không tính doanh thu.'); return; }
      if (!(r.orders || []).length) lines.push('   → CHƯA ghép được đơn Pos nào: cần đơn Pos cùng SĐT, ngày tạo đơn trùng ngày qua CH (±1 ngày; trước 03/11 chỉ +1 ngày).');
      (r.orders || []).forEach(function (o) {
        lines.push('   → Đơn Pos ' + (o.ngay || '') + ' · ' + (o.nguonDon || '') + ' · ' + (Number(o.giaTri) || 0).toLocaleString('vi-VN') + 'đ · thẻ Pos: ' + (o.theSale || '(trống)') + ' · [' + (o.status || '') + '] ' + ((o.credits || []).map(function (c) { return c.sale + ' +' + (Number(c.amount) || 0).toLocaleString('vi-VN') + (c.lap ? ' (đã tính ở dòng ' + c.lap + ')' : c.dup ? ' (trùng thẻ, bỏ)' : ''); }).join(', ') || 'không chia cho ai') + (o.note ? ' — ' + o.note : ''));
      });
    });
    out.push({ phone: k, lines: lines });
  });
  return out;
}

// ── EXCEL B "THEO TỪNG SALE" — để từng Sale tự kiểm đơn ở Báo cáo B (Duyên 2026-12-01) ──
// NGUYÊN NHÂN GỐC: Excel đối chiếu cũ có 1 dòng/đơn (chi tiết) hoặc 1 dòng/đơn×sale (chia) nhưng THIẾU trạng thái đơn gốc Base, mã bộ đếm Base (cột U DT TỔNG),
// mã bộ đếm Pos (cột R), danh sách sale chia và đơn quầy/doanh thu quầy tương ứng → sale không tự dò được vì sao tiền của mình ra con số đó.
// Hàm THUẦN: dB = dữ liệu B (d.orders[] có bsx/ghepBase/maBoDem...), storeData = Báo cáo L (CÓ THỂ null = chưa tích Chia quầy). Test: tools/test-b-per-sale-excel.js.
// opts.private (tuỳ chọn) = file gửi cho Sale: ô "Đơn quầy tương ứng" chỉ ghi khoản quầy của CHÍNH Sale đó (không lộ khoản của sale khác). opts.sales (tuỳ chọn) = chỉ giữ các Sale này; opts.perSaleSheets (mặc định true) = thêm 1 sheet/Sale (tối đa 60).
function _srBPerSaleSheets_(dB, storeData, opts) {
  opts = opts || {};
  var r2 = function (n) { return Math.round((Number(n) || 0) * 100) / 100; };
  var keep = null;
  if (opts.sales && opts.sales.length) { keep = {}; opts.sales.forEach(function (s) { keep[String(s).toLowerCase()] = 1; }); }
  var ok = function (name) { return !keep || keep[String(name || '').toLowerCase()]; };
  var HEAD = ['Sale', 'Loại dòng', 'Ngày tạo đơn Pos', 'Dòng trong sheet Pos', 'Mã bộ đếm Pos (cột R)', 'Ghi chú đơn Pos', 'Trạng thái Pos', 'Nguồn đơn', 'Khách hàng', 'SĐT',
    'Thẻ sale trên Pos', 'Danh sách sale chia (% )', 'Giá trị Pos gốc', 'Giá trị tính báo cáo (cả đơn)', 'Doanh thu Pos của Sale này',
    'Mã đơn Base (cột U DT TỔNG)', 'Dòng Base', 'Ngày tạo Base', 'Trạng thái Base', 'Sale ghi trên Base', 'Giá trị đơn gốc Base', 'Cách tính',
    'Đơn quầy tương ứng (dòng Pos)', 'Doanh thu quầy của Sale này'];
  var col = function (name) { var i = HEAD.indexOf(name), s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  var rows = [];   // mỗi phần tử: {sale, arr, pos, store}
  // đơn quầy theo dòng Pos → danh sách khoản chia (để gắn vào dòng Pos tương ứng)
  var storeByPos = {}, storeList = [];
  ((storeData && storeData.rows) || []).forEach(function (row) {
    if (row.koDen) return;
    (row.orders || []).forEach(function (o) {
      if (o.excluded) return;
      (o.credits || []).forEach(function (cr) {
        var amt = Number(cr.amount) || 0;
        if (cr.dup || !(amt > 0) || !cr.sale) return;
        var it = { row: row, o: o, sale: cr.sale, amt: amt };
        storeList.push(it);
        if (o.posRow != null) (storeByPos[o.posRow] = storeByPos[o.posRow] || []).push(it);
      });
    });
  });
  (dB && dB.orders || []).forEach(function (o) {
    var bsx = o.bsx || [], val = Number(o.giaTriSauGiam) || 0, pos = (o.giaTriPos != null) ? Number(o.giaTriPos) : val;
    var share = bsx.map(function (p) { return p[0] + ' ' + (val ? Math.round(p[1] / val * 1000) / 10 : 0) + '%'; }).join(' ; ');
    var gb = o.ghepBase || [];
    var J = function (f) { return gb.map(f).join(' ; '); };
    var bMa = J(function (b) { return b.ma || ''; }), bRow = J(function (b) { return b.dong || ''; }), bNgay = J(function (b) { return b.ngay || ''; }),
      bSt = J(function (b) { return (b.trangThai || '') + (b.tinh === false ? ' (không tính)' : ''); }), bSale = J(function (b) { return b.saleBan || ''; }),
      bVal = gb.reduce(function (s, b) { return s + (b.tinh === false ? 0 : (Number(b.giaTri) || 0)); }, 0);
    var sq = (o.posRow != null && storeByPos[o.posRow]) || [];
    var list = bsx.length ? bsx : [['(chưa gán sale)', 0]];
    list.forEach(function (p) {
      if (!ok(p[0])) return;
      var mySq = sq.filter(function (x) { return String(x.sale).toLowerCase() === String(p[0]).toLowerCase(); });
      var sqTxt = (opts.private ? mySq : sq).length ? (opts.private ? mySq : sq).map(function (x) { return x.sale + ' +' + Math.round(x.amt); }).join(' ; ') : '';
      rows.push({ sale: p[0], pos: r2(p[1]), store: 0, arr: [p[0], 'Pos', o.ngayTaoDon || '', o.posRow || '', o.maBoDem || '', o.ghiChu || '', o.trangThai || '', o.nguonDon || '', o.khachHang || '', o.soDienThoai || '',
        o.theSale || '', share, r2(pos), r2(val), r2(p[1]), bMa, bRow, bNgay, bSt, bSale, gb.length ? r2(bVal) : '', (typeof _srExportBLabel_ === 'function' ? _srExportBLabel_(o) : ''),
        sqTxt ? ('dòng ' + o.posRow + ' → ' + sqTxt) : '', mySq.length ? r2(mySq.reduce(function (s, x) { return s + x.amt; }, 0)) : ''] });
    });
  });
  storeList.forEach(function (it) {
    if (!ok(it.sale)) return;
    var o = it.o, row = it.row;
    rows.push({ sale: it.sale, pos: 0, store: r2(it.amt), arr: [it.sale, 'Chia quầy', o.ngay || '', o.posRow || '', (o.codes || []).join(' ; '), '', o.status || '', o.nguonDon || '', row.tenKh || '', _srStorePhonesText_(row),
      o.theSale || '', '', r2(o.giaTri), r2(o.giaTri), '', '', '', '', '', '', '', 'Đơn quầy: Sale ' + Math.round((storeData && storeData.sharePct) || 30) + '% theo trang tính cửa hàng dòng ' + (row.row || ''),
      'dòng ' + (o.posRow || ''), r2(it.amt)] });
  });
  rows.sort(function (a, b) { return String(a.sale).localeCompare(String(b.sale), 'vi') || (a.arr[1] === b.arr[1] ? 0 : (a.arr[1] === 'Pos' ? -1 : 1)); });
  var det = [HEAD].concat(rows.map(function (x) { return x.arr; }));
  // Tổng theo Sale (có công thức SUMIF trỏ vào sheet chi tiết để sale tự kiểm)
  var DS = "'Đối soát theo Sale'!", agg = {}, order = [];
  rows.forEach(function (x) { var a = agg[x.sale] || (agg[x.sale] = { pos: 0, store: 0, np: 0, ns: 0 }); if (!order.length || order.indexOf(x.sale) < 0) order.push(x.sale); a.pos += x.pos; a.store += x.store; if (x.arr[1] === 'Pos') a.np++; else a.ns++; });
  var sum = [['Doanh thu từng Sale = Pos + chia quầy (Sale ' + Math.round((storeData && storeData.sharePct) || 30) + '%) — cộng lại từ sheet "Đối soát theo Sale"' + (storeData ? '' : ' (CHƯA tích "Chia quầy" nên không có phần quầy)')], [],
    ['Sale', 'Doanh thu Pos', 'Doanh thu chia quầy', 'Tổng', 'Số dòng Pos', 'Số dòng quầy']];
  var tp = 0, ts = 0;
  order.forEach(function (n, i) {
    var a = agg[n], r = i + 4;
    sum.push([n, { t: 'n', v: r2(a.pos), f: 'SUMIF(' + DS + '$A:$A,A' + r + ',' + DS + '$' + col('Doanh thu Pos của Sale này') + ':$' + col('Doanh thu Pos của Sale này') + ')' },
      { t: 'n', v: r2(a.store), f: 'SUMIFS(' + DS + '$' + col('Doanh thu quầy của Sale này') + ':$' + col('Doanh thu quầy của Sale này') + ',' + DS + '$A:$A,A' + r + ',' + DS + '$B:$B,"Chia quầy")' },
      { t: 'n', v: r2(a.pos + a.store), f: 'B' + r + '+C' + r }, a.np, a.ns]);
    tp += a.pos; ts += a.store;
  });
  sum.push(['TỔNG', r2(tp), r2(ts), r2(tp + ts), rows.filter(function (x) { return x.arr[1] === 'Pos'; }).length, storeList.filter(function (x) { return ok(x.sale); }).length]);
  var sheets = [{ name: 'Tổng theo Sale', rows: sum, widths: [30, 18, 20, 18, 12, 12] }, { name: 'Đối soát theo Sale', rows: det, widths: [22, 11, 14, 10, 20, 34, 14, 18, 22, 14, 22, 36, 16, 18, 18, 24, 12, 14, 24, 22, 18, 30, 30, 18], filter: true }];
  if (opts.perSaleSheets !== false) {
    var used = { 'tong theo sale': 1, 'doi soat theo sale': 1 }, n = 0;
    order.forEach(function (name) {
      if (n >= 60) return;
      var nm = String(name).replace(/[\[\]:*?\/\\]/g, ' ').trim().slice(0, 28) || 'Sale', base = nm, k = 2;
      while (used[nm.toLowerCase()]) nm = base.slice(0, 26) + ' ' + (k++);
      used[nm.toLowerCase()] = 1; n++;
      sheets.push({ name: nm, rows: [HEAD].concat(rows.filter(function (x) { return x.sale === name; }).map(function (x) { return x.arr; })), widths: sheets[1].widths, filter: true });
    });
  }
  return { sheets: sheets, totalPos: r2(tp), totalStore: r2(ts), sales: order.length };
}

// Ô SĐT của dòng trang tính cửa hàng có thể ghi 2 số ("0986921109 / 0979698511") — GAS tách sẵn r.phones (khớp đơn Pos theo BẤT KỲ số nào). Hiển thị đủ các số thay vì chỉ số đầu (r.phone).
function _srStorePhonesText_(r) { return (r && r.phones && r.phones.length > 1) ? r.phones.join(' / ') : String((r && r.phone) || ''); }

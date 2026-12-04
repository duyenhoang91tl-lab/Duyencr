// ═══════════════════════════════════════════════════════════════════════════════════════════════
//  ĐỐI SOÁT CRM ↔ KẾ TOÁN — DỰNG CÁC SHEET EXCEL (bước 2/3, Duyên 2026-12-01). THUẦN: chỉ trả mảng-của-mảng, không đụng DOM/XLSX.
//  Đầu vào: kết quả ktReconcile_ (js/102) + kt (ktParseWorkbook_) + info. Đầu ra: [{ name, rows, mode:'num', widths }] —
//  cùng dạng _reconBuildWorkbook_ (js/61) nên UI (js/104) dựng file bằng đúng hàm đó. Cột chênh lệch/tổng là CÔNG THỨC để kế toán tự kiểm.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
function _ktCol_(i){ var s = ''; i = i + 1; while (i > 0){ var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function _ktMoney_(n){ var v = Math.round((Number(n) || 0) * 100) / 100; return v; }
var KT_STATUS_TXT_ = { KHOP: '✅ Khớp', LECH_GIA_TRI: '⚠ Lệch giá trị', LECH_SALE: '⚠ Lệch sale', CHI_KT: '✔ KT có thêm (CRM không có) — coi là đúng', CHI_CRM: '🟠 KT thiếu (CRM có)', NGOAI_KY: '↪ Ngoài kỳ (mã tháng khác) — không tính KT thiếu' };

// Bảng có dòng TỔNG bằng công thức SUM cho các cột số được chỉ định (sumCols: chỉ số cột 0-based).
// head: mảng tiêu đề; data: mảng dòng; startRow: dòng Excel (1-based) của tiêu đề trong sheet; kết quả { rows, firstData, lastData }.
function _ktTable_(head, data, sumCols, startRow, emptyMsg){
  var rows = [head], first = startRow + 1;
  data.forEach(function(r){ rows.push(r); });
  var last = startRow + data.length;
  if (!data.length) rows.push([emptyMsg || '(không có dòng nào)']);
  else if (sumCols && sumCols.length){
    var tot = head.map(function(_, i){ return i === 0 ? 'TỔNG' : ''; });
    sumCols.forEach(function(ci){
      var v = 0; data.forEach(function(r){ var c = r[ci]; v += Number((c && typeof c === 'object') ? c.v : c) || 0; });
      tot[ci] = { t: 'n', v: _ktMoney_(v), f: 'SUM(' + _ktCol_(ci) + first + ':' + _ktCol_(ci) + last + ')' };
    });
    rows.push(tot);
  }
  return { rows: rows, firstData: first, lastData: last };
}

function ktBuildSheets_(res, kt, info){
  info = info || {};
  var t = res.tot, items = [], R = _ktMoney_;
  var crmSrc = info.crmLabel || 'CRM (Báo cáo B, không lọc)';
  var ktSrcTxt = t.ktSource === 'ledger' ? ('sổ doanh thu kế toán chốt — sheet "' + (kt.sheetsUsed.ledger || '') + '"') : ('đơn Pos gốc trong file kế toán — sheet "' + (kt.sheetsUsed.pos || '') + '" (không thấy sổ chốt)');

  // 1) TỔNG QUAN — số đầu, kết luận, cách đọc
  var ov = [['ĐỐI SOÁT CRM ↔ KẾ TOÁN'], ['Xuất lúc', info.at || ''], ['Người xuất', info.user || ''], ['File kế toán', info.fileName || ''],
    ['Khoảng ngày CRM (theo ngày tạo đơn)', (info.dateFrom || '...') + ' → ' + (info.dateTo || '...')], ['Bên kế toán lấy từ', ktSrcTxt], ['Bên CRM lấy từ', crmSrc], [],
    ['SỐ TỔNG', 'Kế toán', 'CRM', 'Chênh (KT − CRM)']];
    var line = function(label, a, b, money){ var r = ov.length + 1; ov.push([label, money ? R(a) : a, money ? R(b) : b, { t: 'n', v: money ? R(a - b) : (a - b), f: 'B' + r + '-C' + r }]); };
  line('Số dòng/đơn', t.ktRows, t.crmRows, false);
  line('Số mã bộ đếm khác nhau', t.ktCodes, t.crmCodes, false);
  line('Tổng giá trị (đ) — giá Pos gốc', t.ktValue, t.crmValue, true);
  ov.push(['  trong đó dòng KHÔNG có mã bộ đếm (không đối soát theo mã được)', R(t.ktNoKeyValue) + ' đ / ' + t.ktNoKey + ' dòng', R(t.crmNoKeyValue) + ' đ / ' + t.crmNoKey + ' dòng', '']);
  ov.push(['  Tổng giá trị CRM theo báo cáo B (đã ghép Base/chia theo file KT — chỉ tham khảo)', '', R(t.crmReportValue), '']);
  ov.push([], ['KẾT QUẢ ĐỐI SOÁT THEO MÃ', 'Số mã', 'Giá trị (đ)', 'Ý nghĩa']);
  ov.push(['✅ Khớp (giá trị + sale đều khớp)', res.cnt.khop, R(res.sum.khop), '']);
  ov.push(['✔ Kế toán CÓ THÊM đơn CRM không có (tự coi là ĐÚNG, không đối soát)', res.cnt.chiKT, R(res.sum.chiKT), 'Không tính là lỗi. Xem trong sheet "Từng mã" (lọc cột Kết quả).']);
  ov.push(['🟠 KẾ TOÁN THIẾU (CRM có, kế toán không có mã)', res.cnt.chiCRM, R(res.sum.chiCRM), 'Sheet "KT thiếu". Đơn kế toán chưa ghi vào sổ chốt.']);
  ov.push(['↪ CRM có đơn mã THÁNG KHÁC' + (res.refMonth ? ' (đang đối soát tháng ' + res.refMonth + ')' : '') + ' — KHÔNG tính kế toán thiếu', res.cnt.ngoaiKy, R(res.sum.ngoaiKy), 'Mã đuôi T<tháng> khác tháng đối soát (vd 1059T10 khi đối soát T11): kế toán chốt ở tháng của mã. Xem sheet "Từng mã" (Kết quả = Ngoài kỳ).']);
  ov.push(['⚠ Lệch giá trị (cùng mã, tiền khác)', res.cnt.lechGiaTri, R(res.sum.lechGiaTri), 'Giá trị = tổng chênh (tuyệt đối). Sheet "Lệch giá trị".']);
  ov.push(['⚠ Lệch sale (cùng mã + tiền, thẻ sale khác)', res.cnt.lechSale, R(res.sum.lechSale), 'Kế toán thêm/bớt sale trong thẻ. Sheet "Lệch sale".']);
  ov.push([], ['THÔNG TIN KHÁC'],
    ['Chênh (KT − CRM) sau khi bỏ phần KT có thêm + bỏ đơn CRM mã tháng khác', '', '', R(t.diffAdj)],
    ['Gợi ý ghép mã (KT gõ sai mã, cùng tiền + sale)', res.suggest.length, '', 'Sheet "Gợi ý ghép mã" — xem trước khi kết luận thiếu.'],
    ['Đơn có trong Pos gốc của file KT nhưng sổ chốt KHÔNG có', res.skipped.length, R(res.skipped.reduce(function(a, x){ return a + x.value; }, 0)), 'Sheet "KT bỏ sót so Pos gốc".'],
    ['Đơn MP (shop mỹ phẩm) trong file KT — không so với CRM', t.mpRows, R(t.mpValue), 'Chỉ để biết; không nằm trong sổ chốt/CRM Pos.'],
    ['Đơn huỷ tháng trước KT liệt kê', t.cancelRows, R(t.cancelValue), 'Sheet "KT đơn huỷ". Báo cáo chuẩn: trừ số này khỏi doanh thu nếu chưa trừ.']);
  if (t.scoped && t.outScope) ov.push(['Ngoài đội sale (đã BỎ QUA, không đối soát)', 'KT: ' + t.outScope.ktCodes + ' mã + ' + t.outScope.ktNoKey + ' dòng không mã = ' + R(t.outScope.ktValue) + ' đ', 'CRM: ' + t.outScope.crmCodes + ' mã + ' + t.outScope.crmNoKey + ' dòng không mã = ' + R(t.outScope.crmValue) + ' đ', 'Đơn không có sale nào thuộc Phòng kinh doanh (online + offline + thử việc).']);
  ov.push([], ['CÁCH ĐỌC / LƯU Ý'],
    ['• Khoá đối soát = MÃ BỘ ĐẾM đầu tiên trong "Ghi chú nội bộ" (bỏ năm; không phân biệt hoa/thường), không có thì mã quầy M12345. Cả 2 bên GỘP THEO MÃ rồi so TỔNG (kế toán hay tách 1 đơn thành 2 dòng).'],
    [t.scoped ? '• PHẠM VI: chỉ đội sale (Phòng kinh doanh: online + offline + thử việc). Tên CRM và tài khoản Pancake của cùng 1 người được coi là một. Đơn không có sale nào thuộc đội thì bỏ qua.' : '• PHẠM VI: toàn bộ đơn (chưa lọc đội sale).'],
    ['• Giá trị CRM so ở đây = giá Pos GỐC (cột "Giá trị đơn hàng sau giảm giá" của file Pancake), không phải giá đã ghép Base — để cùng nền với kế toán.'],
    ['• Doanh thu từng Sale: chia ĐỀU theo cột Thẻ (cùng luật CRM/kế toán). "KT chốt" = ô TỔNG kế toán tự ghi trong file; "KT tính lại" = cộng từ các dòng sổ — hai cột này phải bằng nhau.'],
    ['• CRM chỉ có đơn trong khoảng ngày trên và đã qua bộ loại của Báo cáo B (hủy/hoàn, gốc Base thất bại…). "KT thiếu" nhiều thường do khoảng ngày chưa phủ hết tháng — xem lại ngày rồi đối soát lại.']);
  (kt.warnings || []).concat(info.warnings || []).forEach(function(w, i){ if (i === 0) ov.push([], ['CẢNH BÁO']); ov.push(['⚠ ' + w]); });
  items.push({ name: 'Tổng quan', rows: ov, mode: 'num', widths: [62, 26, 26, 30] });

  // 2) THEO SALE
  var sh = ['Sale', 'KT tính lại (từ sổ)', 'KT chốt (ô TỔNG của KT)', 'CRM Pos gốc (chia đều thẻ)', 'CRM bảng B (đã ghép Base)', 'Chênh KT tính lại − CRM Pos', 'Chênh KT chốt − CRM Pos', 'Số đơn KT', 'Số đơn CRM', 'KT có thêm (CRM không có mã)', 'CRM đơn mã tháng khác (bỏ qua)', 'Chênh sau khi bỏ KT có thêm + đơn tháng khác'];
  var sd = res.bySale.map(function(x, i){ var r = 4 + i; return [x.sale, x.ktRecalc, x.ktChot == null ? '' : x.ktChot, x.crmPos, x.crmReport == null ? '' : x.crmReport,
    { t: 'n', v: R(x.ktRecalc - x.crmPos), f: 'ROUND(B' + r + '-D' + r + ',2)' }, x.ktChot == null ? '' : { t: 'n', v: R(x.ktChot - x.crmPos), f: 'ROUND(C' + r + '-D' + r + ',2)' }, x.ktOrders, x.crmOrders, x.ktExtra || 0, x.crmOtherMonth || 0, { t: 'n', v: R(x.diffAdj != null ? x.diffAdj : (x.ktRecalc - x.crmPos)), f: 'ROUND(F' + r + '-J' + r + '+K' + r + ',2)' }]; });
  var tb = _ktTable_(sh, sd, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 3);
  items.push({ name: 'Theo Sale', rows: [['Doanh thu từng Sale: kế toán ↔ CRM (chia đều theo thẻ)'], [], ].concat(tb.rows), mode: 'num', widths: [26, 22, 24, 24, 24, 24, 24, 12, 12, 24, 24, 26] });

  // 4) KT THIẾU
  var c2 = _ktTable_(['Mã bộ đếm', 'Ghi chú đơn (CRM)', 'Ngày tạo', 'Khách', 'SĐT', 'Sale (thẻ CRM)', 'Giá trị CRM', 'Trạng thái Pos', 'Dòng trong sheet Pos', 'Nguồn đơn', 'Gợi ý'],
    res.chiCRM.map(function(x){ return [x.key, x.crmNote, x.crmDate, x.crmName, x.crmPhone, x.crmSales, x.crmValue, x.crmStatus, x.crmPosRow, '', x.why]; }), [6], 1, '(không có — kế toán đủ mọi mã CRM có)');
  items.push({ name: 'KT thiếu', rows: c2.rows, mode: 'num', widths: [14, 34, 12, 22, 14, 24, 16, 14, 12, 8, 50] });

  // 5) LỆCH GIÁ TRỊ
  var lg = res.lechGiaTri.map(function(x, i){ var r = 2 + i; return [x.key, x.ktNote, x.ktRows, x.ktValue, x.crmValue, { t: 'n', v: R(x.ktValue - x.crmValue), f: 'ROUND(D' + r + '-E' + r + ',2)' }, x.crmRows, x.ktSales, x.crmSales, x.crmDate, x.crmName, x.why]; });
  var c3 = _ktTable_(['Mã bộ đếm', 'Ghi chú KT', 'Số dòng KT', 'Giá trị KT', 'Giá trị CRM', 'Chênh (KT − CRM)', 'Số dòng CRM', 'Sale KT', 'Sale CRM', 'Ngày tạo', 'Khách', 'Nhận định'], lg, [3, 4, 5], 1, '(không có đơn lệch giá trị)');
  items.push({ name: 'Lệch giá trị', rows: c3.rows, mode: 'num', widths: [14, 34, 10, 16, 16, 18, 10, 28, 28, 12, 22, 56] });

  // 6) LỆCH SALE
  var c4 = _ktTable_(['Mã bộ đếm', 'Ghi chú KT', 'Giá trị', 'Sale theo KT', 'Sale theo CRM', 'Ngày tạo', 'Khách', 'SĐT'],
    res.lechSale.map(function(x){ return [x.key, x.ktNote, x.ktValue, x.ktSales, x.crmSales, x.crmDate, x.crmName, x.crmPhone]; }), [2], 1, '(không có đơn lệch sale)');
  items.push({ name: 'Lệch sale', rows: c4.rows, mode: 'num', widths: [14, 34, 16, 34, 34, 12, 22, 14] });

  // 7) GỢI Ý GHÉP
  var c5 = _ktTable_(['Mã bên KT', 'Ghi chú KT', 'Mã bên CRM', 'Ghi chú CRM', 'Giá trị (bằng nhau)', 'Sale (bằng nhau)'],
    res.suggest.map(function(x){ return [x.ktKey, x.ktNote, x.crmKey, x.crmNote, x.value, x.sales]; }), [4], 3, '(không có gợi ý)');
  items.push({ name: 'Gợi ý ghép mã', rows: [['Mã khác nhau nhưng CÙNG tiền + CÙNG sale: nhiều khả năng kế toán gõ sai mã — xem trước khi kết luận "thiếu".'], []].concat(c5.rows), mode: 'num', widths: [14, 34, 14, 34, 18, 26] });

  // 8) KT BỎ SÓT SO VỚI POS GỐC
  var c6 = _ktTable_(['Mã bộ đếm', 'Ghi chú (Pos gốc)', 'Ngày tạo', 'Khách', 'SĐT', 'Sale', 'Giá trị Pos gốc', 'Trạng thái Pos', 'CRM có đơn này?'],
    res.skipped.map(function(x){ return [x.key, x.note, x.date, x.name, x.phone, x.sales, x.value, x.status, x.inCrm ? 'Có' : 'Không']; }), [6], 3, '(không có — sổ chốt phủ hết đơn Pos gốc)');
  items.push({ name: 'KT bỏ sót so Pos gốc', rows: [['Đơn có trong sheet Pos gốc của CHÍNH file kế toán nhưng sổ doanh thu chốt không có mã này.'], []].concat(c6.rows), mode: 'num', widths: [14, 36, 12, 22, 14, 28, 16, 14, 12] });

  // 9) KHÔNG CÓ MÃ
  var nk = res.ktNoKey.map(function(x){ return ['Kế toán', x.the, x.note, x.value, x.source || '']; }).concat(res.crmNoKey.map(function(x){ return ['CRM', x.the, x.note, x.value, x.name + ' ' + x.phone]; }));
  var c7 = _ktTable_(['Bên', 'Thẻ sale', 'Ghi chú', 'Giá trị', 'Nguồn / khách'], nk, [3], 3, '(mọi dòng đều có mã bộ đếm)');
  items.push({ name: 'Không có mã', rows: [['Dòng không có mã bộ đếm nào trong ghi chú → không đối soát theo mã được, cần xem tay.'], []].concat(c7.rows), mode: 'num', widths: [10, 28, 40, 16, 40] });

  // 10) ĐƠN HUỶ
  var c8 = _ktTable_(['Sale', 'Mã bộ đếm', 'Kênh bán', 'DT huỷ'], (res.cancel || kt.cancel || []).map(function(x){ return [x.sale, x.code, x.kenh, x.value]; }), [3], 1, '(file KT không có sheet đơn huỷ)');
  items.push({ name: 'KT đơn huỷ', rows: c8.rows, mode: 'num', widths: [24, 16, 26, 16] });

  // 10b) TỪNG DÒNG CRM của mã lệch mà CRM có >=2 dòng
  var cm = _ktTable_(['Mã bộ đếm', 'Dòng', 'Tổng số dòng CRM', 'Giá trị KT (cả mã)', 'Ghi chú đơn (CRM)', 'Giá trị dòng CRM', 'Ngày tạo', 'Khách', 'SĐT', 'Sale', 'Trạng thái Pos', 'Dòng trong sheet Pos', 'Nguồn đơn'],
    (res.crmMulti || []).map(function(x){ return [x.key, x.n, x.of, x.ktValue, x.note, x.value, x.date, x.name, x.phone, x.sales, x.status, x.posRow, x.source]; }), [5], 1, '(không có mã lệch nào CRM có từ 2 dòng trở lên)');
  items.push({ name: 'Dòng CRM nhiều dòng', rows: [['Các mã còn lệch mà CRM có từ 2 dòng trở lên: xem dòng nào là dòng thừa (khác SĐT/ngày/khách = đơn khác trùng mã; phí ship tách riêng...).'], []].concat(cm.rows), mode: 'num', widths: [14, 6, 10, 18, 34, 18, 12, 22, 14, 24, 14, 12, 12] });

  // 11) TỪNG MÃ (lọc được)
  var all = res.rows.map(function(x, i){ var r = 2 + i; return [x.key, KT_STATUS_TXT_[x.status] || x.status, x.ktNote, x.ktRows, x.ktValue, x.crmValue, { t: 'n', v: R(x.ktValue - x.crmValue), f: 'ROUND(E' + r + '-F' + r + ',2)' }, x.crmRows, x.ktSales, x.crmSales, x.crmDate, x.crmName, x.crmPhone]; });
  var c9 = _ktTable_(['Mã bộ đếm', 'Kết quả', 'Ghi chú KT', 'Số dòng KT', 'Giá trị KT', 'Giá trị CRM', 'Chênh (KT − CRM)', 'Số dòng CRM', 'Sale KT', 'Sale CRM', 'Ngày tạo', 'Khách', 'SĐT'], all, [4, 5, 6], 1);
  items.push({ name: 'Từng mã', rows: c9.rows, mode: 'num', widths: [14, 24, 34, 10, 16, 16, 18, 10, 28, 28, 12, 22, 14] });
  return items;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { ktBuildSheets_: ktBuildSheets_ };

// ═══════════════════════════════════════════════════════════════════════════════════════════════
//  FILE THƯỞNG SALE CHI TIẾT (Duyên 02/12/2026, đi kèm đối soát kế toán). THUẦN: chỉ dựng mảng-của-mảng.
//  Duyên chỉnh 02/12 09:09: KHÔNG tách Online/Offline — gom hết 1 sheet "Thưởng chi tiết" (+ 1 sheet "Tổng hợp theo Sale"); mỗi lượt thưởng có
//  "Ghi chú đơn Pos" (mã đơn ghi chú) VÀ "Mã bộ đếm" đứng cạnh nhau; bỏ mọi dòng/ghi chú nhắc CRM, chương trình thưởng đã cài, đơn Pos dump.
//  Đầu vào x = kết quả _srGBuildExport_(d) của Báo cáo G (js/12) → số khớp màn G. Chỉ Sale đội online/offline/thử việc mới có thưởng (G đã lọc).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
var KT_BONUS_COL_ = { sale: 1, date: 4, scope: 6, program: 7, detail: 8, note: 9, amount: 10, counter: 11, nsp: 12 };   // vị trí cột trong x.detail (xem _srGBuildExport_)

function _ktbCol_(i){ var s = ''; i = i + 1; while (i > 0){ var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function _ktbNum_(v){ var n = Number(v); return isFinite(n) ? n : 0; }
function _ktbOneLine_(s){ return String(s == null ? '' : s).replace(/\s*[\r\n]+\s*/g, ' ⏎ ').trim(); }
// Mã bộ đếm: ưu tiên mã engine đã tính (it.counter); thiếu thì lấy mã đầu tiên trong ghi chú (cùng regex đối soát, js/102 nếu đã nạp)
function _ktbCounter_(row){
  var c = String(row[KT_BONUS_COL_.counter] || '').trim(); if (c) return c;
  try { if (typeof ktCodes_ === 'function'){ var l = ktCodes_(row[KT_BONUS_COL_.note]); return l.length ? l[0] : ''; } } catch (e) {}
  return '';
}

function ktBonusSheets_(x, info){
  info = info || {};
  var C = KT_BONUS_COL_, det = x.detail.slice(1), items = [];
  var head = ['Sale', 'Ngày thưởng (ngày lên đơn Base)', 'Phạm vi', 'Chương trình', 'Chi tiết', 'Ghi chú đơn Pos (mã đơn ghi chú)', 'Mã bộ đếm', 'Số sản phẩm', 'Tiền thưởng (đ)'];
  var rows = det.map(function(r){ return [r[C.sale], r[C.date], r[C.scope], r[C.program], r[C.detail], _ktbOneLine_(r[C.note]), _ktbCounter_(r), r[C.nsp], _ktbNum_(r[C.amount])]; })
    .sort(function(a, b){ return String(a[0]).localeCompare(String(b[0]), 'vi') || String(a[1]).localeCompare(String(b[1])); });

  // 1) Thưởng chi tiết — tất cả lượt thưởng, 1 sheet
  var d = [['THƯỞNG SALE — CHI TIẾT TỪNG LƯỢT'], ['Kỳ', (info.dateFrom || '') + ' → ' + (info.dateTo || '') + ' · tính theo đơn gốc, ngày lên đơn trên Base'], ['Xuất lúc', info.at || ''], ['Người xuất', info.user || ''], [], head];
  var first = d.length + 1;
  rows.forEach(function(r){ d.push(r); });
  if (rows.length){
    var last = d.length, tot = head.map(function(_, i){ return i === 0 ? 'TỔNG' : ''; }), col = _ktbCol_(8);
    tot[8] = { t: 'n', v: Math.round(rows.reduce(function(a, r){ return a + r[8]; }, 0)), f: 'SUM(' + col + first + ':' + col + last + ')' };
    d.push(tot);
  } else d.push(['(không có lượt thưởng nào trong kỳ)']);
  items.push({ name: 'Thưởng chi tiết', rows: d, mode: 'num', widths: [20, 16, 16, 36, 50, 44, 18, 10, 16] });

  // 2) Tổng hợp theo Sale (kể cả Sale 0 thưởng; lấy từ x.summary)
  var sRows = x.summary.slice(1).filter(function(r){ return r[1] && !/TỔNG/.test(String(r[0])); })
    .map(function(r){ return [r[1], _ktbNum_(r[4]), Math.round(_ktbNum_(r[5]))]; }).sort(function(a, b){ return b[2] - a[2]; });
  var s = [['THƯỞNG SALE — TỔNG HỢP THEO SALE'], ['Kỳ', (info.dateFrom || '') + ' → ' + (info.dateTo || '')], [], ['Sale', 'Số lượt thưởng', 'Tổng thưởng (đ)']];
  var s0 = s.length + 1;
  sRows.forEach(function(r){ s.push(r); });
  if (sRows.length){
    var s1 = s.length;
    s.push(['TỔNG', { t: 'n', v: sRows.reduce(function(a, r){ return a + r[1]; }, 0), f: 'SUM(B' + s0 + ':B' + s1 + ')' }, { t: 'n', v: sRows.reduce(function(a, r){ return a + r[2]; }, 0), f: 'SUM(C' + s0 + ':C' + s1 + ')' }]);
  } else s.push(['(chưa có Sale nào có thưởng trong kỳ)']);
  items.unshift({ name: 'Tổng hợp theo Sale', rows: s, mode: 'num', widths: [26, 16, 18] });
  return items;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { ktBonusSheets_: ktBonusSheets_ };

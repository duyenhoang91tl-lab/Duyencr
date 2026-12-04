// XUẤT HÓA ĐƠN AMIS — LÕI THUẦN (không DOM, không mạng). Ghép đơn CRM (sheet 'Đơn CRM') → dòng chứng từ bán hàng AMIS Accounting.
// Mẫu: file "Mẫu xuất HĐ" của kế toán (sheet 'Ban hang'): 1 dòng = 1 mặt hàng; số chứng từ lặp theo đơn. Danh mục: data/amis-catalog.json
// (tools/import-amis-catalog.py). Test: node tools/test-amis-export.js. UI nằm ở js/107-amis-ui.js (bước B3).
// Quy ước mẫu (sheet Note): mã khách = SĐT; phải up CẢ cước chuyển phát sau mã hàng (mã CPVC); cột xám là công thức (Tỷ lệ CK, Mã đơn vị...).
var AMIS_HEADERS = ['Hình thức bán hàng', 'Phương thức thanh toán', 'Kiêm phiếu xuất kho', 'Lập kèm hóa đơn', 'Là hóa đơn từ máy tính tiền', 'Đã lập hóa đơn',
  'Ngày hạch toán (*)', 'Ngày chứng từ (*)', 'Số chứng từ (*)', 'Số phiếu xuất', 'Mã khách hàng', 'Tên khách hàng', 'Số điện thoại', 'Địa chỉ', 'Người mua hàng',
  'Diễn giải/Lý do nộp', 'Lý do xuất', 'Mã nhân viên bán hàng', 'Số đơn hàng Online', 'Sàn/Kênh bán hàng Online', ' Có phát sinh giảm 20% thuế GTGT',
  'Mã hàng (*)', 'Tên hàng', 'Là dòng ghi chú', 'Hàng khuyến mại', 'ĐVT', 'Số lượng', 'Đơn giá', 'Thành tiền', 'Tỷ lệ CK (%)', 'Tiền chiết khấu',
  'Nhóm ngành nghề', 'Số đơn đặt hàng', 'Mã thống kê', 'Mã kho', 'Đơn giá vốn', 'Tiền vốn', 'Mã đơn vị', 'Khoản mục CP'];
// Cấu hình mặc định = đúng giá trị trong dòng mẫu của kế toán. Duyên/kế toán đổi được (UI lưu localStorage).
var AMIS_DEFAULT_CFG = {
  hinhThuc: 'Bán hàng hóa trong nước', pttt: 'Chưa thu tiền', nganhNghe: 101, maDonVi: 'PHONGTHUY', khoanMucCP: 'GVHB',
  shipCode: 'CPVC', surchargeCode: '',            // cước chuyển phát (có trong danh mục); phụ thu: chưa có mã chuẩn → để trống = báo cảnh báo, không tự bịa mã
  nvDefault: 'NV-01', nvMap: {},                  // tên sale → mã NV bán hàng (danh mục nhân viên của kế toán đang trống)
  voucherMode: 'orderId', voucherPrefix: 'M', voucherStart: 0,   // 'orderId' = lấy mã đơn CRM; 'seq' = M + số tăng dần từ voucherStart
  khoQuay: 'KH.QUAY', khoOnline: 'KH.TP',
  skipStatus: ['Hủy', 'Hoàn', 'Đã hoàn', 'Đang hoàn', 'Hủy đơn', 'Hoàn đơn']
};
function amisFold_(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim(); }
function amisCfg_(over) { var c = {}, k; for (k in AMIS_DEFAULT_CFG) c[k] = AMIS_DEFAULT_CFG[k]; if (over) for (k in over) if (over[k] !== undefined && over[k] !== null) c[k] = over[k]; return c; }
// Ngày Excel (số ngày từ 30/12/1899) theo NGÀY ĐỊA PHƯƠNG của mốc thời gian (ms).
function amisSerial_(ms) { var d = new Date(Number(ms)); if (isNaN(d.getTime())) return ''; return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1899, 11, 30)) / 86400000); }
// Mã thống kê (MTK): quầy / zalo / bảo hành / còn lại ONLINE (Facebook, TikTok...). Khớp theo danh mục nguồn nếu có.
function amisMtk_(source, catalog) {
  var f = amisFold_(source), i, n = (catalog && catalog.nguon) || [];
  for (i = 0; i < n.length; i++) if (f && amisFold_(n[i].nguon) === f) return n[i].mtk;
  if (/quay/.test(f)) return 'QUAY'; if (/zalo/.test(f)) return 'ZALO'; if (/bao hanh/.test(f)) return 'BAOHANH';
  return 'ONLINE';
}
// Mã kho: khớp tên kho CRM với "Tên kho" của danh mục (không dấu/hoa thường); không khớp → theo MTK (quầy → khoQuay, còn lại → khoOnline).
function amisKho_(warehouse, mtk, cfg, catalog) {
  var f = amisFold_(warehouse), i, k = (catalog && catalog.kho) || [];
  for (i = 0; i < k.length; i++) if (f && (amisFold_(k[i].name) === f || amisFold_(k[i].code) === f)) return k[i].code;
  if (/^kho quay$|^quay$/.test(f) || mtk === 'QUAY') return cfg.khoQuay;
  return cfg.khoOnline;
}
// Chữ ghi hình thức thanh toán (xuất hiện ở "Số đơn hàng Online", "Số đơn đặt hàng", diễn giải): đã trả đủ → TT CK; trả 1 phần → CK 1 phần; chưa trả → COD.
function amisPayText_(o) { var paid = Number(o.paid) || 0, total = Number(o.total) || 0; return paid <= 0 ? 'COD' : (paid >= total ? 'TT CK' : 'CK 1 phần'); }
function amisAddress_(o) { var p = [o.address, o.ward, o.district, o.province].map(function (x) { return String(x || '').trim(); }).filter(String); return p.join(', '); }
// Chiết khấu cấp đơn (giảm giá đơn + điểm tích luỹ đã dùng) = phần chênh giữa tổng dòng sau CK dòng và tiền hàng thật trong tổng đơn.
// Cách này luôn khớp số tiền khách trả (o.total) dù tổng đơn đã bị trừ điểm sau khi chuẩn hoá.
function amisOrderDisc_(o) {
  var items = o.items || [], gross = 0, itemDisc = 0, i;
  for (i = 0; i < items.length; i++) { gross += (Number(items[i].qty) || 0) * (Number(items[i].price) || 0); itemDisc += Number(items[i].discount) || 0; }
  var goodsPaid = (Number(o.total) || 0) - (Number(o.shipFee) || 0) - (Number(o.surcharge) || 0) - (Number(o.tax) || 0);
  return Math.max(0, Math.round(gross - itemDisc - goodsPaid));
}
// Chia số tiền `amount` cho các dòng theo trọng số `w[]` (số nguyên, tổng đúng bằng amount; phần dư dồn vào dòng có trọng số lớn nhất).
function amisSplit_(amount, w) {
  var tot = 0, i, out = [], used = 0, big = 0;
  for (i = 0; i < w.length; i++) { tot += w[i]; if (w[i] > w[big]) big = i; }
  for (i = 0; i < w.length; i++) { var v = tot > 0 ? Math.floor(amount * w[i] / tot) : 0; out.push(v); used += v; }
  if (w.length && tot > 0) out[big] += amount - used;
  return out;
}
// orders: mảng đơn CRM (đã qua _crmOrderRowToObj_: items là mảng). catalog: data/amis-catalog.json (hoặc null).
// Trả { rows: [[39 ô]...], warnings: [{orderId, code, msg}], skipped: [{orderId, why}], vouchers: n }.
function amisBuildRows_(orders, over, catalog) {
  var cfg = amisCfg_(over), rows = [], warnings = [], skipped = [], seq = Number(cfg.voucherStart) || 0, vouchers = 0;
  var byCode = {}, skipSet = {}, i;
  ((catalog && catalog.items) || []).forEach(function (it) { byCode[String(it.code).toUpperCase()] = it; });
  (cfg.skipStatus || []).forEach(function (s) { skipSet[amisFold_(s)] = 1; });
  function warn(o, code, msg) { warnings.push({ orderId: o.orderId, code: code, msg: msg }); }
  (orders || []).forEach(function (o) {
    if (!o) return;
    if (skipSet[amisFold_(o.status)]) { skipped.push({ orderId: o.orderId, why: 'Đơn ' + o.status }); return; }
    var items = o.items || [];
    if (!items.length) { skipped.push({ orderId: o.orderId, why: 'Đơn không có sản phẩm' }); return; }
    var phone = String(o.phone || ''), name = String(o.custName || o.recvName || '').trim(), pay = amisPayText_(o);
    var mtk = amisMtk_(o.source, catalog), kho = amisKho_(o.warehouse, mtk, cfg, catalog);
    var serial = amisSerial_(o.createdAt);
    if (serial === '') { skipped.push({ orderId: o.orderId, why: 'Thiếu ngày tạo đơn' }); return; }
    var voucher; if (cfg.voucherMode === 'seq') { seq += 1; voucher = String(cfg.voucherPrefix || '') + seq; } else voucher = String(o.orderId || '');
    var nv = (cfg.nvMap && cfg.nvMap[o.saleName]) || cfg.nvDefault;
    if (o.saleName && !(cfg.nvMap && cfg.nvMap[o.saleName])) warn(o, 'NV_DEFAULT', 'Sale "' + o.saleName + '" chưa có mã NV → dùng ' + cfg.nvDefault);
    if (!phone) warn(o, 'NO_PHONE', 'Đơn thiếu SĐT (mã khách hàng)');
    var addr = mtk === 'QUAY' ? 'Khách mua hàng tại quầy' : (amisAddress_(o) || '');
    if (mtk !== 'QUAY' && !addr) warn(o, 'NO_ADDR', 'Đơn online thiếu địa chỉ');
    var who = name || phone;
    var head = [cfg.hinhThuc, cfg.pttt, 'Có', 'Có', 'Có', 'Đã lập', serial, serial, voucher, voucher, phone, name, phone, addr,
      'Bán cho người tiêu dùng - ' + who + ' - ' + phone, 'Bán hàng cho ' + who + ' ' + pay, 'Xuất kho bán hàng cho ' + phone + ' ' + pay, nv, pay, mtk, 'Không'];
    // chiết khấu: CK dòng + phần chia của CK cấp đơn theo tiền hàng sau CK dòng
    var net = items.map(function (it) { return Math.max(0, (Number(it.qty) || 0) * (Number(it.price) || 0) - (Number(it.discount) || 0)); });
    var od = amisOrderDisc_(o), share = amisSplit_(Math.min(od, net.reduce(function (a, b) { return a + b; }, 0)), net);
    items.forEach(function (it, ix) {
      var code = String(it.code || '').trim(), cat = byCode[code.toUpperCase()], q = Number(it.qty) || 0, price = Number(it.price) || 0, thanhTien = q * price;
      if (!code) warn(o, 'NO_CODE', 'Dòng "' + (it.name || '?') + '" thiếu mã hàng');
      else if (!cat) warn(o, 'NOT_IN_CATALOG', 'Mã "' + code + '" không có trong danh mục vật tư của kế toán');
      else {
        if (!cat.tkDoanhThu) warn(o, 'NO_TK_DT', 'Mã "' + code + '" chưa có TK doanh thu trong danh mục');
        if (!cat.tkGiaVon) warn(o, 'NO_TK_GV', 'Mã "' + code + '" chưa có TK giá vốn trong danh mục');
      }
      var ck = Math.min(thanhTien, (Number(it.discount) || 0) + share[ix]), pct = thanhTien > 0 ? ck * 100 / thanhTien : 0;
      rows.push(head.concat([code, cat ? cat.name : String(it.name || ''), 'không', 'Không', (cat && cat.dvt) || 'Cái', q, price, thanhTien, pct, ck,
        cfg.nganhNghe, pay, mtk, kho, '', '', cfg.maDonVi, cfg.khoanMucCP]));
    });
    function extra(code, label, amt) {   // cước chuyển phát / phụ thu: dòng hàng riêng (kế toán yêu cầu up ngay sau mã hàng)
      if (!(amt > 0)) return;
      if (!code) { warn(o, 'NO_EXTRA_CODE', label + ' ' + amt + 'đ chưa có mã hàng để xuất → BỎ QUA, kế toán thêm tay'); return; }
      var cat = byCode[String(code).toUpperCase()];
      if (!cat) warn(o, 'NOT_IN_CATALOG', 'Mã ' + label + ' "' + code + '" không có trong danh mục');
      rows.push(head.concat([code, cat ? cat.name : label, 'không', 'Không', (cat && cat.dvt) || 'Gói', 1, amt, amt, 0, 0, cfg.nganhNghe, pay, mtk, kho, '', '', cfg.maDonVi, cfg.khoanMucCP]));
    }
    extra(cfg.shipCode, 'Cước vận chuyển', Number(o.shipFee) || 0);
    extra(cfg.surchargeCode, 'Phụ thu', Number(o.surcharge) || 0);
    vouchers++;
  });
  return { rows: rows, warnings: warnings, skipped: skipped, vouchers: vouchers };
}
// ── DỰNG SHEET 'Ban hang' ĐÚNG BỐ CỤC MẪU (dòng 1 tiêu đề, 2–6 hướng dẫn, 7 nhóm cột + tổng SUBTOTAL, 8 tiêu đề cột, dữ liệu từ dòng 9) ──
// Trả đối tượng sheet kiểu SheetJS ({A1:{t,v,f,z},..., '!ref'}) — không cần thư viện để dựng, chỉ cần XLSX.utils.book_append_sheet + writeFile.
// Cột xám của mẫu: Tỷ lệ CK (cột AD) là CÔNG THỨC =IF(AE=0,0,AE/AC*100); dòng 7 là SUBTOTAL số lượng/thành tiền/CK → giữ đúng như mẫu.
function amisColName_(c) { var s = ''; c++; while (c > 0) { var m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; }
var AMIS_TITLE_ROWS = ['FILE MẪU CHỨNG TỪ BÁN HÀNG ĐỂ NHẬP VÀO PHẦN MỀM AMIS ACCOUNTING', 'Hướng dẫn:', '- Điền dữ liệu vào các cột tương ứng trên file này',
  '- Các cột có dấu (*) là những cột bắt buộc', '- Nếu muốn nhập nhiều thông tin hơn người dùng có thể tải mẫu đầy đủ/hoặc tự thêm cột trên mẫu cơ bản', '- Các dòng dữ liệu phía dưới chỉ là ví dụ minh họa'];
function amisBuildSheet_(rows) {
  var ws = {}, n = (rows || []).length, last = 8 + n, r, c, i;
  function put(row, col, cell) { ws[amisColName_(col) + (row + 1)] = cell; }
  for (i = 0; i < AMIS_TITLE_ROWS.length; i++) put(i, 0, { t: 's', v: AMIS_TITLE_ROWS[i] });
  put(6, 21, { t: 's', v: 'Chi tiết hàng tiền' }); put(6, 34, { t: 's', v: 'Chi tiết giá vốn' });
  [26, 28, 30].forEach(function (col) {   // SUBTOTAL(9, ...) = tổng cột (bỏ qua dòng bị lọc) — như dòng 7 của mẫu
    var s = 0; for (i = 0; i < n; i++) s += Number(rows[i][col]) || 0;
    var L = amisColName_(col); put(6, col, { t: 'n', v: s, f: 'SUBTOTAL(9,' + L + '9:' + L + Math.max(9, last) + ')' });
  });
  for (c = 0; c < AMIS_HEADERS.length; c++) put(7, c, { t: 's', v: AMIS_HEADERS[c] });
  for (i = 0; i < n; i++) {
    r = 8 + i;
    for (c = 0; c < AMIS_HEADERS.length; c++) {
      var v = rows[i][c], x = r + 1;
      if (c === 29) { var th = Number(rows[i][28]) || 0, ck = Number(rows[i][30]) || 0; put(r, c, { t: 'n', v: ck === 0 ? 0 : ck / th * 100, f: 'IF(AE' + x + '=0,0,AE' + x + '/AC' + x + '*100)' }); continue; }
      if (v === '' || v == null) continue;
      if (c === 6 || c === 7) put(r, c, { t: 'n', v: Number(v), z: 'dd/mm/yyyy' });
      else if (typeof v === 'number') put(r, c, { t: 'n', v: v });
      else put(r, c, { t: 's', v: String(v) });   // SĐT/mã luôn là chữ (giữ số 0 đầu)
    }
  }
  ws['!ref'] = 'A1:' + amisColName_(AMIS_HEADERS.length - 1) + last;
  return ws;
}

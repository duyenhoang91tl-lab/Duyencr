//  ĐƠN POS — CHỈ XEM (Duyên 27/11/2026: chi tiết đơn CRM và đơn POS chỉ để XEM, KHÔNG gộp chung 1 danh sách).
//  Nguồn: sheet "dữ liệu đơn" (export từ Pancake POS) qua readDonChiTiet_ (cache 90s). CRM KHÔNG ghi vào sheet này; action này cũng KHÔNG ghi gì.
//  Dữ liệu POS KHÔNG có: người nhận/địa chỉ, ĐVVC/mã vận đơn, phí ship/phụ thu, tách giảm giá, thuế → không trả những trường đó.
//  Dòng sản phẩm tách từ 3 chuỗi nối (tên ',' | mã ';' | SL ','); ghép theo VỊ TRÍ chỉ khi số phần tử khớp nhau (tên có dấu phẩy sẽ lệch → lineMismatch).
//  Action: GET posOrders {token, phone?, from?, to?, limit?}. Phạm vi xem dùng ĐÚNG luật của Đơn CRM (_crmScopeFor_/_crmCanSee_) theo tên sale trong cột Thẻ.
// ═══════════════════════════════════════════════════════════════
var POSORDER_SECTION_ = 1;
var POS_ORDER_GET_ACTIONS_ = { posOrders: 1 };
function _posSplit_(s, sep) { return String(s == null ? '' : s).split(sep).map(function (x) { return String(x).replace(/^\s+|\s+$/g, ''); }).filter(String); }
// Tách dòng sản phẩm của 1 đơn POS. Trả { items:[{code,name,qty}], lineMismatch }.
function _posOrderItems_(r) {
  var codes = _posSplit_(r.maSanPham, ';'), names = _posSplit_(r.sanPham, ','), qtys = _posSplit_(r.soLuong, ',').map(function (x) { var n = Math.floor(_crmNum_(x)); return n >= 1 ? n : 1; });
  var nn = names.length, nc = codes.length, nq = qtys.length, items = [], i;
  if (nn && nq === nn && (nc === 0 || nc === nn)) {
    for (i = 0; i < nn; i++) items.push({ code: codes[i] || '', name: names[i], qty: qtys[i] });
    return { items: items, lineMismatch: false };
  }
  if (nc === 1 && nq === 1) return { items: [{ code: codes[0], name: String(r.sanPham || '').replace(/^\s+|\s+$/g, ''), qty: qtys[0] }], lineMismatch: nn > 1 };   // 1 sản phẩm mà tên có dấu phẩy → giữ nguyên chuỗi tên
  if (nc && nq === nc) {   // tên lệch (vd tên có dấu phẩy) nhưng mã + SL khớp → hiện mã + SL, tên gốc nằm ở productRaw
    for (i = 0; i < nc; i++) items.push({ code: codes[i], name: '', qty: qtys[i] });
    return { items: items, lineMismatch: true };
  }
  var raw = String(r.sanPham || '').replace(/^\s+|\s+$/g, '') || codes.join('; ');
  if (!raw) return { items: [], lineMismatch: false };
  var sum = 0; qtys.forEach(function (q) { sum += q; });
  return { items: [{ code: codes.join('; '), name: raw, qty: sum }], lineMismatch: true };
}
// 1 dòng "dữ liệu đơn" (đã qua _donConvertRows_ + posRow) → dạng hiển thị. Hàm thuần.
function _posOrderToView_(r) {
  var dt = parseVNDate_(r.ngayTaoDon), it = _posOrderItems_(r), sales = _donSaleNamesFromThe_(r.theSale);
  var total = Number(r.giaTriSauGiam) || 0, list = Number(r.giaNiemYet) || 0, q = 0;
  it.items.forEach(function (x) { q += x.qty; });
  var mCode = /\bM\d{4,7}\b/.exec(String(r.ghiChu || '')), posId = String(r.posId || '').trim();   // posId = cot T sheet 'pos' (ma don POS that); don cu chi co ma trong ghi chu
  return { source: 'pos', orderId: 'POS-R' + (r.posRow || ''), posRow: r.posRow || 0, orderCode: posId || (mCode ? mCode[0] : ''), posId: posId, maBoDem: String(r.maBoDem || '').trim(), date: dt ? _vnYmd_(dt) : '', dateRaw: String(r.ngayTaoDon || ''),
    custName: String(r.khachHang || ''), phone: normPhone_(String(r.soDienThoai || '')), saleName: sales.join(', '), marketer: String(r.marketer || ''), nguon: String(r.nguonDon || ''),
    status: String(r.trangThai || ''), items: it.items, itemCount: it.items.length, qty: q, lineMismatch: it.lineMismatch, productRaw: String(r.sanPham || ''),
    listTotal: list, discount: list > 0 ? Math.max(0, list - total) : 0, total: total, cod: Number(r.cod) || 0, paid: Number(r.tienTraTruoc) || 0, note: String(r.ghiChu || '') };
}
// Nguon cua man "Don POS" (CHI XEM): giong nguon bao cao khi bat POS_SOURCE (don cu truoc POS_FROM + don sheet 'pos' tu POS_FROM) — nhung KHONG phu thuoc cong tac, de Duyen tra doi chieu (vd M49578) TRUOC khi bat. Khong doi bao cao.
function _posViewSource_() {
  var rows = readDonChiTiet_(), cfg = _posSourceCfg_();
  if (cfg.on) return rows;   // da gop theo POS_SOURCE
  try {
    var pi = _donReadSheetItems_(POS_ORDERS_SHEET, POS_ROW_OFFSET_);
    if (!pi.length) return rows;
    return _donMergeBySource_(rows, pi, _donYmdNum_(cfg.from.slice(8, 10) + '/' + cfg.from.slice(5, 7) + '/' + cfg.from.slice(0, 4)));
  } catch (e) { return rows; }
}
function posOrderDoGet_(action, p) {
  try {
    var a = _khoAuth_(p); if (a.err) return a.err;
    var sc = _crmScopeFor_(a.user), ph = p && p.phone ? normPhone_(String(p.phone)) : '';
    var from = _crmStr_(p && p.from, 10), to = _crmStr_(p && p.to, 10), limit = Math.max(1, Math.min(500, parseInt(p && p.limit, 10) || 100));
    var rows = [], src = _posViewSource_();
    for (var i = 0; i < src.length; i++) {
      var r = src[i];
      if (ph && normPhone_(String(r.soDienThoai || '')) !== ph) continue;
      var v = _posOrderToView_(r);
      if ((from || to) && !v.date) continue;
      if (from && v.date < from) continue; if (to && v.date > to) continue;
      if (!_crmCanSee_(sc, { createdBy: '', saleName: v.saleName })) continue;
      rows.push(v);
    }
    rows.sort(function (x, y) { return x.date < y.date ? 1 : x.date > y.date ? -1 : (y.posRow - x.posRow); });
    return jsonOut_({ ok: true, scope: sc.level, total: rows.length, orders: rows.slice(0, limit) });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi doc don POS: ' + (err && err.message || err) }); }
}

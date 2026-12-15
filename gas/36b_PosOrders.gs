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
  var mCode = /\bM\d{4,7}\b/.exec(String(r.ghiChu || ''));
  return { source: 'pos', orderId: 'POS-R' + (r.posRow || ''), posRow: r.posRow || 0, orderCode: mCode ? mCode[0] : '', date: dt ? _vnYmd_(dt) : '', dateRaw: String(r.ngayTaoDon || ''),
    custName: String(r.khachHang || ''), phone: normPhone_(String(r.soDienThoai || '')), saleName: sales.join(', '), marketer: String(r.marketer || ''), nguon: String(r.nguonDon || ''),
    status: String(r.trangThai || ''), items: it.items, itemCount: it.items.length, qty: q, lineMismatch: it.lineMismatch, productRaw: String(r.sanPham || ''),
    listTotal: list, discount: list > 0 ? Math.max(0, list - total) : 0, total: total, cod: Number(r.cod) || 0, paid: Number(r.tienTraTruoc) || 0, note: String(r.ghiChu || '') };
}
function posOrderDoGet_(action, p) {
  try {
    var a = _khoAuth_(p); if (a.err) return a.err;
    var sc = _crmScopeFor_(a.user), ph = p && p.phone ? normPhone_(String(p.phone)) : '';
    var from = _crmStr_(p && p.from, 10), to = _crmStr_(p && p.to, 10), limit = Math.max(1, Math.min(500, parseInt(p && p.limit, 10) || 100));
    var rows = [], src = readDonChiTiet_();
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

// ═══════════ MÃ BỐC THĂM TRÚNG THƯỞNG — B1: SỐ MÃ TÍNH TỪ SẢN PHẨM CỦA ĐƠN (Duyên 15/12/2026) ═══════════
// Kế hoạch: docs/KE-HOACH-MA-BOC-THAM.md. Sale nhập SĐT + ngày + SỐ MÃ khi CHƯA có đơn; khi đơn POS lên, số mã ĐƯỢC PHÉP của đơn = luckyCountLines_(dòng đơn POS) → mã active tối đa bằng số này.
// Tái dùng ĐÚNG phân loại của chương trình thưởng (_bcLineCls_/_bcGuess_, map Settings 'bonusProductMap'): skip (bi vàng, dây thép, dịch vụ…) và gift (quà/combo/bảo hành…) = 0 mã.
// Luật (Settings 'luckyRules', admin chỉnh): tối đa 5 mã/đơn; vòng chuỗi theo SỐ CHUỖI (3 → 2 mã, 5 → 3 mã); nhiều dòng vòng trong 1 đơn = 1 vòng mix (lấy dòng cao nhất); charm đi kèm vòng = 0;
// sản phẩm khác = 1 mã/cái (nhẫn, lắc tay, mặt cổ…); từ khoá bỏ riêng (mặc định "dây chuyền vàng") = 0.
var LUCKY_DEFAULT_RULES_ = { maxPerOrder: 5, chuoi: { '1': 1, '2': 1, '3': 2, '4': 2, '5': 3 }, chuoiMore: 3, vongUnknown: 1, skipKeywords: ['day chuyen vang'] };
function luckyRulesParse_(raw) {
  var D = LUCKY_DEFAULT_RULES_, r = { maxPerOrder: D.maxPerOrder, chuoi: {}, chuoiMore: D.chuoiMore, vongUnknown: D.vongUnknown, skipKeywords: D.skipKeywords.slice() }, o = null;
  Object.keys(D.chuoi).forEach(function (k) { r.chuoi[k] = D.chuoi[k]; });
  try { o = typeof raw === 'string' ? JSON.parse(raw || 'null') : raw; } catch (e) { o = null; }
  if (!o || typeof o !== 'object') return r;
  var n = function (v, lo, hi, d) { v = Math.floor(Number(v)); return (isFinite(v) && v >= lo && v <= hi) ? v : d; };
  r.maxPerOrder = n(o.maxPerOrder, 1, 50, r.maxPerOrder); r.chuoiMore = n(o.chuoiMore, 0, 50, r.chuoiMore); r.vongUnknown = n(o.vongUnknown, 0, 50, r.vongUnknown);
  if (o.chuoi && typeof o.chuoi === 'object') Object.keys(o.chuoi).forEach(function (k) { if (/^\d{1,2}$/.test(k)) { var v = n(o.chuoi[k], 0, 50, -1); if (v >= 0) r.chuoi[String(Number(k))] = v; } });
  if (Array.isArray(o.skipKeywords)) r.skipKeywords = o.skipKeywords.map(function (x) { return _bcFold_(x); }).filter(Boolean);
  return r;
}
function _luckyChuoiN_(name) {   // "Vòng chuỗi 5" / "5 chuỗi" / "chuoi5" → 5; không có → 0
  var t = _bcFold_(name), m = /(\d{1,2})\s*chuoi/.exec(t) || /chuoi\s*(\d{1,2})/.exec(t);
  return m ? Number(m[1]) : 0;
}
// lines: [{code, name, qty}]; map: bonusProductMap (hoặc {}); rules: luckyRulesParse_ đã chuẩn hoá (hoặc raw). Trả { total, capped, max, detail:[{name,qty,cls,codes,why}] }.
function luckyCountLines_(lines, map, rules) {
  var R = (rules && rules.chuoi && rules.skipKeywords) ? rules : luckyRulesParse_(rules), det = [], hasVong = false, vongBest = -1, vongIdx = -1, sum = 0;
  (lines || []).forEach(function (l) { if (_luckyIsVong_(l, map, R)) hasVong = true; });
  (lines || []).forEach(function (l) {
    var name = String((l && l.name) || ''), qty = Math.max(0, Math.floor(Number(l && l.qty)) || 0) || ((l && l.qty === undefined) ? 1 : 0), f = _bcFold_(name), d = { name: name, qty: qty, cls: '', codes: 0, why: '' };
    det.push(d);
    if (!qty) { d.cls = 'zero'; d.why = 'so luong 0'; return; }
    var skipKw = R.skipKeywords.some(function (k) { return k && f.indexOf(k) >= 0; });
    var cls = _bcLineCls_(l && l.code, name, map || {}).cls; d.cls = skipKw ? 'skip' : cls;
    if (skipKw) { d.why = 'tu khoa bo'; return; }
    if (cls === 'skip' || cls === 'gift') { d.why = cls === 'gift' ? 'qua tang' : 'khong tinh (bi vang/dich vu…)'; return; }
    if (cls === 'charm') { if (hasVong) { d.why = 'charm di kem vong'; return; } d.codes = qty; d.why = 'charm le'; sum += d.codes; return; }
    if (cls === 'vong') {
      var n = _luckyChuoiN_(name), per = n ? (R.chuoi[String(n)] != null ? R.chuoi[String(n)] : R.chuoiMore) : R.vongUnknown;
      d.codes = per * qty; d.why = n ? ('vong chuoi ' + n + ' = ' + per + '/cai') : 'vong khong ro so chuoi';
      if (d.codes > vongBest) { if (vongIdx >= 0) det[vongIdx].why += ' (vong mix: chi tinh 1 vong, dong nay thua)'; vongBest = d.codes; vongIdx = det.length - 1; }
      return;
    }
    d.codes = qty; d.why = 'san pham 1 ma/cai'; sum += d.codes;
  });
  // vòng mix: chỉ tính dòng vòng cao nhất
  det.forEach(function (d, i) { if (d.cls === 'vong') { if (i === vongIdx) sum += d.codes; else { d.why += ' (vong mix: tinh 1 vong)'; d.codes = 0; } } });
  var total = Math.min(sum, R.maxPerOrder);
  return { total: total, capped: sum > R.maxPerOrder, max: R.maxPerOrder, detail: det };
}
function _luckyIsVong_(l, map, R) { var name = String((l && l.name) || ''); var f = _bcFold_(name); if (R.skipKeywords.some(function (k) { return k && f.indexOf(k) >= 0; })) return false; return _bcLineCls_(l && l.code, name, map || {}).cls === 'vong'; }

// ═══════════ MÃ BỐC THĂM — B2a: SINH MÃ (hàm thuần) ═══════════
// Mã = "T" + tháng (1–12, không đệm 0) + "-" + 6 ký tự; bảng ký tự bỏ I, O, 0, 1 cho dễ đọc/gõ. VD "T12-K7M2QX".
// existing: mảng hoặc object (khoá = mã) các mã ĐÃ CÓ trong sheet — so sánh KHÔNG phân biệt hoa/thường. month: 1–12. rng: () => [0,1) (mặc định Math.random, tiêm để test).
var LUCKY_CODE_CHARS_ = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function luckyGenCodes_(existing, n, month, rng) {
  n = Math.floor(Number(n)); month = Math.floor(Number(month));
  if (!(n >= 1 && n <= 10)) throw new Error('So ma phai tu 1 den 10.');
  if (!(month >= 1 && month <= 12)) throw new Error('Thang khong hop le.');
  var rand = typeof rng === 'function' ? rng : Math.random, used = {};
  if (Array.isArray(existing)) existing.forEach(function (c) { used[String(c).toUpperCase()] = 1; });
  else if (existing && typeof existing === 'object') Object.keys(existing).forEach(function (c) { used[String(c).toUpperCase()] = 1; });
  var out = [], tries = 0, prefix = 'T' + month + '-';
  while (out.length < n) {
    if (++tries > 5000) throw new Error('Khong sinh duoc ma khong trung (thu 5000 lan).');
    var s = '';
    for (var i = 0; i < 6; i++) { var k = Math.floor(rand() * LUCKY_CODE_CHARS_.length); if (!(k >= 0)) k = 0; s += LUCKY_CODE_CHARS_.charAt(Math.min(k, LUCKY_CODE_CHARS_.length - 1)); }
    var code = prefix + s;
    if (used[code]) continue;
    used[code] = 1; out.push(code);
  }
  return out;
}

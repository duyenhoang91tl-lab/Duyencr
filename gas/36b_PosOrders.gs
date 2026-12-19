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
    listTotal: list, discount: list > 0 ? Math.max(0, list - total) : 0, total: total, cod: Number(r.cod) || 0, paid: Number(r.tienTraTruoc) || 0, note: String(r.ghiChu || ''), tracking: String(r.maVanDon || ''), carrier: String(r.donViVC || '') };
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

// ═══════════ MÃ BỐC THĂM — B2b: ACTION luckyCreate + SHEET "Mã bốc thăm" ═══════════
// Sale (web CRM / Pancake AI / Zalo AI) nhập SĐT + ngày + số mã khi CHƯA có đơn → sinh mã trạng thái `cho`. Kích hoạt theo đơn POS ở B3.
// Người gọi: _tplCaller_ (token web > khoá extension > ẩn danh). Ẩn danh bị từ chối. Admin (role admin) mới được force:true tạo thêm lô trùng.
var SH_LUCKY_ = 'Mã bốc thăm';
// FILE GOOGLE SHEET RIÊNG chỉ để lưu mã bốc thăm (Duyên 16/12/2026: "mã bốc thăm chỉ lưu sheet này thôi") — để mọi người theo dõi mà không phải mở file CRM chính.
// Cần: tài khoản chạy Apps Script (chủ Web App) có quyền CHỈNH SỬA file này. Muốn đổi file khác: sửa 1 dòng ID rồi deploy lại.
var LUCKY_SS_ID = '1WSlVLzH_PKaNJBwif_Pe2xYyxFBiNyIkGAE7LBm5d-U';
function getLuckySS_() { return _rptMemo_('ss:lucky', function () { return SpreadsheetApp.openById(LUCKY_SS_ID); }); }
// CHẠY TAY 1 LẦN trong Apps Script Editor nếu trước đây đã lỡ tạo mã ở file CRM chính: chép 2 sheet "Mã bốc thăm" + "Lịch sử bốc thăm" sang file riêng
// (chỉ chép khi sheet đích còn TRỐNG, không bao giờ ghi đè; không xoá bản cũ). Xem kết quả ở Logger.
function luckyChuyenSangSheetMoi() {
  var out = {};
  [[SH_LUCKY_, LUCKY_HEADERS_], [SH_LUCKY_DRAW_, LUCKY_DRAW_HEADERS_]].forEach(function (x) {
    var old = getCrmSS_().getSheetByName(x[0]), dst = getSheet_(x[0], x[1]);
    if (!old || old.getLastRow() < 2) { out[x[0]] = 'khong co du lieu cu'; return; }
    if (dst.getLastRow() >= 2) { out[x[0]] = 'bo qua: sheet moi da co du lieu'; return; }
    var n = old.getLastRow() - 1, vals = old.getRange(2, 1, n, x[1].length).getValues();
    var rg = dst.getRange(2, 1, n, x[1].length); rg.setNumberFormat('@'); rg.setValues(vals); out[x[0]] = 'da chep ' + n + ' dong';
  });
  Logger.log(JSON.stringify(out)); return out;
}
var LUCKY_HEADERS_ = ['code', 'phone', 'name', 'saleName', 'orderDate', 'batchId', 'idx', 'createdAt', 'createdBy', 'status', 'posOrderId', 'activatedAt', 'month', 'note'];
var LUCKY_POST_ACTIONS_ = { luckyCreate: 1, luckyRequest: 1, luckyDecide: 1, luckyActivateNow: 1, luckyDraw: 1, luckyMarkWon: 1, luckyByPhone: 1 };
var LUCKY_GET_ACTIONS_ = { luckyList: 1, luckyReqList: 1 };
// ô ngày trong sheet có thể là chuỗi yyyy-MM-dd hoặc Date (nếu ai đó đổi định dạng ô) → luôn trả yyyy-MM-dd
function _luckyCellYmd_(v) {
  if (v instanceof Date) return _vnYmd_(v);
  var s = String(v == null ? '' : v).trim(), m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[1] + '-' + m[2] + '-' + m[3] : '';
}
// yyyy-MM-dd thật (loại 2026-02-31); trả chuỗi chuẩn hoặc ''
function _luckyNormYmd_(s) {
  var m = String(s == null ? '' : s).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]), t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return '';
  return m[0];
}
function _luckyText_(codes) {
  var lines = ['Em gửi chị ' + codes.length + ' mã bốc thăm trúng thưởng sau nhé:'];
  codes.forEach(function (c, i) { lines.push((i + 1) + '. ' + c); });
  lines.push('Chúc chị may mắn và mang về giải thưởng cao nhất.');
  return lines.join('\n');
}
// Pancake AI / Zalo AI KHONG can khoa extension (Duyen 17/12/2026): request tu extension (src=pancake|zalo) khong token, khong khoa hop le
// van tao ma duoc NEU ten CS panel gui (userName/saleName) la 1 tai khoan CRM DANG HOAT DONG (khop username / ho ten / bi danh `names`, khong phan biet hoa-thuong, du khoang trang).
// Khong dung duong nay cho web (src rong/web/other chi vao bang token), khong cap quyen admin (priv=false nen force chi admin). Cong tac cuc bo: Settings luckyRequireKey = 1/true/yes/on -> bat buoc token/khoa nhu cu.
function _luckyExtNoKey_(d) {
  var src = String((d && d.src) || '').trim().toLowerCase();
  if (src !== 'pancake' && src !== 'zalo') return null;
  var req = ''; try { req = String(getSetting_('luckyRequireKey') || '').trim().toLowerCase(); } catch (e0) { req = ''; }
  if (req === '1' || req === 'true' || req === 'yes' || req === 'on') return null;
  var fold = function (x) { return String(x || '').replace(/\s+/g, ' ').trim().toLowerCase(); };
  var nm = fold((d && (d.userName || d.saleName)) || '');
  if (!nm) return null;
  var us = []; try { us = _chatActiveUsers_(); } catch (e1) { us = []; }
  for (var i = 0; i < us.length; i++) {
    var u = us[i], cands = [u.username, u.name].concat(Array.isArray(u.names) ? u.names : []);
    for (var j = 0; j < cands.length; j++) {
      if (fold(cands[j]) === nm) return { role: 'ext', name: String(u.name || u.username || '').replace(/\s+/g, ' ').trim().slice(0, 60), priv: false, via: 'ext-nokey' };
    }
  }
  return null;
}
// 1 SĐT = 1 KHÁCH = 1 TÊN (Duyên 2026-12-18): tên khách là tên của lần nhập ĐẦU TIÊN có tên cho SĐT đó; sale nhập cùng SĐT với tên khác vẫn chỉ tính cho khách đầu (tên mới KHÔNG tạo khách mới / không đổi tên).
function _luckyFoldName_(x) { return String(x == null ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').replace(/\s+/g, ' ').trim().toLowerCase(); }
// HÀM THUẦN: vals (dòng sheet theo LUCKY_HEADERS_, thứ tự tạo) → { sđt chuẩn: tên đầu tiên khác rỗng }
function luckyFirstNameMap_(vals) {
  var m = {};
  (vals || []).forEach(function (r) {
    var ph = normPhone_(String(r[1] == null ? '' : r[1])), nm = String(r[2] == null ? '' : r[2]).replace(/\s+/g, ' ').trim();
    if (ph && nm && m[ph] === undefined) m[ph] = nm;
  });
  return m;
}
// Mã đang chờ/active của CÙNG SĐT + CÙNG ngày lên đơn (= lô đã tồn tại).
function _luckyDupCodes_(vals, phone, date) {
  var out = [];
  (vals || []).forEach(function (r) {
    var st = String(r[9] || '').trim().toLowerCase();
    if (normPhone_(String(r[1] || '')) === phone && _luckyCellYmd_(r[4]) === date && (st === 'cho' || st === 'active')) out.push(String(r[0]));
  });
  return out;
}
// Sinh + GHI 1 lô mã (gọi trong LockService). o: {phone,date,n,given,sale,whoName,note}. Tên khách luôn là tên khách ĐẦU của SĐT (xem luckyFirstNameMap_).
function _luckyAppendBatch_(sh, last, vals, o) {
  var existingCodes = (vals || []).map(function (r) { return String(r[0] || ''); });
  var codes = luckyGenCodes_(existingCodes, o.n, Number(o.date.slice(5, 7)));
  var now = new Date(), batchId = 'LB' + Utilities.formatDate(now, 'GMT+7', 'yyMMddHHmmss') + String(Math.floor(Math.random() * 900 + 100));
  var given = String(o.given || '').replace(/\s+/g, ' ').trim().slice(0, 80), sale = String(o.sale || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  var firstName = luckyFirstNameMap_(vals)[o.phone] || '', name = firstName || given;   // đã có khách đầu cho SĐT này → luôn dùng tên đó
  var nameNote = (firstName && given && _luckyFoldName_(firstName) !== _luckyFoldName_(given)) ? { kept: firstName, ignored: given } : null;
  var month = o.date.slice(0, 7), iso = now.toISOString();
  var noteTxt = [o.note || '', nameNote ? 'ten nhap "' + nameNote.ignored + '" khac khach dau "' + nameNote.kept + '" -> tinh cho khach dau' : ''].filter(Boolean).join('; ').slice(0, 200);
  var rows = codes.map(function (c, i) { return [c, o.phone, name, sale, o.date, batchId, i + 1, iso, o.whoName || '', 'cho', '', '', month, noteTxt]; });
  var rng = sh.getRange(last + 1, 1, rows.length, LUCKY_HEADERS_.length);
  if (rng.setNumberFormat) rng.setNumberFormat('@');   // giữ nguyên SĐT 0xxx, ngày yyyy-MM-dd, mã dạng chữ (không bị Sheets tự đổi kiểu)
  rng.setValues(rows);
  return { batchId: batchId, codes: codes, name: name, nameNote: nameNote };
}
function luckyCreate_(d) {
  try {
    d = d || {};
    var who = _tplCaller_(d.token, d.ek, d.userName || d.saleName, d.src);
    if (who.via === 'none') who = _luckyExtNoKey_(d) || who;   // Pancake/Zalo AI khong can khoa (xem _luckyExtNoKey_)
    if (who.via === 'none') return jsonOut_({ ok: false, error: 'Can dang nhap hoac khoa extension hop le.', code: 'AUTH' });
    var phone = normPhone_(String(d.phone || ''));
    if (!/^0\d{9,10}$/.test(phone)) return jsonOut_({ ok: false, error: 'SDT khong hop le.', code: 'PHONE' });
    var date = _luckyNormYmd_(d.date);
    if (!date) return jsonOut_({ ok: false, error: 'Ngay phai dang yyyy-MM-dd.', code: 'DATE' });
    var nRaw = Number(d.n), n = Math.floor(nRaw);
    if (!(nRaw === n && n >= 1 && n <= 10)) return jsonOut_({ ok: false, error: 'So ma phai tu 1 den 10.', code: 'N' });
    var force = d.force === true && who.priv === true;
    var lock = LockService.getScriptLock();
    try { lock.waitLock(15000); } catch (e) { return jsonOut_({ ok: false, error: 'He thong ban, thu lai.', code: 'BUSY' }); }
    try {
      var sh = getSheet_(SH_LUCKY_, LUCKY_HEADERS_), last = sh.getLastRow(), vals = last < 2 ? [] : sh.getRange(2, 1, last - 1, LUCKY_HEADERS_.length).getValues();
      var dup = _luckyDupCodes_(vals, phone, date);
      if (dup.length && !force) return jsonOut_({ ok: false, error: 'Khach nay da co ' + dup.length + ' ma cho ngay ' + date + '.', code: 'DUP', existing: dup });
      var b = _luckyAppendBatch_(sh, last, vals, { phone: phone, date: date, n: n, given: d.name, sale: d.saleName || who.name, whoName: who.name, note: force && dup.length ? 'force: them lo khi da co ' + dup.length + ' ma' : '' });
      return jsonOut_({ ok: true, batchId: b.batchId, codes: b.codes, text: _luckyText_(b.codes), name: b.name, nameNote: b.nameNote });
    } finally { try { lock.releaseLock(); } catch (e2) {} }
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi tao ma boc tham.', code: 'ERR' }); }
}
// ═══════════ MÃ BỐC THĂM — DUYỆT THÊM MÃ (Duyên 2026-12-19) ═══════════
// NGUYÊN NHÂN GỐC: khách cùng SĐT + cùng ngày có thể mua 2–3 đơn (hoặc mua thêm sản phẩm sau khi đã có mã) nhưng luckyCreate_ chỉ chặn DUP và chỉ admin "force" được, sale không có đường hợp lệ để xin thêm mã.
// Luồng: lô ĐÃ TỒN TẠI (DUP) → sale gửi YÊU CẦU kèm LÝ DO (vd "mua thêm 1 nhẫn") → thông báo về mọi tài khoản admin → admin DUYỆT thì MỚI sinh lô mã mới (trạng thái `cho`, tên = khách đầu), TỪ CHỐI thì không sinh mã. Người gửi nhận thông báo kết quả.
// Sheet "Duyệt mã bốc thăm": reqId, phone, name, saleName, date, n, reason, status(cho_duyet|duyet|tu_choi), createdAt, createdBy, decidedBy, decidedAt, decideNote, batchId, codes.
var SH_LUCKY_REQ_ = 'Duyệt mã bốc thăm';
var LUCKY_REQ_HEADERS_ = ['reqId', 'phone', 'name', 'saleName', 'date', 'n', 'reason', 'status', 'createdAt', 'createdBy', 'decidedBy', 'decidedAt', 'decideNote', 'batchId', 'codes'];
var LUCKY_REQ_ST_ = { cho_duyet: 1, duyet: 1, tu_choi: 1 };
function _luckyFoldUser_(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim().toLowerCase(); }
// username các tài khoản (đang hoạt động) khớp 1 tên/bí danh; role='admin' → chỉ admin
function _luckyUsernames_(nameOrNull, adminOnly) {
  var out = [];
  try {
    var users = readUsers_(getCrmSS_().getSheetByName(SH_USER)) || [], key = _luckyFoldUser_(nameOrNull);
    users.forEach(function (u) {
      if (!u || u.active === false) return;
      if (adminOnly && _roleBase_(u.role) !== 'admin') return;
      if (nameOrNull != null) { var al = [u.name, u.username].concat(u.names || []).map(_luckyFoldUser_); if (!key || al.indexOf(key) < 0) return; }
      if (out.indexOf(String(u.username)) < 0) out.push(String(u.username));
    });
  } catch (e) { out = []; }
  return out;
}
// Thông báo hệ thống (chuông). kind: luckyreq | luckydec; refType 'lucky', refId = reqId. Lỗi thông báo KHÔNG được làm hỏng việc chính.
function _luckyNotify_(to, fromName, kind, reqId, text) {
  try {
    if (!to || !to.length) return 0;
    var sh = getSheet_(SH_NOTIF, NOTIF_HEADERS), now = new Date().toISOString(), snip = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    var rows = to.map(function (u, i) { return ['nt_' + Date.now() + '_lk' + i + '_' + Math.floor(Math.random() * 1000), String(u), String(fromName || 'Hệ thống'), kind, 'lucky', String(reqId), '', snip, now, '']; });
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, NOTIF_HEADERS.length).setValues(rows);
    return rows.length;
  } catch (e) { return 0; }
}
function _luckyDmy_(ymd) { var m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? Number(m[3]) + '/' + Number(m[2]) + '/' + m[1] : String(ymd || ''); }
function _luckyReqObj_(r) {
  return { reqId: String(r[0] || ''), phone: normPhone_(String(r[1] || '')), name: String(r[2] || ''), saleName: String(r[3] || ''), date: _luckyCellYmd_(r[4]), n: Number(r[5]) || 0, reason: String(r[6] || ''), status: String(r[7] || '').trim().toLowerCase(),
    createdAt: r[8] instanceof Date ? r[8].toISOString() : String(r[8] || ''), createdBy: String(r[9] || ''), decidedBy: String(r[10] || ''), decidedAt: r[11] instanceof Date ? r[11].toISOString() : String(r[11] || ''), decideNote: String(r[12] || ''), batchId: String(r[13] || ''), codes: String(r[14] || '') };
}
// POST luckyRequest {token|ek, phone, date, n, name, reason}: CHỈ khi lô đã tồn tại (DUP). Lý do bắt buộc (≥5 ký tự). Mỗi (SĐT, ngày) chỉ 1 yêu cầu đang chờ.
function luckyRequest_(d) {
  try {
    d = d || {};
    var who = _tplCaller_(d.token, d.ek, d.userName || d.saleName, d.src);
    if (who.via === 'none') who = _luckyExtNoKey_(d) || who;
    if (who.via === 'none') return jsonOut_({ ok: false, error: 'Can dang nhap hoac khoa extension hop le.', code: 'AUTH' });
    var phone = normPhone_(String(d.phone || ''));
    if (!/^0\d{9,10}$/.test(phone)) return jsonOut_({ ok: false, error: 'SDT khong hop le.', code: 'PHONE' });
    var date = _luckyNormYmd_(d.date);
    if (!date) return jsonOut_({ ok: false, error: 'Ngay phai dang yyyy-MM-dd.', code: 'DATE' });
    var nRaw = Number(d.n), n = Math.floor(nRaw);
    if (!(nRaw === n && n >= 1 && n <= 10)) return jsonOut_({ ok: false, error: 'So ma phai tu 1 den 10.', code: 'N' });
    var reason = String(d.reason == null ? '' : d.reason).replace(/\s+/g, ' ').trim().slice(0, 200);
    if (reason.length < 5) return jsonOut_({ ok: false, error: 'Can ghi ly do xin them ma (it nhat 5 ky tu), vd: mua them 1 nhan.', code: 'REASON' });
    var lock = LockService.getScriptLock();
    try { lock.waitLock(15000); } catch (e) { return jsonOut_({ ok: false, error: 'He thong ban, thu lai.', code: 'BUSY' }); }
    try {
      var sh = getSheet_(SH_LUCKY_, LUCKY_HEADERS_), last = sh.getLastRow(), vals = last < 2 ? [] : sh.getRange(2, 1, last - 1, LUCKY_HEADERS_.length).getValues();
      var dup = _luckyDupCodes_(vals, phone, date);
      if (!dup.length) return jsonOut_({ ok: false, error: 'Khach nay chua co ma ngay ' + date + ' — bam Tao ma binh thuong, khong can duyet.', code: 'NODUP' });
      var rs = getSheet_(SH_LUCKY_REQ_, LUCKY_REQ_HEADERS_), rl = rs.getLastRow(), rv = rl < 2 ? [] : rs.getRange(2, 1, rl - 1, LUCKY_REQ_HEADERS_.length).getValues();
      for (var i = 0; i < rv.length; i++) { var o0 = _luckyReqObj_(rv[i]); if (o0.phone === phone && o0.date === date && o0.status === 'cho_duyet') return jsonOut_({ ok: false, error: 'Da co yeu cau cho Quan ly duyet cho khach nay ngay ' + date + '.', code: 'PENDING', reqId: o0.reqId }); }
      var given = String(d.name || '').replace(/\s+/g, ' ').trim().slice(0, 80), first = luckyFirstNameMap_(vals)[phone] || '';
      var sale = String(d.saleName || who.name || '').replace(/\s+/g, ' ').trim().slice(0, 80), now = new Date().toISOString();
      var reqId = 'LQ' + Utilities.formatDate(new Date(), 'GMT+7', 'yyMMddHHmmss') + String(Math.floor(Math.random() * 900 + 100));
      var row = [reqId, phone, first || given, sale, date, n, reason, 'cho_duyet', now, who.name || '', '', '', '', '', ''];
      var rng = rs.getRange(rl + 1, 1, 1, LUCKY_REQ_HEADERS_.length); if (rng.setNumberFormat) rng.setNumberFormat('@'); rng.setValues([row]);
      var sent = _luckyNotify_(_luckyUsernames_(null, true), who.name || sale, 'luckyreq', reqId, 'xin duyệt thêm ' + n + ' mã bốc thăm cho ' + (first || given || phone) + ' (' + phone + ') ngày ' + _luckyDmy_(date) + ' — lý do: ' + reason);
      return jsonOut_({ ok: true, reqId: reqId, status: 'cho_duyet', existing: dup, notified: sent });
    } finally { try { lock.releaseLock(); } catch (e2) {} }
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi gui yeu cau duyet.', code: 'ERR' }); }
}
// GET luckyReqList (token): admin thấy tất cả, người khác chỉ thấy yêu cầu của chính mình. Lọc status/phone, mới nhất trước, tối đa 200. KHÔNG tạo sheet.
function luckyReqList_(p) {
  try {
    p = p || {};
    var a = _khoAuth_(p); if (a.err) return a.err;
    var isAdmin = _roleBase_(a.user.role) === 'admin', me = [a.user.name, a.user.username].concat(a.user.names || []).map(_luckyFoldUser_).filter(Boolean);
    var sh = getCrmSS_().getSheetByName(SH_LUCKY_REQ_), last = sh ? sh.getLastRow() : 0;
    if (!sh || last < 2) return jsonOut_({ ok: true, isAdmin: isAdmin, counts: { cho_duyet: 0, duyet: 0, tu_choi: 0 }, rows: [] });
    var want = String(p.status || '').trim().toLowerCase(), ph = p.phone ? normPhone_(String(p.phone)) : '', rows = [], counts = { cho_duyet: 0, duyet: 0, tu_choi: 0 };
    sh.getRange(2, 1, last - 1, LUCKY_REQ_HEADERS_.length).getValues().forEach(function (r) {
      var o = _luckyReqObj_(r); if (!o.reqId || !LUCKY_REQ_ST_[o.status]) return;
      if (!isAdmin && me.indexOf(_luckyFoldUser_(o.createdBy)) < 0 && me.indexOf(_luckyFoldUser_(o.saleName)) < 0) return;
      if (ph && o.phone !== ph) return;
      counts[o.status]++;
      if (want && o.status !== want) return;
      rows.push(o);
    });
    rows.reverse();
    return jsonOut_({ ok: true, isAdmin: isAdmin, counts: counts, total: rows.length, rows: rows.slice(0, 200) });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi doc yeu cau duyet.', code: 'ERR' }); }
}
// POST luckyDecide {token, reqId, decision:'approve'|'reject', note, n?}: CHỈ admin đăng nhập web. Duyệt → sinh lô mã MỚI (không bị DUP chặn) rồi báo người gửi; từ chối → báo người gửi, không sinh mã. Mỗi yêu cầu chỉ xử lý 1 lần.
function luckyDecide_(d) {
  try {
    d = d || {};
    var su = null; try { su = d.token ? _sessUser_(d.token) : null; } catch (e0) { su = null; }
    if (!su) return jsonOut_({ ok: false, error: 'Can dang nhap.', code: 'AUTH' });
    if (_roleBase_(su.role) !== 'admin') return jsonOut_({ ok: false, error: 'Chi quan ly/admin duoc duyet.', code: 'PERM' });
    var dec = String(d.decision || '').trim().toLowerCase();
    if (dec !== 'approve' && dec !== 'reject') return jsonOut_({ ok: false, error: 'decision phai la approve hoac reject.', code: 'DECISION' });
    var reqId = String(d.reqId || '').trim(); if (!reqId) return jsonOut_({ ok: false, error: 'Thieu reqId.', code: 'REQID' });
    var note = String(d.note == null ? '' : d.note).replace(/\s+/g, ' ').trim().slice(0, 200);
    var lock = LockService.getScriptLock();
    try { lock.waitLock(15000); } catch (e) { return jsonOut_({ ok: false, error: 'He thong ban, thu lai.', code: 'BUSY' }); }
    try {
      var rs = getCrmSS_().getSheetByName(SH_LUCKY_REQ_), rl = rs ? rs.getLastRow() : 0;
      if (!rs || rl < 2) return jsonOut_({ ok: false, error: 'Khong thay yeu cau.', code: 'NOTFOUND' });
      var rv = rs.getRange(2, 1, rl - 1, LUCKY_REQ_HEADERS_.length).getValues(), at = -1;
      for (var i = 0; i < rv.length; i++) { if (String(rv[i][0]) === reqId) { at = i; break; } }
      if (at < 0) return jsonOut_({ ok: false, error: 'Khong thay yeu cau.', code: 'NOTFOUND' });
      var q = _luckyReqObj_(rv[at]);
      if (q.status !== 'cho_duyet') return jsonOut_({ ok: false, error: 'Yeu cau nay da duoc xu ly (' + q.status + ').', code: 'DONE', status: q.status });
      var who = su.name || su.username || 'admin', nowIso = new Date().toISOString(), out = { ok: true, reqId: reqId, status: dec === 'approve' ? 'duyet' : 'tu_choi' };
      var upd = rv[at].slice();
      if (dec === 'approve') {
        var nRaw = d.n == null || d.n === '' ? q.n : Number(d.n), n = Math.floor(nRaw);
        if (!(nRaw === n && n >= 1 && n <= 10)) return jsonOut_({ ok: false, error: 'So ma phai tu 1 den 10.', code: 'N' });
        var sh = getSheet_(SH_LUCKY_, LUCKY_HEADERS_), last = sh.getLastRow(), vals = last < 2 ? [] : sh.getRange(2, 1, last - 1, LUCKY_HEADERS_.length).getValues();
        var b = _luckyAppendBatch_(sh, last, vals, { phone: q.phone, date: q.date, n: n, given: q.name, sale: q.saleName, whoName: q.createdBy || who, note: ('duyet them: ' + q.reason).slice(0, 120) });
        upd[5] = n; upd[7] = 'duyet'; upd[13] = b.batchId; upd[14] = b.codes.join(',');
        out.batchId = b.batchId; out.codes = b.codes; out.text = _luckyText_(b.codes); out.name = b.name; out.nameNote = b.nameNote;
      } else { upd[7] = 'tu_choi'; }
      upd[10] = who; upd[11] = nowIso; upd[12] = note;
      var rng = rs.getRange(2 + at, 1, 1, LUCKY_REQ_HEADERS_.length); if (rng.setNumberFormat) rng.setNumberFormat('@'); rng.setValues([upd]);
      var to = _luckyUsernames_(q.createdBy, false); if (!to.length && q.saleName) to = _luckyUsernames_(q.saleName, false);
      _luckyNotify_(to, who, 'luckydec', reqId, (dec === 'approve' ? 'đã DUYỆT thêm ' + upd[5] + ' mã bốc thăm cho ' : 'đã TỪ CHỐI thêm mã bốc thăm cho ') + (q.name || q.phone) + ' (' + q.phone + ') ngày ' + _luckyDmy_(q.date) + (note ? ' — ' + note : '') + (dec === 'approve' ? ' — mã: ' + b.codes.join(', ') : ''));
      return jsonOut_(out);
    } finally { try { lock.releaseLock(); } catch (e2) {} }
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi duyet ma boc tham.', code: 'ERR' }); }
}
function luckyDoPost_(action, d) {
  if (action === 'luckyCreate') return luckyCreate_(d);
  if (action === 'luckyRequest') return luckyRequest_(d);
  if (action === 'luckyDecide') return luckyDecide_(d);
  if (action === 'luckyByPhone') return luckyByPhone_(d);
  if (action === 'luckyActivateNow') return luckyActivateAction_(d);
  if (action === 'luckyDraw') return luckyDraw_(d);
  if (action === 'luckyMarkWon') return luckyMarkWon_(d);
  return jsonOut_({ ok: false, error: 'Action khong hop le.' });
}

// ═══════════ MÃ BỐC THĂM — B5c: TRA MÃ THEO SĐT CHO NHÂN VIÊN (extension Pancake/Zalo, web) ═══════════
// NGUYÊN NHÂN GỐC tách khỏi luckyPublic: luckyPublic là action CÔNG KHAI dùng chung hạn mức 20 lượt/10 phút cho cả hệ thống (để khách tự tra) — nhân viên bấm nhiều sẽ làm KHÁCH bị chặn "quá nhiều lượt";
// và nó chỉ trả mã + trạng thái. Action này chỉ cho người có token web / khoá extension, KHÔNG dùng chung hạn mức công khai, trả thêm ngày đặt + sale tạo + mã đơn POS, kể cả mã `trung` (đã trúng).
// HÀM THUẦN: vals = dòng sheet "Mã bốc thăm" (theo LUCKY_HEADERS_). Trả null nếu SĐT sai; ngược lại { n, active, cho, huy, trung, codes:[{code,status,date,saleName,posOrderId}] } mới nhất trước, tối đa 50 mã.
function luckyLookupByPhone_(vals, phoneRaw) {
  var phone = normPhone_(String(phoneRaw == null ? '' : phoneRaw));
  if (!/^0\d{9,10}$/.test(phone)) return null;
  var out = { n: 0, active: 0, cho: 0, huy: 0, trung: 0, codes: [] }, all = [];
  (vals || []).forEach(function (r, i) {
    var code = String(r[0] == null ? '' : r[0]).trim();
    if (!code || normPhone_(String(r[1] == null ? '' : r[1])) !== phone) return;
    var st = String(r[9] == null ? '' : r[9]).trim().toLowerCase();
    if (st !== 'cho' && st !== 'active' && st !== 'huy' && st !== 'trung') return;
    all.push({ i: i, code: code, status: st, date: _luckyCellYmd_(r[4]), saleName: String(r[3] == null ? '' : r[3]), posOrderId: String(r[10] == null ? '' : r[10]) });
  });
  all.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.i - a.i; });   // ngày đặt mới nhất trước; cùng ngày: dòng sau (tạo sau) lên trước
  all.forEach(function (c) { out.n++; out[c.status]++; });
  out.codes = all.slice(0, 50).map(function (c) { return { code: c.code, status: c.status, date: c.date, saleName: c.saleName, posOrderId: c.posOrderId }; });
  return out;
}
function luckyByPhone_(d) {
  try {
    d = d || {};
    var who = _tplCaller_(d.token, d.ek, d.userName || d.saleName);
    if (who.via === 'none') return jsonOut_({ ok: false, error: 'Can dang nhap hoac khoa extension hop le.', code: 'AUTH' });
    var res = luckyLookupByPhone_(_luckyPubReadVals_(), d.phone);   // _luckyPubReadVals_ KHÔNG tạo sheet nếu thiếu (tra cứu không được ghi gì)
    if (!res) return jsonOut_({ ok: false, error: 'SDT khong hop le.', code: 'PHONE' });
    return jsonOut_(Object.assign({ ok: true }, res));
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi tra ma boc tham.', code: 'ERR' }); }
}

// ═══════════ MÃ BỐC THĂM — B3a: KHỚP LÔ VỚI ĐƠN POS (hàm thuần, chưa đọc sheet) ═══════════
// Cộng n NGÀY LÀM VIỆC (T2–T6; T7/CN không tính) vào ngày yyyy-MM-dd. VD thứ 6 + 1 = thứ 2; thứ 7 + 1 = thứ 2. Không đổi múi giờ (tính trên ngày lịch thuần, UTC).
function _luckyAddWorkDays_(ymd, n) {
  var m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  var t = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))), left = Math.max(0, Math.floor(Number(n)) || 0);
  while (left > 0) {
    t = new Date(t.getTime() + 86400000);
    var wd = t.getUTCDay();
    if (wd !== 0 && wd !== 6) left--;
  }
  return t.getUTCFullYear() + '-' + String(t.getUTCMonth() + 1).padStart(2, '0') + '-' + String(t.getUTCDate()).padStart(2, '0');
}
// batches: [{batchId, phone, orderDate:'yyyy-MM-dd', codes:[{code, idx, status:'cho'|'active'|'huy'|…, posOrderId}]}] (nên truyền CẢ mã active/huy của lô để tính hạn mức đơn và phát hiện đơn bị hủy).
// posOrders: [{id, phone, date:'yyyy-MM-dd', status:'Trạng thái đơn', lines:[{code,name,qty}]}].
// opts: { graceDays (mặc định 1, kẹp 1–5), rules (raw/đã parse), bonusMap, todayYmd }.
// Trả mảng THAY ĐỔI [{code, status, posOrderId, note}] — chỉ mã có đổi; chạy lại với kết quả đã áp dụng thì ra []. Không sửa dữ liệu đầu vào.
// Luật: đơn khớp khi cùng SĐT + ngày đơn ∈ [orderDate, orderDate + graceDays ngày làm việc] + không bị hủy/hoàn (_donHasExcludedStatus_); số mã active của 1 đơn ≤ luckyCountLines_(dòng đơn).total (tính chung cho mọi lô, kể cả mã đã active từ trước);
// mã `cho` gắn theo thứ tự idx; lô thứ k (cùng SĐT+ngày, lô duyệt thêm) ưu tiên đơn POS thứ k rồi mới tới hạn mức dư của đơn trước (POS gộp đơn); mã dư giữ `cho`, hết hạn (todayYmd > hạn) vẫn `cho` → `huy`; mã `active` mà đơn gắn bị hủy/hoàn → `huy` (đơn không còn trong posOrders thì KHÔNG đụng).
// So sánh mã đơn POS theo (tiền tố chữ, SỐ ở cuối): 'POS-R9' < 'POS-R10', 'M999' < 'M1000'.
function _luckyIdCmp_(a, b) {
  var ma = String(a).match(/^(.*?)(\d+)$/), mb = String(b).match(/^(.*?)(\d+)$/);
  if (ma && mb && ma[1] === mb[1]) { var x = Number(ma[2]), y = Number(mb[2]); if (x !== y) return x < y ? -1 : 1; }
  return a < b ? -1 : a > b ? 1 : 0;
}
function luckyMatch_(batches, posOrders, opts) {
  opts = opts || {};
  var g = Math.floor(Number(opts.graceDays)); if (!(g >= 1 && g <= 5)) g = 1;
  var R = luckyRulesParse_(opts.rules), map = opts.bonusMap || {}, today = _luckyNormYmd_(opts.todayYmd) || '';
  var changes = [];
  // 1) chuẩn hoá đơn POS, tính hạn mức
  var orders = [], byId = {};
  (posOrders || []).forEach(function (o) {
    if (!o) return;
    var id = String(o.id == null ? '' : o.id).trim(), ph = normPhone_(String(o.phone || '')), date = _luckyCellYmd_(o.date);
    if (!id || !ph || !date) return;
    var ord = { id: id, phone: ph, date: date, excluded: _donHasExcludedStatus_(o.status), quota: 0, used: 0 };
    if (!ord.excluded) ord.quota = luckyCountLines_(o.lines || [], map, R).total;
    orders.push(ord); byId[id] = ord;
  });
  orders.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : _luckyIdCmp_(a.id, b.id); });   // cùng ngày: theo SỐ THỨ TỰ thật (POS-R9 trước POS-R10)
  var bs = (batches || []).filter(Boolean).map(function (b) {
    return { b: b, phone: normPhone_(String(b.phone || '')), date: _luckyCellYmd_(b.orderDate) };
  }).filter(function (x) { return x.phone && x.date; });
  // 2) mã active mà đơn bị hủy/hoàn → huy; mã active còn hiệu lực tính vào hạn mức đơn
  bs.forEach(function (x) {
    (x.b.codes || []).forEach(function (c) {
      var st0 = String(c.status || '').trim().toLowerCase();
      if (st0 !== 'active' && st0 !== 'trung') return;
      var o = byId[String(c.posOrderId == null ? '' : c.posOrderId).trim()];
      if (!o) return;
      if (o.excluded) { if (st0 === 'active') changes.push({ code: c.code, status: 'huy', posOrderId: String(c.posOrderId), note: 'don POS ' + o.id + ' bi huy/hoan' }); return; }   // mã đã `trung` giữ nguyên dù đơn bị hủy (admin xử lý tay)
      o.used++;
    });
  });
  // 3) gắn mã `cho` — lô cũ trước, trong lô theo idx
  bs.sort(function (p, q) { return p.date < q.date ? -1 : p.date > q.date ? 1 : String(p.b.batchId || '') < String(q.b.batchId || '') ? -1 : String(p.b.batchId || '') > String(q.b.batchId || '') ? 1 : 0; });
  // Thứ tự lô cùng SĐT + cùng ngày (lô đầu = 0, lô được Quản lý duyệt thêm = 1, 2…): lô thứ k ưu tiên ĐƠN POS thứ k (đơn base 1 ↔ POS 1, đơn sau ↔ POS kế tiếp).
  var rankOf = {}, seenRank = {};
  bs.forEach(function (x) { var k = x.phone + '|' + x.date; rankOf[x.b.batchId == null ? '' : String(x.b.batchId)] = seenRank[k] || 0; seenRank[k] = (seenRank[k] || 0) + 1; });
  bs.forEach(function (x) {
    var end = _luckyAddWorkDays_(x.date, g);
    var pending = (x.b.codes || []).filter(function (c) { return String(c.status || '').trim().toLowerCase() === 'cho'; })
      .sort(function (p, q) { return (Number(p.idx) || 0) - (Number(q.idx) || 0); });
    if (!pending.length) return;
    var cands = orders.filter(function (o) { return !o.excluded && o.phone === x.phone && o.date >= x.date && o.date <= end; });
    var rk = rankOf[x.b.batchId == null ? '' : String(x.b.batchId)] || 0;
    if (rk > 0 && cands.length) { rk = Math.min(rk, cands.length); cands = cands.slice(rk).concat(cands.slice(0, rk)); }   // chưa có đơn POS thứ k → còn hạn mức dư của đơn trước (POS gộp đơn) thì dùng, không thì giữ `cho`
    cands.forEach(function (o) {
      while (pending.length && o.used < o.quota) {
        var c = pending.shift(); o.used++;
        changes.push({ code: c.code, status: 'active', posOrderId: o.id, note: 'khop don POS ' + o.id + ' ngay ' + o.date });
      }
    });
    if (pending.length && today && today > end) {
      pending.forEach(function (c) { changes.push({ code: c.code, status: 'huy', posOrderId: '', note: 'qua han ' + end + ': khong du don POS khop' }); });
    }
  });
  return changes;
}

// ═══════════ MÃ BỐC THĂM — B3b: CHẠY KÍCH HOẠT (đọc sheet "Mã bốc thăm" + sheet 'pos', gọi luckyMatch_, ghi lại) + action luckyList / luckyActivateNow ═══════════
// Chạy ngay sau mỗi lượt đồng bộ POS (_posDongBoTickRun_) và khi admin bấm "Kích hoạt ngay". Toàn bộ đọc + ghi nằm trong MỘT LockService (cùng khoá với luckyCreate).
// AN TOÀN: (1) sheet pos trống/thiếu cột T → KHÔNG làm gì (không được huy mã vì "không thấy đơn"); (2) chỉ đọc LUCKY_POS_TAIL_ dòng cuối của pos — lô cũ hơn vùng đọc bị bỏ qua (không huy oan);
// (3) todayYmd truyền cho luckyMatch_ = HÔM QUA (giờ VN): đơn tối ngày cuối hạn có thể chỉ về sheet pos sau nửa đêm, tránh huy oan mã vừa hết hạn.
var LUCKY_POS_TAIL_ = 4000;
// ô ngày sheet pos: 'dd/MM/yyyy HH:mm' (chuỗi) hoặc Date; trả yyyy-MM-dd hoặc ''
function _luckyPosDateYmd_(v) {
  if (v instanceof Date) return isNaN(v.getTime()) ? '' : _vnYmd_(v);
  var m = String(v == null ? '' : v).match(/^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return _luckyCellYmd_(v);
}
// vals = dòng sheet "Mã bốc thăm" (bỏ tiêu đề; phần tử 0 = dòng 2). Chỉ lấy mã cho/active. Trả { batches (đúng hình dạng luckyMatch_), rowOf: {code → chỉ số trong vals} }.
function _luckyBatchesFromRows_(vals) {
  var by = {}, order = [], rowOf = {};
  (vals || []).forEach(function (r, i) {
    var code = String(r[0] == null ? '' : r[0]).trim(), st = String(r[9] == null ? '' : r[9]).trim().toLowerCase();
    var ph = normPhone_(String(r[1] == null ? '' : r[1])), date = _luckyCellYmd_(r[4]);
    if (!code || !ph || !date || (st !== 'cho' && st !== 'active' && st !== 'trung')) return;   // 'trung' (B7): chiếm hạn mức đơn như active, luckyMatch_ không bao giờ đổi trạng thái của nó
    var bid = String(r[5] == null ? '' : r[5]).trim() || (ph + '|' + date), b = by[bid];
    if (!b) { b = by[bid] = { batchId: bid, phone: ph, orderDate: date, codes: [] }; order.push(bid); }
    b.codes.push({ code: code, idx: Number(r[6]) || 0, status: st, posOrderId: String(r[10] == null ? '' : r[10]).trim() });
    rowOf[code] = i;
  });
  return { batches: order.map(function (k) { return by[k]; }), rowOf: rowOf };
}
// vals = dòng sheet pos (A:T). Cột T (POS_COL_ORDERID_) = mã đơn POS. Tên SP tách ',', mã SP tách ';', số lượng tách ','. Dòng thiếu mã đơn / ngày / SĐT → bỏ.
function _luckyPosOrdersFromRows_(vals) {
  var out = [];
  (vals || []).forEach(function (r) {
    var id = String(r[POS_COL_ORDERID_] == null ? '' : r[POS_COL_ORDERID_]).trim(); if (!id) return;
    var date = _luckyPosDateYmd_(r[1]), ph = normPhone_(String(r[4] == null ? '' : r[4]));
    if (!date || !ph) return;
    var nm = String(r[8] == null ? '' : r[8]), names = nm.split(','), codes = String(r[9] == null ? '' : r[9]).split(';'), qtys = String(r[10] == null ? '' : r[10]).split(','), lines = [];
    var n = nm.trim() ? Math.max(names.length, qtys.length) : 0;
    for (var i = 0; i < n; i++) lines.push({ code: String(codes[i] || '').trim(), name: String(names[i] || '').trim(), qty: Number(String(qtys[i] || '').trim()) || 0 });
    out.push({ id: id, phone: ph, date: date, status: String(r[14] == null ? '' : r[14]).trim(), lines: lines });
  });
  return out;
}
// HÀM THUẦN: batchVals + posVals (+ opts: graceDays, rules, bonusMap, todayYmd, partialPos) → { changes, rowOf, orders, batches }.
// partialPos = true khi chỉ đọc ĐUÔI sheet pos: lô có orderDate <= ngày sớm nhất đọc được bị bỏ (chưa chắc đã thấy đủ đơn của ngày đó).
function luckyActivatePlan_(batchVals, posVals, opts) {
  opts = opts || {};
  var B = _luckyBatchesFromRows_(batchVals), orders = _luckyPosOrdersFromRows_(posVals), batches = B.batches;
  if (opts.partialPos) {
    var minD = orders.reduce(function (m, o) { return (!m || o.date < m) ? o.date : m; }, '');
    batches = minD ? batches.filter(function (b) { return b.orderDate > minD; }) : [];
  }
  var changes = luckyMatch_(batches, orders, { graceDays: opts.graceDays, rules: opts.rules, bonusMap: opts.bonusMap, todayYmd: opts.todayYmd });
  return { changes: changes, rowOf: B.rowOf, orders: orders.length, batches: batches.length };
}
// Đọc + khớp + ghi (cột J status, K posOrderId, L activatedAt, N note). Trả { ok, changed, active, huy, skipped?, busy?, ms }. Không ném lỗi ra ngoài cho lỗi khoá.
function luckyActivateRun_(o) {
  o = o || {};
  var t0 = o.clock ? o.clock() : Date.now(), res = { ok: true, changed: 0, active: 0, huy: 0 };
  var lock = LockService.getScriptLock();
  try { lock.waitLock(15000); } catch (eL) { return { ok: false, busy: true, error: 'BUSY', changed: 0 }; }
  try {
    var sh = getSheet_(SH_LUCKY_, LUCKY_HEADERS_), last = sh.getLastRow();
    if (last < 2) { res.skipped = 'no-codes'; return res; }
    var vals = sh.getRange(2, 1, last - 1, LUCKY_HEADERS_.length).getValues();
    var anyOpen = vals.some(function (r) { var st = String(r[9] == null ? '' : r[9]).trim().toLowerCase(); return st === 'cho' || st === 'active'; });
    if (!anyOpen) { res.skipped = 'no-open-codes'; return res; }
    var ps = getDTSS_().getSheetByName(POS_ORDERS_SHEET), pl = ps ? ps.getLastRow() : 0;
    if (pl < 2 || ps.getMaxColumns() < POS_SHEET_BASE_WIDTH_) { res.skipped = 'no-pos'; return res; }
    var first = Math.max(2, pl - LUCKY_POS_TAIL_ + 1), pv = ps.getRange(first, 1, pl - first + 1, POS_SHEET_BASE_WIDTH_).getValues();
    var now = o.now || new Date(), iso = now.toISOString(), yday = _vnYmd_(new Date(now.getTime() - 86400000));
    var plan = luckyActivatePlan_(vals, pv, { graceDays: Math.floor(Number(getSetting_('luckyGraceDays'))), rules: getSetting_('luckyRules'), bonusMap: _csJsonSetting_('bonusProductMap', {}), todayYmd: yday, partialPos: first > 2 });
    plan.changes.forEach(function (c) {
      var i = plan.rowOf[c.code]; if (i === undefined) return;
      var row = vals[i], rowNo = i + 2, act = c.status === 'active', note = String(row[13] == null ? '' : row[13]).trim();
      sh.getRange(rowNo, 10, 1, 3).setValues([[c.status, c.posOrderId || '', act ? iso : String(row[11] == null ? '' : row[11])]]);
      sh.getRange(rowNo, 14, 1, 1).setValues([[((note ? note + ' | ' : '') + c.note).slice(0, 300)]]);
      res.changed++; if (act) res.active++; else if (c.status === 'huy') res.huy++;
    });
  } finally { try { lock.releaseLock(); } catch (e2) {} }
  res.ms = (o.clock ? o.clock() : Date.now()) - t0;
  return res;
}
// Action GET luckyList {token, month?:'yyyy-MM', phone?, status?} — ai đăng nhập cũng xem (tài khoản demo KHÔNG nằm trong DEMO_VIEW_GET_ nên bị chặn: có SĐT thật).
function luckyList_(p) {
  try {
    p = p || {};
    var a = _khoAuth_(p); if (a.err) return a.err;
    var month = /^\d{4}-\d{2}$/.test(String(p.month || '')) ? String(p.month) : '', ph = normPhone_(String(p.phone || '')), want = String(p.status || '').trim().toLowerCase();
    var sh = getSheet_(SH_LUCKY_, LUCKY_HEADERS_), last = sh.getLastRow(), vals = last < 2 ? [] : sh.getRange(2, 1, last - 1, LUCKY_HEADERS_.length).getValues(), counts = {}, rows = [], fnm = luckyFirstNameMap_(vals);   // 1 SĐT = 1 tên (khách đầu)
    vals.forEach(function (r) {
      var o = { code: String(r[0] || ''), phone: normPhone_(String(r[1] || '')), name: fnm[normPhone_(String(r[1] || ''))] || String(r[2] || ''), saleName: String(r[3] || ''), orderDate: _luckyCellYmd_(r[4]), batchId: String(r[5] || ''), idx: Number(r[6]) || 0,
        createdAt: r[7] instanceof Date ? r[7].toISOString() : String(r[7] || ''), createdBy: String(r[8] || ''), status: String(r[9] || '').trim().toLowerCase(), posOrderId: String(r[10] || ''),
        activatedAt: r[11] instanceof Date ? r[11].toISOString() : String(r[11] || ''), month: String(r[12] || '').trim() || _luckyCellYmd_(r[4]).slice(0, 7), note: String(r[13] || '') };
      if (!o.code || (month && o.month !== month) || (ph && o.phone !== ph) || (want && o.status !== want)) return;
      counts[o.status] = (counts[o.status] || 0) + 1; rows.push(o);
    });
    rows.reverse();
    return jsonOut_({ ok: true, isAdmin: a.user.role === 'admin', graceDays: (function () { var g = Math.floor(Number(getSetting_('luckyGraceDays'))); return (g >= 1 && g <= 5) ? g : 1; })(), rules: luckyRulesParse_(getSetting_('luckyRules')), total: rows.length, counts: counts, rows: rows.slice(0, 2000) });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi doc ma boc tham.', code: 'ERR' }); }
}
// Action POST luckyActivateNow {token} — CHỈ admin. Chạy khớp ngay (không đợi tick POS).
function luckyActivateAction_(d) {
  try {
    var a = _khoAuth_(d || {}); if (a.err) return a.err;
    if (a.user.role !== 'admin') return jsonOut_({ ok: false, error: 'Chi admin.', code: 'FORBIDDEN' });
    return jsonOut_(luckyActivateRun_({}));
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi kich hoat ma boc tham.', code: 'ERR' }); }
}
// Chạy tay trong Apps Script Editor (hàm có dấu _ ở cuối bị ẩn khỏi danh sách chọn): khớp mã bốc thăm với đơn POS ngay, xem kết quả ở Logger.
function luckyKichHoatNgay() { Logger.log(JSON.stringify(luckyActivateRun_({}))); }

// ═══════════ MÃ BỐC THĂM — B8a: TRA CỨU CÔNG KHAI `luckyPublic` (GET, KHÔNG token, chỉ đọc) ═══════════
// 1) luckyPublic?phone=… : khách nhập ĐỦ SĐT (≥9 số, khớp CHÍNH XÁC, không khớp một phần) → số mã + từng mã + trạng thái (cho/active/huy) của ĐÚNG SĐT đó.
// 2) luckyPublic?list=1 : danh sách khách tham gia — CHỈ mã `active`, tên rút gọn (N. T. Hà), SĐT che 3 số cuối (0966238***), mã che 5 ký tự cuối (T12-K*****). Cache 5 phút → không đọc sheet mỗi lượt.
// Chặn lạm dụng: tra theo SĐT bị giới hạn 20 lượt/10 phút cho TOÀN HỆ THỐNG (khoá chung — không có danh tính người gọi để tách riêng; đổi lại khách thật có thể gặp LIMIT lúc bị dò, thử lại sau).
// Lỗi chỉ trả code (BAD/LIMIT/ERR) + câu chung, không lộ chi tiết. Không bao giờ ghi/tạo sheet.
var LUCKY_PUBLIC_GET_ACTIONS_ = { luckyPublic: 1 };
var LUCKY_PUB_LIMIT_ = 20, LUCKY_PUB_WINDOW_S_ = 600, LUCKY_PUB_LIST_TTL_ = 300, LUCKY_PUB_LIST_MAX_ = 1000;
function _luckyMaskPhone_(p) { p = String(p == null ? '' : p).replace(/\D/g, ''); return p.length > 3 ? p.slice(0, -3) + '***' : '***'; }
function _luckyMaskCode_(c) { c = String(c == null ? '' : c); return c.length > 5 ? c.slice(0, -5) + '*****' : '*****'; }
// tên: chữ đầu các từ đứng trước + tên gọi (từ cuối) giữ nguyên; tên 1 từ → chữ đầu + ***; trống → "Khách"
function _luckyMaskName_(n) {
  var w = String(n == null ? '' : n).replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (!w.length) return 'Khách';
  if (w.length === 1) return w[0].charAt(0) + '***';
  return w.slice(0, -1).map(function (x) { return x.charAt(0) + '.'; }).join(' ') + ' ' + w[w.length - 1];
}
// vals: mảng dòng sheet theo LUCKY_HEADERS_ → [{code, phone, name, status}] (bỏ dòng thiếu mã/SĐT)
function _luckyPubRows_(vals) {
  var out = [];
  (vals || []).forEach(function (r) {
    var code = String(r[0] == null ? '' : r[0]).trim(), phone = normPhone_(String(r[1] == null ? '' : r[1]));
    if (!code || !phone) return;
    out.push({ code: code, phone: phone, name: String(r[2] == null ? '' : r[2]), status: String(r[9] == null ? '' : r[9]).trim().toLowerCase() });
  });
  return out;
}
// Tra đúng 1 SĐT. Trả null nếu SĐT không đủ ≥9 số. Không trả tên/SĐT, chỉ mã + trạng thái.
function luckyPublicLookup_(vals, phoneRaw) {
  var digits = String(phoneRaw == null ? '' : phoneRaw).replace(/\D/g, '');
  if (digits.length < 9) return null;
  var phone = normPhone_(String(phoneRaw)), codes = [], active = 0, won = 0;
  _luckyPubRows_(vals).forEach(function (r) {
    if (r.phone !== phone) return;
    if (r.status !== 'cho' && r.status !== 'active' && r.status !== 'huy' && r.status !== 'trung') return;   // 'trung' (B7c): mã đã được bốc trúng — khách PHẢI thấy, không được biến mất khỏi kết quả tra
    codes.push({ code: r.code, status: r.status });
    if (r.status === 'active') active++; else if (r.status === 'trung') won++;
  });
  return { n: codes.length, active: active, won: won, codes: codes };
}
// Danh sách khách tham gia: CHỈ mã active, đã che. Nhóm theo SĐT (thứ tự xuất hiện đầu tiên), cắt LUCKY_PUB_LIST_MAX_ khách.
function luckyPublicList_(vals) {
  var by = {}, order = [], totalCodes = 0;
  _luckyPubRows_(vals).forEach(function (r) {
    if (r.status !== 'active' && r.status !== 'trung') return;   // mã đã trúng (B7c) vẫn nằm trong danh sách khách tham gia (đã che như mã khác, không đánh dấu trúng)
    var g = by[r.phone];
    if (!g) { g = by[r.phone] = { name: '', codes: [] }; order.push(r.phone); }
    if (!g.name && r.name) g.name = r.name;
    g.codes.push(_luckyMaskCode_(r.code)); totalCodes++;
  });
  var items = order.slice(0, LUCKY_PUB_LIST_MAX_).map(function (ph) {
    return { name: _luckyMaskName_(by[ph].name), phone: _luckyMaskPhone_(ph), codes: by[ph].codes };
  });
  return { total: order.length, totalCodes: totalCodes, truncated: order.length > items.length, items: items };
}
// Giới hạn tần suất theo cửa sổ cố định, khoá chung. Lỗi cache → từ chối (an toàn hơn cho phép dò).
function _luckyPubRateOk_(cache, nowMs) {
  try {
    var key = 'lucky_pub_rl_' + Math.floor(nowMs / (LUCKY_PUB_WINDOW_S_ * 1000)), n = Number(cache.get(key)) || 0;
    if (n >= LUCKY_PUB_LIMIT_) return false;
    cache.put(key, String(n + 1), LUCKY_PUB_WINDOW_S_ + 60);
    return true;
  } catch (e) { return false; }
}
function _luckyPubReadVals_() {
  var sh = getLuckySS_().getSheetByName(SH_LUCKY_);   // KHÔNG dùng getSheet_ (hàm đó tạo sheet nếu thiếu — action công khai không được ghi gì)
  if (!sh) return [];
  var last = sh.getLastRow();
  return last < 2 ? [] : sh.getRange(2, 1, last - 1, LUCKY_HEADERS_.length).getValues();
}
function luckyPublic_(p) {
  try {
    p = p || {};
    var cache = CacheService.getScriptCache();
    if (String(p.list || '') === '1') {
      var raw = null; try { raw = cache.get('lucky_pub_list_v1'); } catch (e0) {}
      if (raw) { try { return jsonOut_(JSON.parse(raw)); } catch (e1) {} }
      var out = Object.assign({ ok: true }, luckyPublicList_(_luckyPubReadVals_()));
      try { cache.put('lucky_pub_list_v1', JSON.stringify(out), LUCKY_PUB_LIST_TTL_); } catch (e2) {}
      return jsonOut_(out);
    }
    var digits = String(p.phone == null ? '' : p.phone).replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 15) return jsonOut_({ ok: false, code: 'BAD', error: 'Yeu cau khong hop le.' });
    if (!_luckyPubRateOk_(cache, Date.now())) return jsonOut_({ ok: false, code: 'LIMIT', error: 'Ban tra cuu qua nhieu, thu lai sau it phut.' });
    var res = luckyPublicLookup_(_luckyPubReadVals_(), p.phone);
    return jsonOut_({ ok: true, n: res.n, active: res.active, won: res.won, codes: res.codes });
  } catch (err) { return jsonOut_({ ok: false, code: 'ERR', error: 'Loi he thong.' }); }
}

// ═══════════ MÃ BỐC THĂM — B7a: BỐC THĂM CUỐI THÁNG (action luckyDraw + luckyDrawHistory, CHỈ admin) ═══════════
// Admin chọn tháng + số giải → hệ thống bốc NGẪU NHIÊN trong các mã `active` của tháng đó (KHÔNG bao giờ bốc `cho`/`huy`/`trung`), đổi mã trúng sang `trung`,
// ghi 1 dòng/mã vào sheet "Lịch sử bốc thăm" (ai bốc, lúc nào, bao nhiêu mã trong vòng bốc) để minh bạch. Mã `trung` chiếm hạn mức đơn (luckyMatch_) nên đơn không bị gắn thêm mã.
// uniquePhone:true → mỗi SĐT trúng tối đa 1 mã trong đợt bốc này (mặc định false: mua nhiều = nhiều cơ hội).
var SH_LUCKY_DRAW_ = 'Lịch sử bốc thăm';
var LUCKY_DRAW_HEADERS_ = ['drawId', 'drawnAt', 'drawnBy', 'month', 'poolSize', 'rank', 'code', 'phone', 'name', 'saleName', 'posOrderId', 'prize'];
var LUCKY_DRAW_MAX_ = 100;
// HÀM THUẦN. vals = dòng sheet "Mã bốc thăm" (theo LUCKY_HEADERS_). Trả { ok, pool, winners:[{rowIdx, code, phone, name, saleName, posOrderId}] } hoặc { ok:false, error, code }.
function luckyDrawPick_(vals, month, count, rng, opts) {
  opts = opts || {};
  if (!/^\d{4}-\d{2}$/.test(String(month || ''))) return { ok: false, error: 'Thang phai dang yyyy-MM.', code: 'MONTH' };
  var k = Number(count);
  if (!(k >= 1 && Math.floor(k) === k && k <= LUCKY_DRAW_MAX_)) return { ok: false, error: 'So giai phai la so nguyen tu 1 den ' + LUCKY_DRAW_MAX_ + '.', code: 'COUNT' };
  var rand = typeof rng === 'function' ? rng : Math.random, pool = [];
  (vals || []).forEach(function (r, i) {
    var code = String(r[0] == null ? '' : r[0]).trim(), st = String(r[9] == null ? '' : r[9]).trim().toLowerCase();
    if (!code || st !== 'active') return;
    var m = String(r[12] == null ? '' : r[12]).trim() || _luckyCellYmd_(r[4]).slice(0, 7);
    if (m !== month) return;
    pool.push({ rowIdx: i, code: code, phone: normPhone_(String(r[1] == null ? '' : r[1])), name: String(r[2] == null ? '' : r[2]), saleName: String(r[3] == null ? '' : r[3]), posOrderId: String(r[10] == null ? '' : r[10]) });
  });
  var poolSize = pool.length;
  if (!poolSize) return { ok: false, error: 'Khong co ma active nao trong thang ' + month + '.', code: 'EMPTY' };
  var winners = [], seen = {};
  for (var j = pool.length - 1; j > 0; j--) { var q = Math.floor(rand() * (j + 1)); if (!(q >= 0 && q <= j)) q = 0; var t = pool[j]; pool[j] = pool[q]; pool[q] = t; }   // xáo Fisher–Yates rồi lấy từ đầu
  for (var x = 0; x < pool.length && winners.length < k; x++) {
    var c = pool[x];
    if (opts.uniquePhone) { if (seen[c.phone]) continue; seen[c.phone] = 1; }
    winners.push(c);
  }
  if (winners.length < k) return { ok: false, error: 'Chi con ' + winners.length + ' ' + (opts.uniquePhone ? 'khach khac nhau' : 'ma') + ' hop le, khong du ' + k + ' giai.', code: 'NOTENOUGH', pool: poolSize, available: winners.length };
  return { ok: true, pool: poolSize, winners: winners };
}
function luckyDraw_(d) {
  try {
    d = d || {};
    var a = _khoAuth_(d); if (a.err) return a.err;
    if (a.user.role !== 'admin') return jsonOut_({ ok: false, error: 'Chi admin duoc boc tham.', code: 'FORBIDDEN' });
    var month = String(d.month || '').trim(), prize = String(d.prize || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    var lock = LockService.getScriptLock();
    try { lock.waitLock(20000); } catch (e) { return jsonOut_({ ok: false, error: 'He thong ban, thu lai.', code: 'BUSY' }); }
    try {
      var sh = getSheet_(SH_LUCKY_, LUCKY_HEADERS_), last = sh.getLastRow(), vals = last < 2 ? [] : sh.getRange(2, 1, last - 1, LUCKY_HEADERS_.length).getValues();
      var pick = luckyDrawPick_(vals, month, d.count, null, { uniquePhone: d.uniquePhone === true });
      if (!pick.ok) return jsonOut_(pick);
      var now = new Date(), drawId = 'D' + Utilities.formatDate(now, 'GMT+7', 'yyMMddHHmmss'), who = String(a.user.name || a.user.username || 'admin'), when = Utilities.formatDate(now, 'GMT+7', 'yyyy-MM-dd HH:mm:ss');
      var hist = getSheet_(SH_LUCKY_DRAW_, LUCKY_DRAW_HEADERS_), hrows = [];
      // Ghi LỊCH SỬ trước, rồi mới đổi trạng thái: nếu đổi trạng thái lỗi giữa chừng thì vẫn còn dấu vết để admin xử lý tay (không có chuyện trúng mà không ghi).
      pick.winners.forEach(function (w, i) { hrows.push([drawId, when, who, month, pick.pool, i + 1, w.code, w.phone, w.name, w.saleName, w.posOrderId, prize]); });
      var hr = hist.getRange(hist.getLastRow() + 1, 1, hrows.length, LUCKY_DRAW_HEADERS_.length); if (hr.setNumberFormat) hr.setNumberFormat('@'); hr.setValues(hrows);
      pick.winners.forEach(function (w, i) {
        var row = w.rowIdx + 2, oldNote = String(vals[w.rowIdx][13] == null ? '' : vals[w.rowIdx][13]);
        sh.getRange(row, 10).setValue('trung');
        sh.getRange(row, 14).setValue((oldNote ? oldNote + ' | ' : '') + 'trung ' + drawId + ' giai ' + (i + 1) + (prize ? ' (' + prize + ')' : '') + ' ' + when + ' boi ' + who);
      });
      return jsonOut_({ ok: true, drawId: drawId, month: month, poolSize: pick.pool, drawnBy: who, drawnAt: when, prize: prize, winners: pick.winners.map(function (w, i) { return { rank: i + 1, code: w.code, phone: w.phone, name: w.name, saleName: w.saleName, posOrderId: w.posOrderId }; }) });
    } finally { try { lock.releaseLock(); } catch (e2) {} }
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi boc tham.', code: 'ERR' }); }
}

// ═══════════ MÃ BỐC THĂM — B7d: ĐÁNH DẤU MÃ TRÚNG THỦ CÔNG (bốc GIẤY) — action luckyMarkWon, CHỈ admin ═══════════
// NGUYÊN NHÂN GỐC: Duyên in danh sách mã ra rồi bốc giấy → hệ thống không biết ai trúng → khách tra trên luckyview không thấy "Trúng thưởng". Admin dán các mã trúng → mã `active` đổi sang `trung`, ghi "Lịch sử bốc thăm" (drawId M…, poolSize 0 = bốc ngoài hệ thống).
// TẤT CẢ HOẶC KHÔNG: có mã gõ sai / không phải `active` thì KHÔNG đổi mã nào, trả danh sách mã lỗi để sửa rồi gửi lại (tránh đánh dấu nửa chừng).
function luckyMarkParse_(raw) {
  var parts = (Array.isArray(raw) ? raw.join('\n') : String(raw == null ? '' : raw)).split(/[\s,;]+/), seen = {}, out = [];
  parts.forEach(function (p) { var c = String(p).trim().toUpperCase(); if (c && !seen[c]) { seen[c] = 1; out.push(c); } });
  return out;
}
// Hàm thuần: vals = các dòng sheet "Mã bốc thăm" → { ok, picks:[{rowIdx,code,phone,name,saleName,posOrderId,month}] } hoặc { ok:false, code, bad:[{code,why}] }.
function luckyMarkPick_(vals, codes) {
  if (!codes || !codes.length) return { ok: false, code: 'EMPTY', error: 'Chua co ma nao.' };
  if (codes.length > LUCKY_DRAW_MAX_) return { ok: false, code: 'COUNT', error: 'Toi da ' + LUCKY_DRAW_MAX_ + ' ma moi lan.' };
  var by = {};
  (vals || []).forEach(function (r, i) { var c = String(r[0] == null ? '' : r[0]).trim().toUpperCase(); if (c && !by[c]) by[c] = { r: r, i: i }; });
  var picks = [], bad = [];
  codes.forEach(function (c) {
    var h = by[c]; if (!h) { bad.push({ code: c, why: 'khong co' }); return; }
    var st = String(h.r[9] == null ? '' : h.r[9]).trim().toLowerCase();
    if (st !== 'active') { bad.push({ code: c, why: st === 'trung' ? 'da trung' : (st === 'cho' ? 'chua kich hoat' : 'khong hop le (' + (st || 'trong') + ')') }); return; }
    picks.push({ rowIdx: h.i, code: String(h.r[0]).trim(), phone: normPhone_(String(h.r[1] == null ? '' : h.r[1])), name: String(h.r[2] == null ? '' : h.r[2]), saleName: String(h.r[3] == null ? '' : h.r[3]), posOrderId: String(h.r[10] == null ? '' : h.r[10]), month: String(h.r[12] == null ? '' : h.r[12]).trim() || _luckyCellYmd_(h.r[4]).slice(0, 7) });
  });
  if (bad.length) return { ok: false, code: 'INVALID', error: 'Co ma khong danh dau duoc.', bad: bad };
  return { ok: true, picks: picks };
}
function luckyMarkWon_(d) {
  try {
    d = d || {};
    var a = _khoAuth_(d); if (a.err) return a.err;
    if (a.user.role !== 'admin') return jsonOut_({ ok: false, error: 'Chi admin duoc danh dau trung.', code: 'FORBIDDEN' });
    var codes = luckyMarkParse_(d.codes), prize = String(d.prize || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    var lock = LockService.getScriptLock();
    try { lock.waitLock(20000); } catch (e) { return jsonOut_({ ok: false, error: 'He thong ban, thu lai.', code: 'BUSY' }); }
    try {
      var sh = getSheet_(SH_LUCKY_, LUCKY_HEADERS_), last = sh.getLastRow(), vals = last < 2 ? [] : sh.getRange(2, 1, last - 1, LUCKY_HEADERS_.length).getValues();
      var pick = luckyMarkPick_(vals, codes); if (!pick.ok) return jsonOut_(pick);
      var now = new Date(), drawId = 'M' + Utilities.formatDate(now, 'GMT+7', 'yyMMddHHmmss'), who = String(a.user.name || a.user.username || 'admin'), when = Utilities.formatDate(now, 'GMT+7', 'yyyy-MM-dd HH:mm:ss');
      var hist = getSheet_(SH_LUCKY_DRAW_, LUCKY_DRAW_HEADERS_), hrows = pick.picks.map(function (w, i) { return [drawId, when, who, w.month, 0, i + 1, w.code, w.phone, w.name, w.saleName, w.posOrderId, prize]; });
      var hr = hist.getRange(hist.getLastRow() + 1, 1, hrows.length, LUCKY_DRAW_HEADERS_.length); if (hr.setNumberFormat) hr.setNumberFormat('@'); hr.setValues(hrows);   // ghi lịch sử TRƯỚC (như luckyDraw_)
      pick.picks.forEach(function (w, i) {
        var row = w.rowIdx + 2, oldNote = String(vals[w.rowIdx][13] == null ? '' : vals[w.rowIdx][13]);
        sh.getRange(row, 10).setValue('trung');
        sh.getRange(row, 14).setValue((oldNote ? oldNote + ' | ' : '') + 'trung ' + drawId + ' (boc giay) giai ' + (i + 1) + (prize ? ' (' + prize + ')' : '') + ' ' + when + ' boi ' + who);
      });
      return jsonOut_({ ok: true, drawId: drawId, drawnBy: who, drawnAt: when, prize: prize, marked: pick.picks.map(function (w, i) { return { rank: i + 1, code: w.code, phone: w.phone, name: w.name, month: w.month }; }) });
    } finally { try { lock.releaseLock(); } catch (e2) {} }
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi danh dau trung.', code: 'ERR' }); }
}
// GET luckyDrawHistory {token, month?} — CHỈ admin. Trả các lượt bốc (mới nhất trước), nhóm theo drawId.
function luckyDrawHistory_(p) {
  try {
    p = p || {};
    var a = _khoAuth_(p); if (a.err) return a.err;
    if (a.user.role !== 'admin') return jsonOut_({ ok: false, error: 'Chi admin.', code: 'FORBIDDEN' });
    var month = /^\d{4}-\d{2}$/.test(String(p.month || '')) ? String(p.month) : '';
    var sh = getSheet_(SH_LUCKY_DRAW_, LUCKY_DRAW_HEADERS_), last = sh.getLastRow(), vals = last < 2 ? [] : sh.getRange(2, 1, last - 1, LUCKY_DRAW_HEADERS_.length).getValues(), by = {}, order = [];
    vals.forEach(function (r) {
      var id = String(r[0] || ''); if (!id || (month && String(r[3] || '') !== month)) return;
      var g = by[id]; if (!g) { g = by[id] = { drawId: id, drawnAt: String(r[1] || ''), drawnBy: String(r[2] || ''), month: String(r[3] || ''), poolSize: Number(r[4]) || 0, prize: String(r[11] || ''), winners: [] }; order.push(id); }
      g.winners.push({ rank: Number(r[5]) || 0, code: String(r[6] || ''), phone: String(r[7] || ''), name: String(r[8] || ''), saleName: String(r[9] || ''), posOrderId: String(r[10] || '') });
    });
    order.reverse();
    return jsonOut_({ ok: true, draws: order.map(function (k) { return by[k]; }) });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi doc lich su boc tham.', code: 'ERR' }); }
}

// ═══════════ MEO AI MENH: ADMIN SUA Y NGHIA DA/NGOC (Settings 'menhContentCfg') ═══════════
// Yeu cau Duyen 2026-12-17: cau tra loi menh/da ngoc truoc day hard-code trong js/79-b-menh-tinh.js; nay admin sua duoc tren CRM (buoc 2 = giao dien).
// JSON luu: { da:{'Ten da':'y nghia'}, ngoc:{...}, chung:{...} }. DOC: chi giu ten co that (menhCatalog_), cat 1500 ky tu, va LOAI MUC DINH TU CAM (bo quet cvDetect_ cua backend — noi duy nhat chan, nen sua tay kieu nao cung khong lot tu cam) -> muc bi loai dung ban mac dinh + bao trong 'rejected'.
function menhContentCfg_() {
  var raw = null, out = { da: {}, ngoc: {}, chung: {}, rejected: [] };
  try { var t = getSetting_('menhContentCfg'); if (t) raw = JSON.parse(t); } catch (e) { raw = null; }
  if (!raw || typeof raw !== 'object') return out;
  var cat = menhCatalog_(), comp = null; try { comp = _cvBannedCompiled_(); } catch (e2) { comp = null; }
  ['da', 'ngoc', 'chung'].forEach(function (sec) {
    var m = raw[sec]; if (!m || typeof m !== 'object') return;
    Object.keys(m).forEach(function (k) {
      var f = menhDaFold_(k), hit = null;
      cat.forEach(function (c) { if (c.kind === sec && menhDaFold_(c.ten) === f) hit = c; });
      if (!hit) return;
      var txt = String(m[k] == null ? '' : m[k]).replace(/\r\n?/g, '\n').trim().slice(0, 1500);
      if (!txt) return;
      var bad = []; try { bad = cvDetect_(txt, comp).map(function (x) { return x.raw; }); } catch (e3) { bad = []; }
      if (bad.length) { out.rejected.push({ kind: sec, ten: hit.ten, tu: bad }); return; }
      out[sec][hit.ten] = txt;
    });
  });
  return out;
}
function _menhContentForClient_() { try { var c = menhContentCfg_(); return { da: c.da, ngoc: c.ngoc, chung: c.chung }; } catch (e) { return { da: {}, ngoc: {}, chung: {} }; } }
var _menhContentApplied_ = false;
function _menhContentEnsure_() { if (_menhContentApplied_) return; _menhContentApplied_ = true; try { menhApplyContent_(_menhContentForClient_()); } catch (e) {} }
// menhContentGet {token}: chi admin. items = moi da/ngoc: macDinh (ban goc trong code), hienTai (dang dung), suaTay (co ban admin sua duoc dung), biCam (tu cam khien ban sua bi bo).
function menhContentGet_(p) {
  try {
    p = p || {};
    var u = null; try { u = p.token ? _sessUser_(p.token) : null; } catch (e) { u = null; }
    if (!u) return jsonOut_({ ok: false, error: 'Can dang nhap.', code: 'AUTH' });
    if (String(u.role || '') !== 'admin') return jsonOut_({ ok: false, error: 'Chi admin moi duoc xem/sua noi dung Meo AI.', code: 'FORBIDDEN' });
    var cfg = menhContentCfg_(), items = menhCatalog_().map(function (c) {
      var cur = (cfg[c.kind] || {})[c.ten], rej = cfg.rejected.filter(function (r) { return r.kind === c.kind && r.ten === c.ten; })[0];
      return { kind: c.kind, ten: c.ten, hanh: c.hanh, macDinh: c.y, hienTai: cur || c.y, suaTay: !!cur, biCam: rej ? rej.tu : [] };
    });
    var rawTxt = ''; try { rawTxt = getSetting_('menhContentCfg') || ''; } catch (e2) {}
    return jsonOut_({ ok: true, items: items, raw: rawTxt });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi doc noi dung Meo AI.', code: 'ERR' }); }
}

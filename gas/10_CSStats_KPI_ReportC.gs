var CS_COMMISSION_THRESHOLD_ = 15000000; // phai khop COMMISSION_THRESHOLD o index.html

function _csJsonSetting_(key, fallback) {
  try { var raw = getSetting_(key); if (!raw) return fallback; var v = JSON.parse(raw); return (v === null || v === undefined) ? fallback : v; }
  catch (e) { return fallback; }
}
// THANG THEO MA DON (Duyen 2026-11-04): 563T10 = thang 10, 563T9 = thang 9, 563T11 = thang 11 -> don quy uoc thang nao chi duoc thuong o thang do.
// NGUYEN NHAN GOC: thuong chi loc theo ngay len Base nen don ma thang truoc (VD "14K NG5T09 + 248T09/2026" len Base 05/10) van duoc thuong thang 10.
// Lay MA DAU TIEN trong ghi chu ("1053T10 + BH316T09" van la don T10); khong nhan ra ma thang hoac thieu ngay -> giu (khong doan). Phai khop js/12 _bonusCodeMonthOk_ + tools/bonus-t10/calc_bonus.js.
function _csCodeMonthOk_(ghiChu, ymd) {
  var g = String(ghiChu || '').toUpperCase().replace(/\s+/g, ' ');
  var m = /(?:^|[^0-9A-Z])(?:[A-Z]*\d*)T(\d{1,2})\b/.exec(g);
  var d = /^\d{4}-(\d{2})/.exec(String(ymd || ''));
  return !(m && d) || parseInt(m[1], 10) === parseInt(d[1], 10);
}
function _csYmdFromDmy_(s) {
  var m = String(s || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return '';
  return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
}
function _csDaysSinceStart_(startYmd, dateYmd) {
  var s = String(startYmd || '').match(/^(\d{4})-(\d{2})-(\d{2})/), d = String(dateYmd || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!s || !d) return null;
  return Math.round((Date.UTC(+d[1], +d[2] - 1, +d[3]) - Date.UTC(+s[1], +s[2] - 1, +s[3])) / 86400000) + 1;
}
function _csBonusProductQty_(sanPham, keywordsStr, soLuong, excludeStr) { // port y het js/12 _bonusProductQty_ (Duyen 2026-11-04): dem THEO TUNG DONG SP + cot SL, tu khoa "a+b", loai chat lieu
  var low = function(s) { return String(s || '').normalize('NFC').toLowerCase(); };
  var kws = String(keywordsStr || '').split(',').map(function(s) { return low(s).trim(); }).filter(Boolean);
  var exs = String(excludeStr || '').split(',').map(function(s) { return low(s).trim(); }).filter(Boolean);
  var lines = String(sanPham || '').split(',').map(function(s) { return low(s).trim(); }).filter(Boolean);
  if (!kws.length || !lines.length) return { matched: false, qty: 0 };
  var qs = String(soLuong || '').split(',').map(function(s) { return s.trim(); }).filter(Boolean);
  var aligned = qs.length === lines.length, totalQty = 0, matched = false;
  lines.forEach(function(line, i) {
    var hitPos = -1, hitLen = 0;
    kws.forEach(function(kw) {
      if (hitPos >= 0) return;
      var parts = kw.split('+').map(function(x) { return x.trim(); }).filter(Boolean);
      if (!parts.length) return;
      if (parts.every(function(x) { return line.indexOf(x) !== -1; })) { hitPos = line.indexOf(parts[0]); hitLen = parts[0].length; }
    });
    if (hitPos < 0) return;
    if (exs.some(function(x) { return line.indexOf(x) !== -1; })) return;
    matched = true;
    var q = aligned ? (Number(String(qs[i]).replace(',', '.')) || 0) : 0;
    if (!q) {
      var tail = line.substr(hitPos + hitLen, 10);
      var m = tail.match(/^[\s]*[x×][\s]*([0-9]+)/) || tail.match(/^[\s]*\(([0-9]+)\)/);
      q = m ? (parseInt(m[1], 10) || 1) : 1;
    }
    totalQty += q;
  });
  return { matched: matched, qty: totalQty };
}
function _csBonusApplies_(p, dateStr, channel, startYmd) {
  if (p.disabled) return false;   // man Thuong Sale: bo tich = tam tat CT
  if (p.dateFrom && dateStr && dateStr < p.dateFrom) return false;
  if (p.dateTo && dateStr && dateStr > p.dateTo) return false;
  var aud = p.audience || {};
  if (aud.online || aud.offline || aud.probation) {
    if (!channel) return false;
    // Sale thu viec chi nhan CT da tich o "Sale Thu viec" (khop _bonusProgramApplies_ o web, Duyen 02/12/2026)
    if (channel === 'probation') { if (!aud.probation) return false; }
    else {
      if (channel === 'online' && !aud.online) return false;
      if (channel === 'offline' && !aud.offline) return false;
    }
  }
  if (p.probationDay && p.probationDay.enabled) {
    if (!startYmd) return false;
    var dayNum = _csDaysSinceStart_(startYmd, dateStr);
    if (dayNum === null || dayNum < 1) return false;
    var from = (p.probationDay.from !== '' && p.probationDay.from != null) ? Number(p.probationDay.from) : 1;
    var to = (p.probationDay.to !== '' && p.probationDay.to != null) ? Number(p.probationDay.to) : Infinity;
    if (dayNum < from || dayNum > to) return false;
    if (channel === 'probation' && to === Infinity && dateStr >= _bcAddMonthYmd_(startYmd, 1)) return false;   // thu viec = 1 thang ke tu ngay ap dung CT
  }
  return true;
}
// Tu khoa san pham BAT BUOC cua 1 CT thuong (port _bonusRequireKw_/_bonusRequireProductOk_ o index.html — sua 1 noi phai sua ca 2).
// CT "Bill vong mix charm" luu truoc khi co field requireProduct van chi tinh don co san pham "vòng" (yeu cau Duyen 2026-10-07).
function _csRequireProductOk_(p, sanPham) {
  var kw = (p.requireProduct !== undefined && p.requireProduct !== null) ? String(p.requireProduct).trim()
    : (/vòng/i.test(String(p.name || '').normalize('NFC')) ? 'vòng' : '');
  var kws = kw.split(',').map(function(x) { return x.trim().toLowerCase(); }).filter(Boolean);
  if (!kws.length) return true;
  var text = String(sanPham || '').normalize('NFC').toLowerCase();
  return kws.some(function(k) { return text.indexOf(k.normalize('NFC')) !== -1; });
}
function _csMoney_(n) { return Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; }
// Mo ta ngan 1 chuong trinh thuong de hien cho CS (khong tu cham — chi doc cac dieu kien co cau truc)
function _csBonusSummary_(p) {
  var parts = [];
  if (p.tier && p.tier.enabled && (p.tier.rows || []).length) {
    parts.push('Số đơn/ngày: ' + p.tier.rows.slice().sort(function(a, b) { return Number(a.count) - Number(b.count); })
      .map(function(t) { return '≥' + t.count + ' đơn = ' + _csMoney_(t.bonus); }).join('; '));
  }
  if (p.revenue && p.revenue.enabled) {
    var lo = (p.revenue.min !== '' && p.revenue.min != null) ? 'từ ' + _csMoney_(p.revenue.min) : '';
    var hi = (p.revenue.max !== '' && p.revenue.max != null) ? ' đến ' + _csMoney_(p.revenue.max) : '';
    parts.push((p.revenue.scope === 'day' ? 'Doanh số ngày ' : 'Giá trị 1 đơn ') + (lo + hi).trim() + ' = ' + _csMoney_(p.bonusAmount));
  }
  if (p.product && String(p.product).trim()) parts.push('SP "' + String(p.product).trim() + '" = ' + _csMoney_(p.bonusAmount) + '/SP');
  if (p.firstOrder && p.firstOrder.enabled) parts.push('Đơn đầu tiên trong ngày = ' + _csMoney_(p.firstOrder.amount));
  return parts.join(' · ');
}

// ═══════════ BONUS CORE (BẢN SAO NGUYÊN VĂN của js/27-fn-bonuscore.js — sửa 1 nơi PHẢI sửa cả 2 nơi) ═══════════
// GAS: map/ovr KHÔNG lấy từ localStorage — buildCsStats_ đọc Settings 'bonusProductMap' / 'bonusOrderOvr' rồi truyền vào _bcOrderInfo_(o, map, ovr).
var BONUS_PRODUCT_MAP = {}, BONUS_ORDER_OVR = {};
function _bcFold_(s){ return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/Đ/g,'d').toLowerCase().replace(/\s+/g,' ').trim(); }
// Mã bộ đếm sạch từ dòng đầu ghi chú Pos (vd "17T10/2026") — rỗng nếu không phải dạng đơn gốc.
function _bcCounterOf_(ghiChu){
  var first = String(ghiChu == null ? '' : ghiChu).split(/[\r\n]/)[0].trim();
  var m = /^([A-Za-z]{0,3}\d{1,6}[A-Za-z]{0,3}T\d{1,2}\/\d{2,4})$/.exec(first);
  return m ? m[1].replace(/\s+/g,'').toUpperCase() : '';
}
// Đoán loại dòng khi CHƯA có trong map. Trả {cls:'vong'|'charm'|'skip'|'gift'|'prod'}.
function _bcGuess_(code, name){
  var c = _bcFold_(code), n = _bcFold_(name), t = n + ' ' + c;
  if (/bi vang|(^|[-\s])bv($|[-\s])|cv10k-bv/.test(t) || /^charm bi( |$)/.test(n)) return 'skip';   // Duyên 03/12/2026: CHỈ charm bi không tính là sản phẩm
  if (/^qua |^qhts|^la bo de|^la-bd|^cb-|combo|qua tang|hop qua|bao hanh|chi phi/.test(t)) return 'gift';
  if (/^(vong tay|vong ngoc|hat( |$))|^hd-|^hdd|^vt|vtnl/.test(n || c) || (!n && /^(hd|vt)/.test(c))) return 'vong';
  if (/^day thep|^dich vu|^nguyen vat lieu|^ttv |^them tien|^ship|^phi |^pkd/.test(n || c) || (!n && /^(dtcd|ttv|nvl-|pkd)/.test(c))) return 'skip';
  if (/cuon |ngu dieu/.test(t)) return 'vong';
  if (/^charm|^c[a-z]{1,4}-/.test(n === '' ? c : n)) return 'charm';
  return 'prod';
}
function _bcLineCls_(code, name, map){
  var e = map && map[String(code||'').toLowerCase()];
  if (e){
    if (e.skip) return {cls:'skip', auto:false};
    if (e.gift) return {cls:'gift', auto:false};
    if (e.vong) return {cls:'vong', auto:false};
    if (e.charm) return {cls:'charm', auto:false};
    return {cls:'prod', auto:false};
  }
  return {cls:_bcGuess_(code, name), auto:true};
}
// Tách dòng sản phẩm của 1 đơn Pos: mã ';' ghép vị trí với SL ',' (tên ',' chỉ dùng khi số tên = số mã).
function _bcOrderLines_(o){
  var codes = String(o.maSanPham||'').split(';').map(function(x){ return x.trim(); });
  var qtys = String(o.soLuong||'').split(',').map(function(x){ return x.trim(); });
  var names = String(o.sanPham||'').split(',').map(function(x){ return x.trim(); });
  var aligned = names.length === codes.length;
  var out = [];
  codes.forEach(function(c, i){
    if (!c) return;
    var q = Number(String(qtys[i]||'1').replace(',', '.'));
    if (!isFinite(q) || q <= 0) q = 1;
    if (q > 50) q = 1;   // dữ liệu lệch cột (vd "2001") → coi là 1, đơn nằm trong danh sách "cần kiểm tra"
    out.push({ code:c, name: aligned ? names[i] : '', qty:q, qtyOdd: Number(String(qtys[i]||'1').replace(',', '.')) > 50 });
  });
  return out;
}
// THEO MÃ SẢN PHẨM CHUẨN (Duyên 02/12/2026: màn 🏆 Thưởng Sale → tab 📦 Nhóm sản phẩm): p.productCodes = [mã] tích sẵn cho CT.
// CT có productCodes → thưởng theo SẢN PHẨM đếm theo MÃ (không dùng từ khoá tên); CT theo giá trị đơn (Tourmaline cao cấp) → đơn phải CÓ ít nhất 1 mã trong danh sách.
function _bcCodes_(p){ return (p && Array.isArray(p.productCodes)) ? p.productCodes.map(function(c){ return String(c == null ? '' : c).trim().toLowerCase(); }).filter(Boolean) : []; }
function _bcCodeQty_(o, codes){
  var set = {}; (codes || []).forEach(function(c){ set[String(c).trim().toLowerCase()] = true; });
  var q = 0, hit = false;
  _bcOrderLines_(o).forEach(function(l){ if (set[String(l.code).trim().toLowerCase()]){ hit = true; q += l.qty; } });
  return { matched: hit, qty: q };
}
// Cộng n tháng vào ngày yyyy-MM-dd (kẹp ngày cuối tháng: 31/01 + 1 tháng = 28/02). Dùng cho "thử việc 1 tháng" (Duyên 02/12/2026).
function _bcAddMonthYmd_(ymd, n){
  var m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return '';
  var y = +m[1], mo = +m[2] - 1 + (n || 0), d = +m[3];
  y += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12;
  var last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(); if (d > last) d = last;
  return y + '-' + ('0' + (mo + 1)).slice(-2) + '-' + ('0' + d).slice(-2);
}
// Thông tin đếm của 1 đơn. map/ovr mặc định lấy từ biến toàn cục.
function _bcOrderInfo_(o, map, ovr){
  map = map || BONUS_PRODUCT_MAP; ovr = ovr || BONUS_ORDER_OVR;
  var counter = _bcCounterOf_(o.ghiChu);
  var total = Number(o.giaTriDon != null ? o.giaTriDon : o.giaTriSauGiam) || 0;
  var lines = _bcOrderLines_(o), reasons = [];
  lines.forEach(function(l){
    var k = (counter ? counter + '|' : '') + l.code.toLowerCase();
    var ov = (counter && ovr && ovr[k]) || {};
    var cl = _bcLineCls_(l.code, l.name, map);
    l.cls = cl.cls; l.auto = cl.auto; l.slot = ov.slot || '';
    if (l.slot === 'skip') l.cls = 'skip'; else if (l.slot === 'gift') l.cls = 'gift';
    l.rev = (ov.rev !== undefined && ov.rev !== '' && ov.rev !== null) ? Number(ov.rev) : null;
  });
  var hasVong = lines.some(function(l){ return l.cls === 'vong'; });
  lines.forEach(function(l){ if (l.cls === 'charm' && !hasVong) l.cls = 'prod'; });   // charm đứng riêng = sản phẩm riêng
  var vongLines = lines.filter(function(l){ return l.cls === 'vong' || l.cls === 'charm'; });
  var prodLines = lines.filter(function(l){ return l.cls === 'prod'; });
  var slots = {}, nProd = 0;
  prodLines.forEach(function(l){
    if (/^[0-9]+$/.test(String(l.slot||''))){ if (!slots[l.slot]){ slots[l.slot] = true; nProd += 1; } }
    else nProd += l.qty;
  });
  var nProducts = vongLines.length + nProd;   // Duyên 03/12/2026: MỖI dòng (vòng cuốn, hạt đồng điếu, charm tỳ hưu, charm chữ phúc, mặt cổ…) = 1 SP, trừ charm bi (169T11 = 5 SP); trước đó gộp vòng+charm = 1
  var vongRev = null;
  if (hasVong){
    if (!prodLines.length) vongRev = total;
    else if (prodLines.every(function(l){ return l.rev !== null; })) vongRev = total - prodLines.reduce(function(s,l){ return s + l.rev; }, 0);
    // Duyên 02/12/2026: đơn có chuỗi vòng mix charm bản chất đã là thưởng vòng mix charm → KHÔNG đưa vào "cần check tay" (không còn cờ 'vòng ≥15tr có sản phẩm khác'; vongRev để null, 1 bill vẫn chọn CT cao nhất như cũ).
  }
  var unconfirmed = lines.filter(function(l){ return l.auto; }).length;   // số dòng còn ĐOÁN TỰ ĐỘNG (chưa lưu trong BONUS_PRODUCT_MAP) — chỉ để hiển thị ở tab, không chặn tính thưởng
  if (lines.some(function(l){ return l.qtyOdd; })) reasons.push('Số lượng bất thường (lệch cột) — kiểm tra lại.');
  if (!lines.length) reasons.push('Đơn không có mã sản phẩm.');
  return { counter:counter, total:total, lines:lines, hasVong:hasVong, nProducts:nProducts, vongRev:vongRev, needReview:reasons.length>0, reasons:reasons, unconfirmed:unconfirmed };
}
// Số sản phẩm tối thiểu của CT "Đơn từ Xtr (combo N sản phẩm)" — field p.minProducts, thiếu thì đọc từ TÊN CT.
function _bcMinProducts_(p){
  if (p.minProducts !== undefined && p.minProducts !== null && p.minProducts !== '') return Number(p.minProducts) || 0;
  var m = /combo\s*(\d+)\s*s[aả]n\s*ph[aẩ]m/i.exec(String(p.name||'').normalize('NFC'));
  return m ? Number(m[1]) : 0;
}
// CT "Bill vòng mix charm": tính trên PHẦN VÒNG + CHARM MIX (không phải cả đơn).
function _bcIsVongProgram_(p){
  if (p.vongScope !== undefined && p.vongScope !== null) return !!p.vongScope;
  return /v[oò]ng\s*mix\s*charm/i.test(String(p.name||'').normalize('NFC'));
}
// CT "Tourmaline cao cấp" (Duyên 02/12/2026: "thưởng tourmaline phải đúng sản phẩm và đơn không bị hủy"):
// đơn phải CÓ đúng sản phẩm "NHẪN TOUR TRƠN CAO CẤP" (tên Pos: "TRANG SỨC NHẪN TOUR TRƠN CAO CẤP"), KHÔNG còn khớp mọi "nhẫn tour…".
var BC_TOUR_CAO_CAP_KW_ = 'nhẫn tour trơn cao cấp, nhẫn tourmaline trơn cao cấp, mặt cổ tour cao cấp';   // Duyên chốt 2026-12-03: MẶT CỔ tour cao cấp (vd 904T11, 33tr500) cũng tính T21/T31
function _bcIsTourCaoCapName_(nm){ return /tourmaline cao c[aấ]p/i.test(String(nm || '').normalize('NFC')); }
// Điều kiện loại trừ của KT: "áp dụng cho đơn KHÔNG phát sinh huỷ". p.excludeCancelled đặt tường minh thì theo đó; chưa đặt → CT Tourmaline cao cấp mặc định loại đơn huỷ/hoàn/trả/thất bại.
function _bcNoCancel_(p){ if (p && p.excludeCancelled !== undefined && p.excludeCancelled !== null && p.excludeCancelled !== '') return !!p.excludeCancelled; return _bcIsTourCaoCapName_(p && p.name); }
function _bcOrderCancelled_(o){ return /(^|[^a-z])(huy|da huy|hoan|da hoan|dang hoan|chuyen hoan|tra lai|tra hang|that bai)/.test(_bcFold_(o && o.trangThai)); }
// CT "Tourmaline cao cấp": đơn phải CÓ nhẫn Tourmaline (Duyên 2026-10-10). Field p.requireProduct (nếu đã đặt) thắng.
function _bcRequireKw_(p){
  var rp = (p.requireProduct !== undefined && p.requireProduct !== null) ? String(p.requireProduct).trim() : null;
  if (rp) return rp;
  var nm = String(p.name||'').normalize('NFC');
  // 02/12/2026 (đơn 354T11 không có Tourmaline vẫn nhận T21): CT lưu qua form luôn có requireProduct = '' (chuỗi rỗng, KHÔNG phải undefined) nên nhánh dự phòng theo tên CT
  // không bao giờ chạy → CT \"Tourmaline cao cấp\" chấm theo giá trị đơn cho MỌI đơn. Nay ô rỗng cũng dùng dự phòng 'nhẫn tour' (ô có chữ vẫn thắng).
  if (_bcIsTourCaoCapName_(nm)) return BC_TOUR_CAO_CAP_KW_;
  if (rp !== null) return '';
  return /vòng/i.test(nm) ? 'vòng' : '';
}
// GỘP ĐƠN GHÉP KHI XÉT THƯỞNG "THEO ĐƠN" (Duyên 2026-11-04): 2 đơn gốc CÙNG KHÁCH (cùng SĐT) + CÙNG BỘ SALE mà ghi chú Pos của 1 đơn trỏ tới mã đơn kia
// ("GHÉP CÙNG ĐƠN 663T10" / "GHÉP ĐƠN CÙNG 663T10" / "SHIP CÙNG ĐƠN ...") = MỘT bill (phải cùng ngày lên đơn, lệch tối đa 1 ngày): cộng giá trị + sản phẩm rồi mới xét mốc 10/15/20tr, thưởng 1 lần (chia đều sale chung).
// CHỈ dùng cho vòng thưởng "Theo đơn" — số đơn, doanh thu, hoa hồng, thưởng theo NGÀY vẫn tính từng đơn như cũ. Khác SĐT / khác bộ sale → vẫn 2 bill.
// okFn(o) (tuỳ chọn): đơn nào được phép tham gia gộp (vd chỉ đơn gốc). Trả mảng mới: đơn gộp = bản sao đơn đầu + giaTriDon/giaTri cộng dồn, sanPham/maSanPham/soLuong nối, ghepSoDon, ghepMaDon.
function _bcGhepCodes_(note){
  var out = {};
  String(note == null ? '' : note).normalize('NFC').toUpperCase().replace(/(^|[^A-Z0-9])((?:NG)?\d{1,5}T\d{1,2})(?:\/\d{2,4})?(?![A-Z0-9])/g, function(m, p, c){ out[c] = 1; return m; });
  return out;
}
function _bcMergeGhepBills_(list, okFn){
  list = list || [];
  var GR = /(?:GH[EÉ]P|SHIP)\s+(?:C[UÙ]NG\s+[ĐD][OƠ]N|[ĐD][OƠ]N\s+C[UÙ]NG)\s+((?:NG)?\d{1,5}T\d{1,2})(?![A-Z0-9])/;
  var n = list.length, par = [], i, j;
  for (i = 0; i < n; i++) par.push(i);
  function find(x){ while (par[x] !== x){ par[x] = par[par[x]]; x = par[x]; } return x; }
  function skey(o){ return String(o.saleBan == null ? '' : o.saleBan).toLowerCase().split(/[,;\s]+/).filter(Boolean).sort().join(','); }
  function phone(o){ return String(o.soDienThoai || o.sdt || '').replace(/\D/g, '').replace(/^84/, '0'); }
  // CÙNG NGÀY LÊN ĐƠN (Duyên 2026-11-04): ngày lên đơn = ngày tạo đơn trên Base (baseNgayTao/date), thiếu thì ngày Pos. Cách nhau tối đa GHEP_MAX_DAYS ngày mới gộp (663T10 16/10 23:50 + 704T10 17/10 19:12 = sát nhau → gộp).
  function ymd(o){ var d = o.baseNgayTao || o.date || ''; if (!d){ var m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(o.ngayTao || '')); d = m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : String(o.ngayTao || '').slice(0, 10); } return String(d).slice(0, 10); }
  function dayGapOk(a, b){ var x = Date.parse(ymd(a)), y = Date.parse(ymd(b)); return !isNaN(x) && !isNaN(y) && Math.abs(x - y) <= 86400000 * 1; }
  function excl(o){ return /^(huy|hoan|da huy|da hoan|dang hoan|chuyen hoan)/.test(_bcFold_(o.trangThai)); }
  var ok = [], sk = [], ph = [], codes = [];
  for (i = 0; i < n; i++){
    var o = list[i];
    ok.push(!!o && !excl(o) && (!okFn || !!okFn(o)));
    sk.push(o ? skey(o) : ''); ph.push(o ? phone(o) : ''); codes.push(o ? _bcGhepCodes_(o.ghiChu) : {});
  }
  var any = false;
  for (i = 0; i < n; i++){
    if (!ok[i]) continue;
    var m = GR.exec(String(list[i].ghiChu == null ? '' : list[i].ghiChu).normalize('NFC').toUpperCase());
    if (!m) continue;
    for (j = 0; j < n; j++){
      if (j === i || !ok[j] || sk[j] !== sk[i] || !sk[i] || !ph[i] || ph[i] !== ph[j] || !codes[j][m[1]] || !dayGapOk(list[i], list[j])) continue;
      if (find(i) !== find(j)){ par[find(i)] = find(j); any = true; }
    }
  }
  if (!any) return list.slice();
  var grp = {}, out = [];
  for (i = 0; i < n; i++){ var r = find(i); (grp[r] = grp[r] || []).push(i); }
  for (i = 0; i < n; i++){
    var g = grp[find(i)];
    if (g.length < 2){ out.push(list[i]); continue; }
    if (g[0] !== i) continue;
    var ps = g.map(function(k){ return list[k]; }), mg = Object.assign({}, ps[0]);
    mg.giaTriDon = ps.reduce(function(a, p){ return a + (Number(p.giaTriDon != null ? p.giaTriDon : p.giaTri) || 0); }, 0);
    if (ps[0].giaTri != null) mg.giaTri = mg.giaTriDon;
    mg.sanPham = ps.map(function(p){ return p.sanPham; }).filter(Boolean).join(', ');
    mg.maSanPham = ps.map(function(p){ return p.maSanPham; }).filter(Boolean).join(';');
    mg.soLuong = ps.map(function(p){ return p.soLuong; }).filter(Boolean).join(', ');
    mg.ghepSoDon = ps.length;
    mg.ghepMaDon = ps.map(function(p){ return String(p.ghiChu == null ? '' : p.ghiChu).split(/[\r\n]/)[0].trim(); });
    mg.ghepMaBoDemR = (function(){ var seen = {}, out2 = []; ps.forEach(function(p){ var c = String(p.maBoDem == null ? '' : p.maBoDem).trim(); if (c && !seen[c]){ seen[c] = 1; out2.push(c); } }); return out2; })();   // cột R Pos của MỌI đơn trong bill ghép (đối soát thưởng)
    out.push(mg);
  }
  return out;
}
// Mã bộ đếm cột R "dữ liệu đơn" (maBoDem) của 1 đơn/bill để ĐỐI SOÁT thưởng. Bill ghép nhiều đơn → các mã nối " + " (không trùng). Không có → ''.
function _bcPosCodeR_(o){
  if (!o) return '';
  if (o.ghepMaBoDemR && o.ghepMaBoDemR.length) return o.ghepMaBoDemR.join(' + ');
  return String(o.maBoDem == null ? '' : o.maBoDem).trim();
}
// ĐỐI SOÁT THƯỞNG (Duyên 02/12 18:19): liệt kê sản phẩm của đơn Pos "Tên × SL" để kế toán xem lượt thưởng tính đúng chưa. THUẦN.
// Dòng sản phẩm: tên (cột sản phẩm, tách dấu phẩy) + mã (cột mã SP, tách ;) + SL (cột số lượng, tách dấu phẩy); cột nào lệch số dòng thì bỏ cột đó (không đoán).
function _bcProdLinesOf_(o){
  o = o || {};
  var names = String(o.sanPham == null ? '' : o.sanPham).split(',').map(function(x){ return x.trim(); }).filter(Boolean);
  var codes = String(o.maSanPham == null ? '' : o.maSanPham).split(';').map(function(x){ return x.trim(); }).filter(Boolean);
  var qtys = String(o.soLuong == null ? '' : o.soLuong).split(',').map(function(x){ return x.trim(); }).filter(Boolean);
  var n = names.length || codes.length, out = [];
  for (var i = 0; i < n; i++){
    var q = (qtys.length === n) ? Number(String(qtys[i]).replace(',', '.')) : 0;
    out.push({ name: names.length ? names[i] : codes[i], code: (codes.length === n) ? codes[i] : '', qty: (isFinite(q) && q > 0) ? q : 0 });
  }
  return out;
}
function _bcLinesTxt_(lines){ return (lines || []).map(function(l){ return (l.name || l.code || '') + (l.qty ? ' ×' + l.qty : ''); }).filter(Boolean).join('; '); }
function _bcProdText_(o){ return _bcLinesTxt_(_bcProdLinesOf_(o)); }
// Dòng khớp từ khoá (kwStr "a+b, c" = dấu phẩy là HOẶC, dấu + là VÀ; exStr loại trừ) — cùng luật _bonusProductQty_ (js/12).
function _bcProdTextMatch_(o, kwStr, exStr){
  var low = function(s){ return String(s || '').normalize('NFC').toLowerCase(); };
  var kws = String(kwStr || '').split(',').map(function(s){ return low(s).trim(); }).filter(Boolean);
  var exs = String(exStr || '').split(',').map(function(s){ return low(s).trim(); }).filter(Boolean);
  if (!kws.length) return '';
  return _bcLinesTxt_(_bcProdLinesOf_(o).filter(function(l){
    var t = low(l.name);
    return kws.some(function(kw){ return kw.split('+').map(function(x){ return x.trim(); }).filter(Boolean).every(function(x){ return t.indexOf(x) !== -1; }); }) && !exs.some(function(x){ return t.indexOf(x) !== -1; });
  }));
}
// Dòng có MÃ SP nằm trong danh sách mã (không phân biệt hoa/thường).
function _bcProdTextCodes_(o, codeList){
  var want = {}; (codeList || []).forEach(function(c){ c = String(c == null ? '' : c).trim().toLowerCase(); if (c) want[c] = 1; });
  return _bcLinesTxt_(_bcProdLinesOf_(o).filter(function(l){ return l.code && want[String(l.code).toLowerCase()]; }));
}
// ═══════════ HẾT BONUS CORE ═══════════

// Port js/12 _bonusCodeTokens_ + _bonusDedupeOrders_ (sua 1 noi phai sua ca 2): don khong co ma trong ghi chu thi giu nguyen.
function _csCodeTokens_(note) {
  var t = {}, up = String(note == null ? '' : note).normalize('NFC').toUpperCase(), re = /(^|[^A-Z0-9])((?:NG)?\d{1,5}T\d{1,2})(?:\/\d{2,4})?(?![A-Z0-9])/g, m;
  while ((m = re.exec(up))) { t[m[2]] = true; }
  return t;
}
function _csDedupeMine_(list) {
  list = list || [];
  var keyOf = function(o) {
    var codes = Object.keys(_csCodeTokens_(o && o.ghiChu)).sort();
    if (!codes.length) return '';
    var sale = String((o && o.saleBan) || '').toLowerCase().split(/[,;\s]+/).filter(Boolean).sort().join(',');
    return codes.join('+') + '|' + String((o && o.date) || '') + '|' + sale;
  };
  var keep = {}, any = false;
  list.forEach(function(o, i) {
    var k = keyOf(o); if (!k) return;
    if (keep[k] === undefined) { keep[k] = i; return; }
    any = true;
    if ((Number(o.giaTri) || 0) > (Number(list[keep[k]].giaTri) || 0)) keep[k] = i;
  });
  if (!any) return list;
  return list.filter(function(o, i) { var k = keyOf(o); return !k || keep[k] === i; });
}
function buildCsStats_(cs, dateFrom, dateTo) {
  cs = String(cs || '').trim();
  if (!cs) return { ok: false, error: 'Thiếu tên CS.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateFrom || '') || !/^\d{4}-\d{2}-\d{2}$/.test(dateTo || '')) return { ok: false, error: 'Khoảng ngày không hợp lệ (cần dạng YYYY-MM-DD).' };
  if (dateFrom > dateTo) return { ok: false, error: 'Ngày bắt đầu phải trước ngày kết thúc.' };

  // 1) Tên của CS này: tên đang chọn + các tên/bí danh khai báo ở tài khoản (Users.names)
  // NGUYÊN NHÂN GỐC (đã sửa): ô "CS đang dùng" của Pancake AI lấy USERNAME đăng nhập (vd 'yennth' — xem
  // handleGetCsNames: u.username || u.name), còn đơn/Base ghi theo TÊN SALE (vd 'yenNTH2004' trong Users.names).
  // Trước đây chỉ so cs với names + name, KHÔNG so với username → không tìm ra tài khoản → names chỉ còn ['yennth']
  // → 0 đơn và không đọc được % hoa hồng/kênh/team ("Nguồn %: Chưa cài"). Nay so cả username.
  var names = [cs], user = null;
  try {
    readUsers_(getCrmSS_().getSheetByName(SH_USER)).forEach(function(u) {
      var all = (u.names || []).concat([u.name, u.username]);
      if (all.some(function(x) { return x && _normTxt_(x) === _normTxt_(cs); })) {
        user = user || u;
        all.forEach(function(x) { if (x && names.indexOf(x) === -1) names.push(x); });
      }
    });
  } catch (eU) {}
  var myFold = {};
  _expandSaleFilterWithPancakeAliases_(names).forEach(function(n) { myFold[_normTxt_(n)] = true; });
  function pick(map) { // lay gia tri cua ten dau tien co trong map (INDIVIDUAL_RATES/SALE_CHANNELS khoa theo ten Sale)
    if (!map || typeof map !== 'object') return undefined;
    for (var i = 0; i < names.length; i++) if (Object.prototype.hasOwnProperty.call(map, names[i])) return map[names[i]];
    return undefined;
  }

  // 2) Don cua CS trong ky (Pos da ghep Base, da chia sale/30-70) — cung bo loc voi Bao cao B/E
  var rep = buildSalesReportB_({ dateFrom: dateFrom, dateTo: dateTo, sale: names });

  // 3) Cau hinh hoa hong / thuong (admin cai o CRM)
  var indiv = pick(_csJsonSetting_('individualRates', {})) || {};
  var channel = pick(_csJsonSetting_('saleChannels', {})) || '';
  var chRates = _csJsonSetting_('channelCommissionRates', {});
  var programs = _csJsonSetting_('bonusPrograms', []); if (!Array.isArray(programs)) programs = [];
  var prodMap = _csJsonSetting_('bonusProductMap', {}), orderOvr = _csJsonSetting_('bonusOrderOvr', {}); // dem san pham / vong chuoi / charm mix (tab "Chi tiet thuong")
  var hasGocField = (rep.orders || []).some(function(x) { return !!x.baseNgayTao; }); // backend cu/khong ghep Base -> giu cach cu
  var teamRate = null, teamName = '';
  try {
    readTeams_(getCrmSS_().getSheetByName(SH_TEAM)).forEach(function(t) {
      if (teamRate) return;
      var inTeam = names.some(function(n) { return t.leader === n || (t.members || []).indexOf(n) !== -1; });
      if (inTeam) { teamRate = t.ratePct || { above15: 0, below15: 0 }; teamName = t.name; }
    });
  } catch (eT) {}
  var hasA = indiv.above15 !== undefined && indiv.above15 !== null && indiv.above15 !== '';
  var hasB = indiv.below15 !== undefined && indiv.below15 !== null && indiv.below15 !== '';
  var teamA = teamRate && Number(teamRate.above15) > 0, teamB = teamRate && Number(teamRate.below15) > 0;
  var def = channel === 'online' ? { a: 1.5, b: 1, label: 'Mặc định Online' } : channel === 'offline' ? { a: 1, b: 0.8, label: 'Mặc định Offline' } : null;
  function src(has, teamHas) { return has ? 'Cá nhân' : (teamHas ? 'Team ' + teamName : (def ? def.label : 'Chưa cài')); }
  var rateA = hasA ? Number(indiv.above15) : (teamA ? Number(teamRate.above15) : (def ? def.a : 0));
  var rateB = hasB ? Number(indiv.below15) : (teamB ? Number(teamRate.below15) : (def ? def.b : 0));
  function channelRate(kenh) { // % rieng cua nguon don (vd facebook = 1%) — bo qua nguong 15tr
    var k = String(kenh || '').trim().toLowerCase();
    if (!k) return null;
    if (k === 'facebook' && !Object.prototype.hasOwnProperty.call(chRates, k)) return 1;
    if (!Object.prototype.hasOwnProperty.call(chRates, k)) return null;
    var v = chRates[k];
    return (v === '' || v === null || v === undefined || isNaN(Number(v))) ? null : Number(v);
  }

  // 4) Duyet don: so don, doanh thu (phan cua toi), hoa hong
  var T = _bizRules_().commissionThreshold; // cau hinh duoc (bizRules), mac dinh = CS_COMMISSION_THRESHOLD_ — phai khop COMMISSION_THRESHOLD o client (js/06)
  var totalOrders = 0, revenue = 0;
  var ordA = 0, ordB = 0, revA = 0, revB = 0, ordCh = 0, revCh = 0, commCh = 0, chBreak = {};
  var mine = []; // don cua toi (de cham thuong)
  (rep.orders || []).forEach(function(o) {
    var giaTri = Number(o.giaTriSauGiam) || 0, frac = 0;
    if (o.saleShares && o.saleShares.length) {
      o.saleShares.forEach(function(x) { if (myFold[_normTxt_(x.name)]) frac += Number(x.frac) || 0; });
    } else {
      var ns = String(o.saleBanValid || '').split(',').map(function(x) { return x.trim(); }).filter(Boolean);
      if (ns.length) { var c = 0; ns.forEach(function(x) { if (myFold[_normTxt_(x)]) c++; }); frac = c / ns.length; }
    }
    if (!(frac > 0)) return;
    var share = giaTri * frac * (Number(o.saleRatio) || 1);
    totalOrders++; revenue += share;
    // THUONG THEO DON: don dat quy tac thi TIEN THUONG CHIA DEU cho cac sale tham gia (yeu cau Duyen 2026-10-08; thay cho
    // quy tac "chi nguoi tao" 2026-10-07). nSales = so sale tren don; moi nguoi nhan best.amount / nSales.
    var nSales = (o.saleShares && o.saleShares.length) ? (o.saleShares.filter(function(x) { return Number(x.frac) > 0; }).length || o.saleShares.length)
      : (String(o.saleBanValid || '').split(',').map(function(x) { return x.trim(); }).filter(Boolean).length || 1);
    var bInfo = _bcOrderInfo_(Object.assign({}, o, { giaTriDon: giaTri }), prodMap, orderOvr);
    var _mDate = o.baseNgayTao || _csYmdFromDmy_(o.ngayTaoDon);
    if (_csCodeMonthOk_(o.ghiChu, _mDate)) mine.push({ date: _mDate, time: (String(o.ngayTaoDon || '').match(/(\d{1,2}):(\d{2})/) || [''])[0], giaTri: giaTri, share: share, nSales: nSales, sanPham: o.sanPham,
      goc: !hasGocField || !!o.donGoc, info: bInfo,
      // truong phuc vu gop don GHEP khi xet thuong theo don (_bcMergeGhepBills_): ghi chu, SDT, bo sale, trang thai, ma SP/SL
      ghiChu: o.ghiChu, soDienThoai: o.soDienThoai, saleBan: o.saleBanValid, trangThai: o.trangThai, maSanPham: o.maSanPham, soLuong: o.soLuong });
    var chC = _csChannelCommissionOf_(o, channelRate);   // luat vang kenh Nguon (10k 1,5% / 14k 1%) hoac % kenh admin cai; null = theo moc 15tr
    if (chC !== null) {
      ordCh++; revCh += share; commCh += share * chC.rate / 100;
      var kk = chC.key;
      if (!chBreak[kk]) chBreak[kk] = { revenue: 0, rate: chC.rate };
      chBreak[kk].revenue += share;
    } else if (giaTri >= T) { ordA++; revA += share; }
    else { ordB++; revB += share; }
  });
  var commA = revA * rateA / 100, commB = revB * rateB / 100;

  mine = _csDedupeMine_(mine);   // 1 don nhieu ban sao (cung bo ma ghi chu + ngay Base + bo sale) -> 1 dong, giu gia tri lon nhat (port js/12 _bonusDedupeOrders_; Duyen 2026-12-02)
  // 5) Thuong (port _computeBonusData_ cho 1 sale)
  var startYmd = (user && user.startDate) ? String(user.startDate) : '';
  var bonusItems = [], bonusTotal = 0;
  var byDay = {};
  mine.forEach(function(o) {
    // THUONG THEO DON GOC (Duyen 2026-11-04): so don/ngay, don dau tien va doanh so ngay CHI tinh don goc (ma bo dem sach, co tren Base+Pos), theo ngay tao Base.
    // Don chia A+B: moi nguoi +1 don, doanh so = phan duoc chia. Truoc day don khong phai don goc van bi dem so don (chi doanh thu moi bo loc goc).
    if (!o.goc) return;
    if (!byDay[o.date]) byDay[o.date] = { date: o.date, revenue: 0, count: 0, first: null };
    var g = byDay[o.date];
    g.revenue += o.share;
    g.count++;
    if (o.time && (g.first === null || o.time < g.first)) g.first = o.time;
  });
  Object.keys(byDay).forEach(function(k) {
    var g = byDay[k], bestTier = null, bestRev = null, bestFirst = null;
    programs.forEach(function(p) {
      if (!_csBonusApplies_(p, g.date, channel, startYmd)) return;
      if (p.revenue && p.revenue.enabled && p.revenue.scope === 'day') {
        var mn = (p.revenue.min !== '' && p.revenue.min != null) ? Number(p.revenue.min) : null;
        var mx = (p.revenue.max !== '' && p.revenue.max != null) ? Number(p.revenue.max) : null;
        if ((mn === null || g.revenue >= mn) && (mx === null || g.revenue <= mx)) {
          var amt = Number(p.bonusAmount) || 0;
          if (amt > 0 && (!bestRev || amt > bestRev.amount)) bestRev = { amount: amt, program: p, detail: 'Doanh số ngày ' + _csMoney_(g.revenue) };
        }
      }
      if (p.tier && p.tier.enabled && (p.tier.rows || []).length && g.count > 0) {
        var hit = null;
        p.tier.rows.slice().sort(function(a, b) { return Number(a.count) - Number(b.count); }).forEach(function(t) { if (g.count >= Number(t.count)) hit = t; });
        if (hit) {
          var amt2 = Number(hit.bonus) || 0;
          if (amt2 > 0 && (!bestTier || amt2 > bestTier.amount)) bestTier = { amount: amt2, program: p, detail: 'Đạt ' + g.count + ' đơn/ngày (bậc từ ' + hit.count + ' đơn)' };
        }
      }
      if (p.firstOrder && p.firstOrder.enabled && g.count > 0) {
        var amt3 = Number(p.firstOrder.amount) || 0;
        if (amt3 > 0 && (!bestFirst || amt3 > bestFirst.amount)) bestFirst = { amount: amt3, program: p, detail: 'Đơn đầu tiên trong ngày' + (g.first ? ' (lúc ' + g.first + ')' : '') };
      }
    });
    [[bestTier, 'Theo ngày (số đơn)'], [bestRev, 'Theo ngày (doanh số)'], [bestFirst, 'Theo ngày (đơn đầu tiên)']].forEach(function(pr) {
      if (!pr[0]) return;
      bonusTotal += pr[0].amount;
      bonusItems.push({ date: g.date, scope: pr[1], program: pr[0].program.name, amount: pr[0].amount, detail: pr[0].detail });
    });
  });
  // GOP DON GHEP (Duyen 2026-11-04, port js/12): 2 don goc cung khach + cung sale, ghi chu tro nhau ("GHEP DON CUNG 663T10") = 1 bill khi xet moc. CHI vong thuong theo don nay;
  // so don/doanh thu/hoa hong/thuong theo ngay o tren giu tung don. Don gop dem lai san pham (info) tu tong SP cua ca 2 don.
  _bcMergeGhepBills_(mine, function(o) { return !!o.goc; }).map(function(o) {
    return o.ghepSoDon > 1 ? Object.assign({}, o, { info: _bcOrderInfo_(Object.assign({}, o, { giaTriDon: o.giaTri }), prodMap, orderOvr) }) : o;
  }).forEach(function(o) {
    if (!o.goc) return;   // thuong theo don cung chi tinh don goc
    var best = null, bestTc = null, extraSp = [];   // extraSp: thuong theo SAN PHAM = cong don, khong tranh "best" voi combo/gia tri don (Duyen 2026-11-04)
    programs.forEach(function(p) {
      if (!_csBonusApplies_(p, o.date, channel, startYmd)) return;
      if (_bcNoCancel_(p) && _bcOrderCancelled_(o)) return;   // KT: khong ap dung cho don phat sinh huy (Tourmaline cao cap)
      var _pc = _bcCodes_(p);
      var _tcOrder = _bcIsTourCaoCapName_(p.name) && p.revenue && p.revenue.enabled && p.revenue.scope === 'order';   // T21/T31: moc gia tri don tinh o nhanh duoi (1 lan/CT, co nguong)
      if (!_tcOrder && (_pc.length || (p.product && String(p.product).trim()))) {
        var pq = _pc.length ? _bcCodeQty_(o, _pc) : _csBonusProductQty_(o.sanPham, p.product, o.soLuong, p.excludeProduct);
        if (pq.matched && pq.qty > 0) {
          var amt = (Number(p.bonusAmount) || 0) * pq.qty;
          if (amt > 0) extraSp.push({ amount: amt, program: p, detail: 'SL: ' + pq.qty + ' × ' + _csMoney_(Number(p.bonusAmount) || 0) + ' — SP: "' + String(o.sanPham || '') + '"' });
        }
      }
      if (p.revenue && p.revenue.enabled && p.revenue.scope === 'order') {
        var mn = (p.revenue.min !== '' && p.revenue.min != null) ? Number(p.revenue.min) : null;
        var mx = (p.revenue.max !== '' && p.revenue.max != null) ? Number(p.revenue.max) : null;
        var isVongP = _bcIsVongProgram_(p), minSP = _bcMinProducts_(p), measured = o.giaTri, dtl = 'Giá trị đơn ' + _csMoney_(o.giaTri), okP = true;
        if (isVongP) { // Bill vong mix charm: moc tinh tren PHAN VONG + CHARM MIX (port y het js/12 _computeBonusData_)
          okP = o.info.hasVong && o.info.vongRev !== null;
          measured = o.info.vongRev; dtl = 'Phần vòng + charm mix ' + _csMoney_(o.info.vongRev || 0) + ' (đơn ' + _csMoney_(o.giaTri) + ')';
        } else {
          okP = _csRequireProductOk_(p, o.sanPham);
          var rk = _bcRequireKw_(p);
          if (rk && !String(p.requireProduct == null ? '' : p.requireProduct).trim()) okP = _csRequireProductOk_({ requireProduct: rk }, o.sanPham);   // o rong cung dung khoa du phong (Tourmaline cao cap -> 'nhẫn tour')
          var _rc = _bcCodes_(p);
          if (_rc.length) okP = _bcCodeQty_(o, _rc).matched;   // tich ma chuan -> don phai co it nhat 1 ma
          if (minSP > 0) { okP = okP && o.info.nProducts >= minSP; dtl += ' — ' + o.info.nProducts + ' sản phẩm'; }
        }
        if (okP && (mn === null || measured >= mn) && (mx === null || measured <= mx)) {
          var amt2 = Number(p.bonusAmount) || 0;
          if (amt2 > 0) {
            if (_bcIsTourCaoCapName_(p.name)) { if (!bestTc || amt2 > bestTc.amount) bestTc = { amount: amt2, program: p, detail: dtl }; }
            else if (!best || amt2 > best.amount) best = { amount: amt2, program: p, detail: dtl };
          }
        }
      }
    });
    // QUY TAC (Duyen 2026-12-02 chot lai, port js/12 _computeBonusData_): 1 don chi ap dung thuong THEO SAN PHAM (cong don) + DUNG 1 CT theo bill (muc cao nhat; hoa muc -> theo don); khong ap 2 CT theo bill cho 1 bill.
    var cands = [];
    if (best) cands.push({ ex: best, scope: 'Theo đơn' });
    extraSp.forEach(function(ex) { cands.push({ ex: ex, scope: 'Theo sản phẩm' }); });
    if (bestTc) cands.push({ ex: bestTc, scope: 'Theo sản phẩm' });   // T21/T31 cong rieng cung combo/vong + Ty Huu (Duyen 2026-12-02)
    cands.forEach(function(pick) {
      var n = o.nSales > 1 ? o.nSales : 1, pex = pick.ex, part = Math.round(pex.amount / n); // chia deu cho sale tham gia
      bonusTotal += part;
      bonusItems.push({ date: o.date, scope: pick.scope, program: pex.program.name, amount: part, detail: pex.detail + (pick.scope === 'Theo đơn' && o.ghepSoDon > 1 ? ' — GỘP ' + o.ghepSoDon + ' đơn ghép (' + (o.ghepMaDon || []).join(' + ') + ')' : '') + (n > 1 ? ' — thưởng ' + _csMoney_(pex.amount) + ' chia đều ' + n + ' sale' : '') });
    });
  });
  bonusItems.sort(function(a, b) { return String(a.date).localeCompare(String(b.date)); });

  // Chuong trinh thuong dang ap dung cho CS trong ky (de CS biet minh dang co chuong trinh nao)
  var activePrograms = programs.filter(function(p) {
    if (p.dateFrom && p.dateFrom > dateTo) return false;
    if (p.dateTo && p.dateTo < dateFrom) return false;
    return _csBonusApplies_(p, dateFrom, channel, '') || _csBonusApplies_(p, dateTo, channel, '') || !!(p.probationDay && p.probationDay.enabled);
  }).map(function(p) { return { name: p.name || '', dateFrom: p.dateFrom || '', dateTo: p.dateTo || '', summary: _csBonusSummary_(p) }; });

  // 6) Ty le chot (tu ty le chot theo Sale cua Bao cao B: so don chot / so khach tuong tac)
  var closeRate = null;
  (rep.saleCloseRate || []).forEach(function(r) {
    if (myFold[_normTxt_(r.name)]) {
      if (!closeRate) closeRate = { held: 0, closed: 0, rate: 0 };
      closeRate.held += Number(r.held) || 0; closeRate.closed += Number(r.closed) || 0;
    }
  });
  if (closeRate) closeRate.rate = closeRate.held ? Math.round(closeRate.closed / closeRate.held * 1000) / 10 : 0;

  return {
    ok: true, cs: cs, names: names, from: dateFrom, to: dateTo,
    totalOrders: totalOrders, revenue: Math.round(revenue),
    closeRate: closeRate,
    commission: {
      threshold: T, rateAbove15: rateA, rateBelow15: rateB, sourceAbove15: src(hasA, teamA), sourceBelow15: src(hasB, teamB),
      ordersAbove15: ordA, revenueAbove15: Math.round(revA), commissionAbove15: Math.round(commA),
      ordersBelow15: ordB, revenueBelow15: Math.round(revB), commissionBelow15: Math.round(commB),
      ordersChannel: ordCh, revenueChannel: Math.round(revCh), commissionChannel: Math.round(commCh), channelBreakdown: chBreak,
      total: Math.round(commA + commB + commCh)
    },
    bonus: { total: Math.round(bonusTotal), items: bonusItems, activePrograms: activePrograms },
    ghepLoi: (rep.ghep && rep.ghep.loi) ? rep.ghep.loi : ''
  };
}

// ═══════════════════════════════════════════════════════════════
//  BAO CAO C: SO SANH THEO KY (tuan/thang/quy/tuy chinh) — theo Nhan vien (Sale ban) & Kenh ban
//  Co doi chieu KPI/chi tieu (doc tu tab rieng KPI_ChiTieu, Duyen tu dien tay).
// ═══════════════════════════════════════════════════════════════

var KPI_SHEET = 'KPI_ChiTieu';

// Tao san tab KPI_ChiTieu (co huong dan + vi du) neu chua co — de Duyen tu dien chi tieu.
function ensureKPISheet_() {
  var ss = getCrmSS_();
  var sh = ss.getSheetByName(KPI_SHEET);
  if (sh) return sh;
  sh = ss.insertSheet(KPI_SHEET);
  var rows = [
    ['PeriodKey', 'LoaiDoiTuong', 'TenDoiTuong', 'KPI_ChiTieu', 'GhiChu'],
    ['2026-W35', 'sale', 'ngoctuoi2k3', 50000000, 'VÍ DỤ — tuần ISO: YYYY-Wnn (Thứ 2 → Chủ nhật). Xóa dòng ví dụ này.'],
    ['2026-08', 'sale', 'ngoctuoi2k3', 200000000, 'VÍ DỤ — tháng: YYYY-MM. Xóa dòng ví dụ này.'],
    ['2026-Q3', 'kenh', 'Tiktok', 500000000, 'VÍ DỤ — quý: YYYY-Qn (Q1..Q4). Xóa dòng ví dụ này.'],
    ['', '', '', '', 'LoaiDoiTuong chỉ nhận "sale" hoặc "kenh". TenDoiTuong phải gõ ĐÚNG y nguyên tên Sale bán / Kênh bán đang dùng trong DT TỔNG (phân biệt hoa/thường, khoảng trắng). Với kỳ "Tùy chỉnh" (2 khoảng ngày tự chọn) sẽ không tra được KPI vì không có PeriodKey cố định — chỉ áp dụng cho Tuần/Tháng/Quý.']
  ];
  sh.getRange(1, 1, rows.length, 5).setValues(rows);
  sh.getRange(1, 1, 1, 5).setFontWeight('bold');
  try { sh.autoResizeColumns(1, 5); } catch (ecw) {}
  return sh;
}

function readKPITargets_() {
  var ss = getCrmSS_();
  var sh = ss.getSheetByName(KPI_SHEET);
  if (!sh) { ensureKPISheet_(); sh = ss.getSheetByName(KPI_SHEET); }
  var last = sh.getLastRow();
  var map = {};
  if (last < 2) return map;
  var vals = sh.getRange(2, 1, last - 1, 4).getValues();
  for (var i = 0; i < vals.length; i++) {
    var periodKey = String(vals[i][0] || '').trim();
    var entType = String(vals[i][1] || '').trim().toLowerCase();
    var entName = String(vals[i][2] || '').trim();
    var kpi = Number(vals[i][3]) || 0;
    if (!periodKey || !entType || !entName) continue;
    map[periodKey + '|' + entType + '|' + entName] = kpi;
  }
  return map;
}

function getKPI_(kpiMap, periodKey, entType, entName) {
  if (!periodKey) return 0;
  return kpiMap[periodKey + '|' + entType + '|' + entName] || 0;
}

// Thu 2 cua tuan chua ngay d (khong doi d truyen vao)
function _getMonday_(d) {
  // Tim dung Thu Hai cua tuan chua ngay duong lich VN cua d — tinh toan hoan toan bang UTC +
  // offset co dinh (qua _vnYmdParts_), KHONG dung .getDay()/.getDate() truc tiep cua d (phu
  // thuoc cau hinh Time Zone du an, cung nguyen nhan gay bug "nhay ngay" da gap).
  var p = _vnYmdParts_(d);
  var utcRep = new Date(Date.UTC(p.y, p.mo - 1, p.d)); // chi dung de doc thu trong tuan (getUTCDay doc dung, khong phu thuoc offset)
  var dow = utcRep.getUTCDay();
  var diff = (dow === 0 ? -6 : 1) - dow;
  var mp = new Date(Date.UTC(p.y, p.mo - 1, p.d + diff));
  return _vnMidnight_(mp.getUTCFullYear(), mp.getUTCMonth() + 1, mp.getUTCDate());
}
function _isoWeekRange_(baseDate, weekOffset) {
  var mon = _getMonday_(baseDate);
  // .setDate()/.getDate() o day CHI dung de CONG/TRU so ngay (khong doc ngay duong lich) —
  // an toan du may chu cau hinh Time Zone gi, vi Viet Nam khong co gio mua he nen +7 ngay luon
  // dung dung 7*24h bat ke mui gio nen la gi.
  mon.setDate(mon.getDate() + weekOffset * 7);
  var sun = new Date(mon); sun.setDate(sun.getDate() + 6);
  return { from: mon, to: sun };
}
function _isoWeekKey_(d) {
  var p = _vnYmdParts_(d);
  var dt = new Date(Date.UTC(p.y, p.mo - 1, p.d));
  var dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  var yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  var weekNo = Math.ceil((((dt - yearStart) / 86400000) + 1) / 7);
  return dt.getUTCFullYear() + '-W' + String(weekNo).padStart(2, '0');
}
function _monthRange_(baseDate, monthOffset) {
  var p = _vnYmdParts_(baseDate);
  var y = p.y, m = (p.mo - 1) + monthOffset; // m la thang muc tieu, 0-index, truoc khi normalize nam
  var from = _vnMidnight_(y, m + 1, 1);
  var lastDayUtc = new Date(Date.UTC(y, m + 1, 0)); // ngay 0 cua thang ke tiep = ngay cuoi thang muc tieu
  var to = _vnMidnight_(lastDayUtc.getUTCFullYear(), lastDayUtc.getUTCMonth() + 1, lastDayUtc.getUTCDate());
  return { from: from, to: to };
}
function _monthKey_(d) { var p = _vnYmdParts_(d); return p.y + '-' + String(p.mo).padStart(2, '0'); }
function _quarterRange_(baseDate, quarterOffset) {
  var p = _vnYmdParts_(baseDate);
  var y = p.y, q = Math.floor((p.mo - 1) / 3) + quarterOffset;
  var yy = y + Math.floor(q / 4), qq = ((q % 4) + 4) % 4;
  var startMonth = qq * 3; // 0-index
  var from = _vnMidnight_(yy, startMonth + 1, 1);
  var lastDayUtc = new Date(Date.UTC(yy, startMonth + 3, 0));
  var to = _vnMidnight_(lastDayUtc.getUTCFullYear(), lastDayUtc.getUTCMonth() + 1, lastDayUtc.getUTCDate());
  return { from: from, to: to };
}
function _yearRange_(baseDate, yearOffset) {
  var p = _vnYmdParts_(baseDate);
  var y = p.y + yearOffset;
  return { from: _vnMidnight_(y, 1, 1), to: _vnMidnight_(y, 12, 31) };
}
function _yearKey_(d) { return String(_vnYmdParts_(d).y); }
function _quarterKey_(d) { var p = _vnYmdParts_(d); return p.y + '-Q' + (Math.floor((p.mo - 1) / 3) + 1); }
function _ymdLocal_(d) { return _vnYmd_(d); } // giu ten cu de khoi phai sua noi goi, tro thang ve ham VN chuan
function _labelVN_(d) {
  var p = _vnYmdParts_(d);
  return String(p.d).padStart(2, '0') + '/' + String(p.mo).padStart(2, '0') + '/' + p.y;
}

// Tinh khoang ngay + PeriodKey cua ky nay & ky truoc, tuy periodType.
// 'yyyy-MM-dd' (o <input type=date>) HOAC 'dd/MM/yyyy' -> Date 0h gio VN; khong doc duoc -> null. Dung cho ky tuy chinh Bao cao C.
function _customDateToDate_(v) {
  var ymd = _dateStrToVnYmd_(v);
  if (!ymd) return null;
  var m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? _vnMidnight_(Number(m[1]), Number(m[2]), Number(m[3])) : null;
}
function _resolvePeriods_(filters) {
  var today = new Date();
  var periodType = filters.periodType || 'week';
  var cur, prev, curKey = '', prevKey = '';

  if (periodType === 'week') {
    var wOff = Number(filters.weekOffset) || 0;
    cur = _isoWeekRange_(today, wOff);
    prev = _isoWeekRange_(today, wOff - 1);
    curKey = _isoWeekKey_(cur.from); prevKey = _isoWeekKey_(prev.from);
  } else if (periodType === 'month') {
    var mOff = Number(filters.monthOffset) || 0;
    cur = _monthRange_(today, mOff);
    prev = _monthRange_(today, mOff - 1);
    curKey = _monthKey_(cur.from); prevKey = _monthKey_(prev.from);
  } else if (periodType === 'quarter') {
    var qOff = Number(filters.quarterOffset) || 0;
    cur = _quarterRange_(today, qOff);
    prev = _quarterRange_(today, qOff - 1);
    curKey = _quarterKey_(cur.from); prevKey = _quarterKey_(prev.from);
  } else if (periodType === 'year') {
    var yOff = Number(filters.yearOffset) || 0;
    cur = _yearRange_(today, yOff);
    prev = _yearRange_(today, yOff - 1);
    curKey = _yearKey_(cur.from); prevKey = _yearKey_(prev.from);
  } else { // custom — 2 khoang ngay hoan toan tu chon, khong lien quan nhau, KHONG co PeriodKey KPI
    // NGUYEN NHAN GOC "ky tuy chinh khong ra ket qua, ca 2 ky hien 10/11 - 10/11" (Duyen 2026-11-10): o <input type=date> gui 'yyyy-MM-dd' con parseVNDate_ CHI doc 'dd/MM/yyyy'
    // -> null -> roi ve HOM NAY cho ca 4 dau mut => 2 ky giong het nhau (+0%). Nay doc ca 2 dinh dang qua _customDateToDate_.
    cur = { from: _customDateToDate_(filters.customCurFrom) || today, to: _customDateToDate_(filters.customCurTo) || today };
    prev = { from: _customDateToDate_(filters.customPrevFrom) || today, to: _customDateToDate_(filters.customPrevTo) || today };
    curKey = ''; prevKey = '';
  }
  return {
    curFrom: _ymdLocal_(cur.from), curTo: _ymdLocal_(cur.to), curKey: curKey, curLabel: _labelVN_(cur.from) + ' - ' + _labelVN_(cur.to),
    prevFrom: _ymdLocal_(prev.from), prevTo: _ymdLocal_(prev.to), prevKey: prevKey, prevLabel: _labelVN_(prev.from) + ' - ' + _labelVN_(prev.to)
  };
}

function buildSalesReportC_(filters) {
  filters = filters || {};
  var dateField = filters.dateField === 'thoiGianHT' ? 'thoiGianHT' : 'ngayTao';
  var per = _resolvePeriods_(filters);
  var kpiMap = readKPITargets_();
  var UNASSIGNED = '(chưa gán sale)';
  var saleFilterArr = Array.isArray(filters.sale) ? filters.sale.filter(function(s){return s;}) : [];
  var saleFilterFoldC = _expandSaleFilterWithPancakeAliases_(saleFilterArr).map(_normTxt_);
  var wantSaleC_ = _saleWantedFn_(saleFilterFoldC);
  var kenhFilterArr = Array.isArray(filters.kenh) ? filters.kenh.filter(function(s){return s;}) : [];
  var sanPhamTerms = _foldTermsCSV_(filters.sanPham);
  // Giong het quy uoc "Tinh theo nguoi tao don" cua buildSalesReportA_: tich thi tinh TRON VEN
  // ket qua cho DUNG 1 nguoi (cot "Người tạo" that su cua DT TONG), bo tich thi chia deu cho
  // tat ca sale dung ten tren don (mac dinh, giu nguyen hanh vi cu).
  var byCreator = !!filters.byCreator;

  var rows = null;   // doc DT Tong LAZY: che do Pos (mac dinh) khong can doc -> bao cao C nhanh hon
  // Gom theo entity rieng cho tung ky (cur/prev), dung dung logic chia tien theo N sale/don
  // nhu buildSalesReportA_ (so don khong chia — o day khong can so don nen bo qua, chi lay tien).
  function aggregate(fromStr, toStr) {
    if (rows === null) rows = readDTTong_();
    var bySale = {}, byKenh = {};
    var matchedOrders = [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var dt = parseVNDate_(row[dateField]);
      if (!dateInRange_(dt, fromStr, toStr)) continue;
      if (_isExcludedOrderStatus_(row.trangThai)) continue; // bo don Huy/Tra lai/Hoan tien/Thai bai/Khieu nai (Quy che thu lao Sale)
      if (kenhFilterArr.length && kenhFilterArr.indexOf(row.kenhBan) === -1) continue;
      var salesOnRow = splitMulti_(row.saleBan, ',').filter(function(x){ return !_isNumericTag_(x); }); // loai STT Pancake
      if (saleFilterFoldC.length && !salesOnRow.some(function(s){ return saleFilterFoldC.indexOf(_normTxt_(s)) !== -1; })) continue;
      if (!_pMatchAny_(row.sanPham, sanPhamTerms)) continue;
      matchedOrders.push(row);
      var kName = row.kenhBan || '(chưa có kênh)';
      byKenh[kName] = (byKenh[kName] || 0) + row.giaTriDon;
      if (byCreator) {
        var creatorName = row.nguoiTao || UNASSIGNED;
        bySale[creatorName] = (bySale[creatorName] || 0) + row.giaTriDon;
      } else {
        var salesList = splitMulti_(row.saleBan, ',').filter(function(x){ return !_isNumericTag_(x); }); // loai STT Pancake
        if (salesList.length === 0) salesList = [UNASSIGNED];
        var n = salesList.length;
        for (var k = 0; k < salesList.length; k++) {
          if (!wantSaleC_(salesList[k])) continue;   // dang loc Sale: khong liet ke nguoi dong ban nam ngoai bo loc
          bySale[salesList[k]] = (bySale[salesList[k]] || 0) + row.giaTriDon / n;
        }
      }
    }
    return { bySale: bySale, byKenh: byKenh, orders: matchedOrders };
  }

  // NGUON SO LIEU (Duyen 2026-11-10: "bao cao C tinh theo POS"): mac dinh lay tu Bao cao B (don Pos, da ghep Base/chia theo phan tung sale) cho CA 2 KY,
  // loc Sale/Kenh/San pham cua mau loc nhanh ap NHU NHAU cho 2 ky. Giu DT Tong (Base) khi: filters.source==='base', hoac 'tinh theo nguoi tao don' (Pos khong co cot nay),
  // hoac moc ngay 'thoiGianHT' (Pos khong co ngay hoan thanh).
  var usePos = filters.source !== 'base' && !byCreator && dateField === 'ngayTao';
  var _kenhPageById = null, _kenhPageByName = null;
  function kenhOfPosOrder_(o) {
    if (!_kenhPageById) { _kenhPageById = readPancakePageMap_(); _kenhPageByName = readPancakePageMapByName_(); }
    return _donKenhFromNguon_(o.nguonDon, _kenhPageById, _kenhPageByName) || o.nguonDon || '(chưa có kênh)';   // kenh chuan qua PancakePageMap (cung bo chon Kenh ban voi Bao cao A); khong khop -> giu Nguon don
  }
  // Don Pos cua 1 ky (da gan kenh chuan + phan chia tung sale), CACHE rieng tung ky de 2 ky tinh SONG SONG (xem warmPart) va xem lai ra ngay.
  function posOrdersForPeriod_(fromStr, toStr) {
    var ck = _reportCacheKey_('salesCpos_', { f: fromStr, t: toStr, sale: saleFilterArr, sp: filters.sanPham || '' });
    var hit = _cacheGetBig_(ck);
    if (hit) { try { return JSON.parse(hit); } catch (eH) {} }
    var rb = buildSalesReportB_({ dateFrom: fromStr, dateTo: toStr, sale: saleFilterArr, sanPham: filters.sanPham || '' });
    var list = (rb.orders || []).map(function(o) {
      return { ngayTao: o.ngayTaoDon, kenh: kenhOfPosOrder_(o), shares: (o.bsx || []).filter(function(x) { return x[0] !== UNASSIGNED; }),   // B bo dong "(chua gan sale)" khoi Theo Sale -> C cung bo, de 2 bao cao khop nhau
               sanPham: o.sanPham, giaTriDon: o.giaTriSauGiam, trangThai: o.trangThai, id: o.posRow || '' };
    });
    try { _cachePutBig_(ck, JSON.stringify(list), 600); } catch (eP) {}
    return list;
  }
  function aggregatePos(fromStr, toStr) {
    var bySale = {}, byKenh = {}, matchedOrders = [];
    posOrdersForPeriod_(fromStr, toStr).forEach(function(o) {
      if (kenhFilterArr.length && kenhFilterArr.indexOf(o.kenh) === -1) return;
      var total = 0;
      o.shares.forEach(function(x) { bySale[x[0]] = (bySale[x[0]] || 0) + x[1]; total += x[1]; });
      byKenh[o.kenh] = (byKenh[o.kenh] || 0) + total;
      matchedOrders.push({ ngayTao: o.ngayTao, thoiGianHT: '', kenhBan: o.kenh, saleBan: o.shares.map(function(x) { return x[0]; }).join(', '),
                           sanPham: o.sanPham, giaTriCoc: 0, giaTriDon: o.giaTriDon, giaiDoan: '', trangThai: o.trangThai, id: o.id });
    });
    return { bySale: bySale, byKenh: byKenh, orders: matchedOrders };
  }

  // NGUYEN NHAN GOC \"Bao cao C khong tai duoc\" (Duyen 2026-11-10): C Pos goi Bao cao B 2 lan NOI TIEP trong 1 request, B moi lan da cham => qua 55s client huy (_srFetch) / treo \"Dang tai\".
  // Nay client goi truoc 2 request SONG SONG (part=cur / part=prev) chi de tinh + cache don Pos tung ky, roi goi request that -> doc cache, tra ngay.
  if (usePos && (filters.part === 'cur' || filters.part === 'prev')) {
    if (filters.part === 'cur') posOrdersForPeriod_(per.curFrom, per.curTo); else posOrdersForPeriod_(per.prevFrom, per.prevTo);
    return { warm: filters.part };
  }

  var curAgg = usePos ? aggregatePos(per.curFrom, per.curTo) : aggregate(per.curFrom, per.curTo);
  var prevAgg = usePos ? aggregatePos(per.prevFrom, per.prevTo) : aggregate(per.prevFrom, per.prevTo);

  function buildTable(curMap, prevMap, entType) {
    var names = Object.keys(Object.assign({}, curMap, prevMap));
    var out = names.map(function(name) {
      var resultCur = curMap[name] || 0;
      var resultPrev = prevMap[name] || 0;
      var kpiCur = getKPI_(kpiMap, per.curKey, entType, name);
      var kpiPrev = getKPI_(kpiMap, per.prevKey, entType, name);
      var pctKpiCur = kpiCur > 0 ? (resultCur / kpiCur * 100) : null;
      var pctKpiPrev = kpiPrev > 0 ? (resultPrev / kpiPrev * 100) : null;
      var growthPct = resultPrev > 0 ? ((resultCur - resultPrev) / resultPrev * 100) : (resultCur > 0 ? null : 0);
      return {
        name: name, kpiPrev: kpiPrev, resultPrev: resultPrev, pctKpiPrev: pctKpiPrev,
        kpiCur: kpiCur, resultCur: resultCur, pctKpiCur: pctKpiCur, growthPct: growthPct
      };
    });
    out.sort(function(a, b) { return b.resultCur - a.resultCur; });
    return out;
  }

  var mapOrder = function(o) {
    return { ngayTao: o.ngayTao, thoiGianHT: o.thoiGianHT, kenhBan: o.kenhBan, saleBan: o.saleBan,
             sanPham: o.sanPham, giaTriCoc: o.giaTriCoc, giaTriDon: o.giaTriDon, giaiDoan: o.giaiDoan,
             trangThai: o.trangThai, id: o.id };
  };

  return {
    source: usePos ? 'pos' : 'base',
    period: per,
    byEmployee: buildTable(curAgg.bySale, prevAgg.bySale, 'sale'),
    byKenh: buildTable(curAgg.byKenh, prevAgg.byKenh, 'kenh'),
    ordersCur: curAgg.orders.map(mapOrder),
    ordersPrev: prevAgg.orders.map(mapOrder)
  };
}

// ── BAO CAO D: KH "Chăm sóc" thêm nhanh (sheet rieng, KHONG gop bao cao A/B/C) ──
// 1 dong chi tiet Bao cao D khi xuat Sheet — CUNG thu tu cot voi bang tren web (js/11 _srRenderD_): SDT, Ten, Ghi chu moi nhat, Nguon, Nhu cau, Vi tri deo, Vat pham, CS them, Ngay them.
// Nhu cau / vi tri deo / vat pham luu ngan ' | ' -> xuat cach nhau dau phay. Dong cu chua co 4 truong moi -> o rong.
function careLeadSheetRow_(r) {
  var latestNote = r.note || '';
  try {
    var arr = JSON.parse(r.note || '[]');
    if (Array.isArray(arr) && arr.length) latestNote = arr[0].text || '';
  } catch (eN) {}
  var multi = function(v) { return String(v || '').split('|').map(function(x) { return x.trim(); }).filter(function(x) { return x; }).join(', '); };
  return [r.phone, r.name, latestNote, r.source || '', multi(r.nhuCau), multi(r.viTriDeo), multi(r.vatPham), r.cs, r.createdAt];
}
function buildCareLeadReport_(filters) {
  filters = filters || {};
  var csFilterArr = Array.isArray(filters.cs) ? filters.cs.filter(function(s){return s;})
    : (filters.cs ? [String(filters.cs).trim()] : []);
  var rows = readCareLeads_();
  var csFilterSet = csFilterArr.length ? _saleFilterNameSet_(csFilterArr) : null;   // chon ten nao trong nhom Khop Sale cung ra du ca nhom
  var matched = rows.filter(function(r) {
    var dt = r.createdAt ? new Date(r.createdAt) : null;
    if (!dateInRange_(dt, filters.dateFrom, filters.dateTo)) return false;
    if (csFilterSet && !csFilterSet[_normTxt_(String(r.cs||''))]) return false;
    return true;
  });
  var byCS = {};
  matched.forEach(function(r) {
    var name = r.cs || '(chưa gán)';
    byCS[name] = (byCS[name] || 0) + 1;
  });
  var byCSArr = Object.keys(byCS).map(function(k) { return { name: k, count: byCS[k] }; });
  byCSArr.sort(function(a, b) { return b.count - a.count; });
  return { total: matched.length, byCS: byCSArr, rows: matched };
}


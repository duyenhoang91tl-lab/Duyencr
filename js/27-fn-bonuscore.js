// ════════════════════════════════════════════════════════════════════
//  LÕI ĐẾM SẢN PHẨM + VÒNG/CHARM MIX CHO THƯỞNG THEO ĐƠN (yêu cầu Duyên 2026-10-10)
//  !! BẢN SAO NGUYÊN VĂN nằm trong gas_v13.js (khối "BONUS CORE") — sửa 1 nơi PHẢI sửa cả 2 nơi.
//  Quy tắc:
//   • QUY TẮC MỚI (Duyên 03/12/2026): ĐẾM SẢN PHẨM = mỗi dòng 1 SP (vòng cuốn, hạt đồng điếu, mặt cổ, charm tỳ hưu, charm chữ phúc…), CHỈ KHÔNG tính charm bi; vòng+charm vẫn gộp khi tính DOANH THU phần vòng (V15tr/V20tr).
//   • (cũ, chỉ còn đúng cho doanh thu vòng) Vòng chuỗi cùng charm mix = 1 SẢN PHẨM (kể cả khi vòng có nhiều dây/charm). Charm mix chỉ tính là charm mix khi đơn CÓ vòng;
//     charm đứng riêng (vd charm mặt cổ) = sản phẩm riêng. Charm bi vàng KHÔNG tính là sản phẩm. Quà / dịch vụ / nguyên vật liệu không tính.
//   • Đơn có vòng (kể cả "HẠT NG...") = đơn vòng: thưởng vòng CHỈ khi doanh thu PHẦN VÒNG + CHARM MIX đạt mốc (15tr/20tr);
//     vòng dưới mốc không có thưởng vòng, nhưng vẫn là 1 sản phẩm khi đếm combo 2/3/4 sản phẩm (vòng 14tr + mặt cổ 1tr = 2 SP, đơn 15tr).
//   • Mỗi MÃ sản phẩm lưu 1 lần (BONUS_PRODUCT_MAP) → áp cho mọi đơn sau. Tinh chỉnh riêng từng đơn: BONUS_ORDER_OVR (slot SP, doanh thu dòng).
//  map[codeLower] = {vong:bool, charm:bool, skip:bool, gift:bool}  — có entry = Duyên đã xác nhận; không tích gì = sản phẩm thường.
//  ovr[COUNTER|codeLower] = {slot:'1'..'9'|'skip'|'gift', rev:number}
// ════════════════════════════════════════════════════════════════════
var BONUS_PRODUCT_MAP = (function(){ try { var v = loadLS('ome_bonus_prodmap'); return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; } catch(e){ return {}; } })();
var BONUS_ORDER_OVR = (function(){ try { var v = loadLS('ome_bonus_orderovr'); return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; } catch(e){ return {}; } })();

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

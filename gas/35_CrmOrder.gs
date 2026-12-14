// ═══════════════════════════════════════════════════════════════
//  ĐƠN CRM (bước 1, backend): CRM tự LÊN ĐƠN theo màn "Tạo đơn" của Pancake POS (clip 27/11/2026) và ghi vào sheet RIÊNG "Đơn CRM"
//  trong file CRM. KHÔNG ghi DT Tổng / OrderData / Pos (saveOrders vẫn TẮT có chủ ý — Duyên đang TEST tính năng này nên tách sheet riêng).
//  NGUYÊN TẮC: server tự TÍNH LẠI mọi số tiền từ dòng sản phẩm (không tin tổng client gửi) → sửa/đổi giao diện không làm lệch tiền.
//  Công thức (khớp clip: 990.000 − KM 10% 99.000 + ship 40.000 = tiền cần thu 931.000; chuyển khoản 300.000 → còn thiếu 631.000):
//    tiền cần thu = Σ(SL×giá) − Σ giảm giá dòng + Σ thuế dòng − giảm giá đơn + phí vận chuyển (0 nếu miễn phí giao hàng) + phụ thu;  còn thiếu = max(0, cần thu − chuyển khoản)
//  Thuế % của dòng do người lên đơn TỰ ĐIỀN (Duyên chốt 27/11): thuế dòng = làm tròn(thành tiền sau giảm giá dòng × thuế%), CỘNG vào tiền cần thu (mặc định 0%).
//  Action: POST crmOrderSave {token, refKey?, order} (refKey chống bấm Lưu 2 lần → trả lại đơn cũ, duplicate:true); GET crmOrders {token, phone?, from?, to?, limit?}.
//  Quyền lên đơn: mọi tài khoản đăng nhập. QUYỀN XEM (Duyên chốt 27/11) theo cấp bậc _roleBase_: admin + viewer(CEO) = tất cả | manager (Trưởng phòng/Quản lý) =
//  đơn của mình + người thuộc các phòng được giao (cột team của tài khoản = key phòng, tên Sale gắn phòng ở saleDepts) | leader (Trưởng team) = mình + team mình làm trưởng
//  | còn lại (cs, vai trò lạ) = chỉ đơn của mình. Đơn thuộc về người TẠO (createdBy) hoặc Sale ghi trên đơn (saleName, mặc định = người tạo).
// ═══════════════════════════════════════════════════════════════
var CRMORDER_SECTION_ = 1;
var SH_CRM_ORDER_ = 'Đơn CRM';
var CRM_ORDER_HEADERS_ = ['orderId', 'refKey', 'createdAt', 'createdBy', 'status', 'source', 'warehouse', 'saleName', 'packerName', 'careName', 'marketer', 'tags',
  'custName', 'phone', 'gender', 'email', 'birthday', 'recvName', 'recvPhone', 'province', 'district', 'ward', 'address', 'expectedDate',
  'carrier', 'shipCode', 'items', 'itemCount', 'qty', 'gross', 'itemDiscount', 'orderDiscount', 'shipFee', 'surcharge', 'total', 'paid', 'due', 'note', 'printNote', 'tax',   // 'tax' ở CUỐI (bước 1b)
  'statusAt', 'statusBy', 'statusNote',
  'pointsUsed', 'pointsDiscount',
  'dims', 'shipOnlyIfReturn', 'kenhId'];   // kenhId (B5, 27/11): ma don kenh da len don nay (cot MOI o CUOI); 2 cột cuối thêm ở bước 5 (kích thước kiện 'LxWxH' cm + cờ 'Chỉ thu phí nếu hoàn' = 'Có'); cột MỚI luôn thêm ở CUỐI.   // 2 cột trước thêm ở bước 4b (điểm tích luỹ đã dùng + số tiền giảm tương ứng)   // 3 cột cuối thêm ở bước 4a (đổi trạng thái/huỷ); getSheet_ tự bổ sung tiêu đề cho sheet cũ
var CRM_ORDER_GET_ACTIONS_ = { crmOrders: 1, crmBriefs: 1, crmOrderFlow: 1, crmOrderEdits: 1 };
var CRM_ORDER_POST_ACTIONS_ = { crmOrderEdit: 1, crmOrderEditRespond: 1, crmOrderEditDecide: 1, crmOrderSave: 1, crmOrderStatus: 1, crmOrderStockRetry: 1, crmOrderKhoTransfer: 1, crmOrderKhoDone: 1, crmOrderForward: 1, crmOrderApprovers: 1, crmOrderFlowSave: 1, crmBriefEntryUsers: 1, crmBriefSave: 1, crmBriefForward: 1, crmBriefStatus: 1 };
// Đổi trạng thái / huỷ đơn (bước 4a). Chỉ cho đi theo đường hợp lệ; 'Hủy' và 'Hoàn' là trạng thái CUỐI (không mở lại — muốn bán tiếp thì lên đơn mới).
// Hủy = đơn chưa giao thành công; Hoàn = hàng đã/đang giao nhưng khách trả lại. Hủy/Hoàn BẮT BUỘC có lý do (để tra cứu về sau).
var CRM_ORDER_FLOW_ = { 'Mới': ['Đã xác nhận', 'Hủy'], 'Đã xác nhận': ['Đang giao', 'Hủy'], 'Đang giao': ['Đã giao', 'Hoàn', 'Hủy'], 'Đã giao': ['Hoàn'], 'Hủy': [], 'Hoàn': [] };
// ── LUỒNG TRẠNG THÁI DO ADMIN VẼ (Duyên 30/11: "cho mình quyền vẽ luồng để CRM đi theo luồng mình vẽ") ──
// Lưu ở Settings 'crmOrderFlow' = {"edges":{"Đã xác nhận":["Đang giao","Hủy"],"Đang giao":[...],"Đã giao":[...]}}. Không có/hỏng → luồng mặc định CRM_ORDER_FLOW_.
// 6 trạng thái CỐ ĐỊNH (kho/điểm/duyệt/báo cáo gắn theo TÊN trạng thái) nên admin chỉ vẽ MŨI TÊN, các chặn an toàn khoá cứng trong code:
//  • 'Mới' chỉ đi 'Đã xác nhận' (= bước DUYỆT, trừ kho) hoặc 'Hủy' · 'Đã xác nhận' CHỈ đến từ 'Mới' (không trừ kho 2 lần) · 'Hủy'/'Hoàn' là cuối (không mở lại: kho/điểm đã hoàn).
//  • Admin chỉ chỉnh mũi tên ĐI RA của 'Đã xác nhận' / 'Đang giao' / 'Đã giao', tới 'Đang giao' / 'Đã giao' / 'Hủy' / 'Hoàn'.
//  • 'Đã xác nhận' và 'Đang giao' phải còn ít nhất 1 đường ra (không kẹt đơn); 'Đã giao' phải đến được từ ít nhất 1 trạng thái (còn đường giao thành công).
var CRM_FLOW_EDIT_FROM_ = ['Đã xác nhận', 'Đang giao', 'Đã giao'], CRM_FLOW_EDIT_TO_ = ['Đang giao', 'Đã giao', 'Hủy', 'Hoàn'];
function _crmFlowDefault_() { var o = {}; Object.keys(CRM_ORDER_FLOW_).forEach(function (k) { o[k] = CRM_ORDER_FLOW_[k].slice(); }); return o; }
// Trả { flow, error }: flow luôn dùng được (sai → mặc định); error = lý do cấu hình bị từ chối (dùng khi LƯU).
function _crmFlowBuild_(edges) {
  var flow = _crmFlowDefault_(), err = '';
  if (!edges || typeof edges !== 'object') return { flow: flow, error: '' };
  var cand = _crmFlowDefault_();
  CRM_FLOW_EDIT_FROM_.forEach(function (from) {
    if (!edges.hasOwnProperty(from)) return;
    var raw = edges[from], list = [];
    if (!Array.isArray(raw)) { err = err || 'Mũi tên của "' + from + '" không hợp lệ.'; return; }
    CRM_FLOW_EDIT_TO_.forEach(function (to) { if (to !== from && raw.indexOf(to) >= 0) list.push(to); });
    raw.forEach(function (x) { if (CRM_FLOW_EDIT_TO_.indexOf(x) < 0 || x === from) err = err || 'Không vẽ được mũi tên "' + from + '" → "' + x + '".'; });
    cand[from] = list;
  });
  if (!cand['Đã xác nhận'].length) err = err || '"Đã xác nhận" phải có ít nhất 1 đường đi tiếp (không để đơn kẹt).';
  if (!cand['Đang giao'].length) err = err || '"Đang giao" phải có ít nhất 1 đường đi tiếp (không để đơn kẹt).';
  if (cand['Đã xác nhận'].indexOf('Đã giao') < 0 && cand['Đang giao'].indexOf('Đã giao') < 0) err = err || 'Phải còn đường tới "Đã giao" (từ "Đã xác nhận" hoặc "Đang giao").';
  return err ? { flow: flow, error: err } : { flow: cand, error: '' };
}
function _crmFlow_() {
  try { var raw = (typeof getSetting_ === 'function') ? getSetting_('crmOrderFlow') : null; if (!raw) return _crmFlowDefault_(); var c = JSON.parse(raw); return _crmFlowBuild_(c && c.edges).flow; } catch (e) { return _crmFlowDefault_(); }
}
function _crmStatusCheck_(from, to, note) {
  from = String(from || 'Mới'); to = String(to || '');
  var F = _crmFlow_();
  if (!F.hasOwnProperty(to)) return 'Trang thai khong hop le.';
  if (!F.hasOwnProperty(from)) return 'Don dang o trang thai la (' + from + '), khong doi duoc.';
  if (F[from].indexOf(to) < 0) return 'Khong the chuyen tu ' + from + ' sang ' + to + '.';
  if ((to === 'Hủy' || to === 'Hoàn') && !_crmStr_(note, 300)) return 'Huy/hoan don phai ghi ly do.';
  return '';
}
var CRM_ORDER_MAX_ITEMS_ = 60;
function _crmNum_(v) { var n = Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; }
function _crmStr_(v, max) { return String(v == null ? '' : v).replace(/^\s+|\s+$/g, '').slice(0, max || 200); }
// Đọc số NGHIÊM NGẶT cho đơn CRM (khác _crmNum_ là cái nuốt mọi ký tự lạ: "1.500.000" → 0đ, "2,5" → 25 mà không báo gì).
// Nhận: số, chuỗi số thường ("1500000", "12.5"), chuỗi nghìn kiểu Việt ("1.500.000"); rỗng/null → 0. Còn lại (có dấu phẩy, chữ, vô cực…) → NaN để báo lỗi.
function _crmNumStrict_(v) {
  if (v == null) return 0;
  if (typeof v === 'number') return isFinite(v) ? v : NaN;
  var t = String(v).replace(/^\s+|\s+$/g, '');
  if (t === '') return 0;
  if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}
var CRM_ORDER_MAX_QTY_ = 9999, CRM_ORDER_MAX_PRICE_ = 1000000000, CRM_ORDER_MAX_TOTAL_ = 100000000000;   // chặn gõ thừa số 0 (đơn lớn nhất hợp lý: 100 tỷ)
// Giảm giá của 1 dòng/đơn: type 'pct' (0-100%) hoặc 'amt' (đồng); luôn trong [0, base].
function _crmDiscount_(base, type, value) {
  var v = Math.max(0, _crmNum_(value)); base = Math.max(0, base);
  var d = String(type || '') === 'pct' ? Math.round(base * Math.min(v, 100) / 100) : Math.round(v);
  return Math.min(d, base);
}
// Chuẩn hoá + kiểm tra + TÍNH TIỀN. Trả { error } hoặc { order: {...đã chuẩn hoá + số tiền} }. Hàm thuần (không đụng sheet).
// ═══ B6 (2026-11-27): CHIA DON THEO SAN PHAM — NGUON THAT tinh doanh so / hoa hong sau nay (Duyen chot 27/11) ═══
// Moi dong san pham co the co `sales: [{name, pct}]` (luu trong items JSON, KHONG doi cot sheet). Khong co `sales` = chia DEU cho cac sale ghi o don (saleName, cach nhau dau phay).
// Quy tac pct: de trong het = chia deu (2 nguoi 50/50, 3 nguoi 33,33/33,33/33,34); nhap thi PHAI du cho moi nguoi va cong lai = 100 (sai thi TU CHOI, khong am tham sua).
// Doanh thu chia = thanh tien dong (sau giam gia dong) tru phan giam gia don chia theo ti le dong, truoc thue/ship. Lam tron dong, dong cuoi cua moi dong nhan phan du → tong luon khop.
var CRM_ORDER_MAX_SALES_ = 10;
function _crmEqualPct_(n) { var base = Math.floor(10000 / n) / 100, out = []; for (var i = 0; i < n; i++) out.push(base); out[n - 1] = Math.round((100 - base * (n - 1)) * 100) / 100; return out; }
function _crmShareNorm_(raw, lineNo) {
  if (!raw || Object.prototype.toString.call(raw) !== '[object Array]' || !raw.length) return { sales: [] };
  if (raw.length > CRM_ORDER_MAX_SALES_) return { error: 'Dong san pham ' + lineNo + ': chia don toi da ' + CRM_ORDER_MAX_SALES_ + ' sale.' };
  var seen = {}, names = [], pcts = [], blank = 0;
  for (var i = 0; i < raw.length; i++) {
    var r = raw[i] || {}, nm = _crmStr_(r.name, 80); if (!nm) return { error: 'Dong san pham ' + lineNo + ': co dong chia don thieu ten sale.' };
    var key = _normTxt_(nm); if (seen[key]) return { error: 'Dong san pham ' + lineNo + ': sale "' + nm + '" bi trung trong chia don.' };
    seen[key] = 1; names.push(nm);
    if (r.pct === undefined || r.pct === null || String(r.pct).trim() === '') { blank++; pcts.push(null); continue; }
    var v = _crmNumStrict_(r.pct); if (isNaN(v) || v < 0 || v > 100) return { error: 'Dong san pham ' + lineNo + ': ti le chia cua "' + nm + '" khong hop le (0-100).' };
    pcts.push(Math.round(v * 100) / 100);
  }
  if (blank === raw.length) pcts = _crmEqualPct_(raw.length);
  else if (blank > 0) return { error: 'Dong san pham ' + lineNo + ': nhap ti le cho TAT CA sale hoac de trong het (chia deu).' };
  else { var sum = pcts.reduce(function (a, b) { return a + b; }, 0); if (Math.abs(sum - 100) > 0.05) return { error: 'Dong san pham ' + lineNo + ': ti le chia cong lai la ' + (Math.round(sum * 100) / 100) + '%, phai bang 100%.' }; pcts[pcts.length - 1] = Math.round((pcts[pcts.length - 1] + (100 - sum)) * 100) / 100; }
  return { sales: names.map(function (n, k) { return { name: n, pct: pcts[k] }; }) };
}
// Chia doanh thu 1 don theo sale (ham thuan, dung chung cho bao cao sau nay). order.items: mang hoac chuoi JSON. Tra { bySale:[{name,revenue}], total, lines:[{idx,base,shares:[{name,pct,revenue}]}] }.
function crmOrderSaleShares_(order) {
  var items = order && order.items; if (typeof items === 'string') { try { items = JSON.parse(items); } catch (e) { items = []; } }
  items = items || [];
  var defNames = String(order && order.saleName || '').split(/[,;]/).map(function (x) { return x.trim(); }).filter(String);
  if (!defNames.length) defNames = [String(order && order.createdBy || '').trim() || '(chua ro sale)'];
  var afterItems = items.reduce(function (a, it) { return a + (Number(it.amount) || 0); }, 0), disc = Math.max(0, Number(order && order.orderDiscount) || 0);
  var acc = {}, order_ = [], lines = [], total = 0;
  items.forEach(function (it, idx) {
    var amt = Number(it.amount) || 0, base = Math.round(amt - (afterItems > 0 ? disc * amt / afterItems : 0));
    var list = (it.sales && it.sales.length) ? it.sales : (function () { var e = _crmEqualPct_(defNames.length); return defNames.map(function (n, k) { return { name: n, pct: e[k] }; }); })();
    var used = 0, sh = list.map(function (x, k) {
      var rev = k === list.length - 1 ? base - used : Math.round(base * (Number(x.pct) || 0) / 100); used += rev;
      return { name: x.name, pct: Number(x.pct) || 0, revenue: rev };
    });
    sh.forEach(function (x) { var key = _normTxt_(x.name); if (!acc[key]) { acc[key] = { name: x.name, revenue: 0 }; order_.push(key); } acc[key].revenue += x.revenue; });
    total += base; lines.push({ idx: idx, base: base, shares: sh });
  });
  return { bySale: order_.map(function (k) { return acc[k]; }), total: total, lines: lines };
}
function _crmOrderNormalize_(raw) {
  raw = raw || {};
  var phone = normPhone_(String(raw.phone || ''));
  if (!phone) return { error: 'Thieu so dien thoai khach.' };
  if (!isValidVnPhone_(phone)) return { error: 'So dien thoai khach khong hop le (can so di dong Viet Nam 10 so).' };
  if (String(raw.recvPhone || '').trim() && !isValidVnPhone_(normPhone_(String(raw.recvPhone)))) return { error: 'So dien thoai nhan hang khong hop le (can so di dong Viet Nam 10 so).' };
  var bad = function (label, v) { return isNaN(_crmNumStrict_(v)) ? 'Gia tri ' + label + ' khong hop le (chi nhap so).' : ''; };
  var eNum = bad('giam gia don', raw.discValue) || bad('phi ship', raw.shipFee) || bad('phu thu', raw.surcharge) || bad('da chuyen khoan', raw.paid);
  if (eNum) return { error: eNum };
  var src = raw.items; if (!src || !src.length) return { error: 'Don chua co san pham.' };
  if (src.length > CRM_ORDER_MAX_ITEMS_) return { error: 'Don co qua nhieu dong san pham (toi da ' + CRM_ORDER_MAX_ITEMS_ + ').' };
  var items = [], gross = 0, itemDiscount = 0, qty = 0, taxTotal = 0;
  for (var i = 0; i < src.length; i++) {
    var it = src[i] || {};
    var eIt = bad('so luong dong ' + (i + 1), it.qty) || bad('don gia dong ' + (i + 1), it.price) || bad('giam gia dong ' + (i + 1), it.discValue) || bad('thue dong ' + (i + 1), it.taxPct);
    if (eIt) return { error: eIt };
    var q = Math.floor(_crmNumStrict_(it.qty)), price = Math.round(_crmNumStrict_(it.price));
    var name = _crmStr_(it.name, 200), code = _crmStr_(it.code, 60);
    if (!name && !code) return { error: 'Dong san pham ' + (i + 1) + ' thieu ten/ma.' };
    if (!(q >= 1)) return { error: 'Dong san pham ' + (i + 1) + ': so luong phai >= 1.' };
    if (price < 0) return { error: 'Dong san pham ' + (i + 1) + ': don gia am.' };
    if (q > CRM_ORDER_MAX_QTY_) return { error: 'Dong san pham ' + (i + 1) + ': so luong qua lon (toi da ' + CRM_ORDER_MAX_QTY_ + '), kiem tra lai.' };
    if (price > CRM_ORDER_MAX_PRICE_) return { error: 'Dong san pham ' + (i + 1) + ': don gia qua lon (toi da ' + CRM_ORDER_MAX_PRICE_ + 'd), kiem tra lai.' };
    var line = q * price, dType = String(it.discType || '') === 'pct' ? 'pct' : 'amt', dVal = Math.max(0, _crmNumStrict_(it.discValue));
    var dis = _crmDiscount_(line, dType, dVal);
    var taxPct = Math.min(100, Math.max(0, _crmNumStrict_(it.taxPct))), tax = Math.round((line - dis) * taxPct / 100);
    var shr = _crmShareNorm_(it.sales, i + 1); if (shr.error) return { error: shr.error };   // B6: chia don theo san pham
    var itemOut = { code: code, name: name, qty: q, price: price, discType: dType, discValue: dVal, discount: dis, taxPct: taxPct, tax: tax, note: _crmStr_(it.note, 200), amount: line - dis };
    if (shr.sales.length) itemOut.sales = shr.sales;   // khong co = mac dinh chia deu cho cac sale cua don
    items.push(itemOut);
    gross += line; itemDiscount += dis; qty += q; taxTotal += tax;
  }
  var afterItems = gross - itemDiscount;
  var orderDiscount = _crmDiscount_(afterItems, raw.discType, _crmNumStrict_(raw.discValue));
  var freeShip = raw.freeShip === true || raw.freeShip === 'true' || raw.freeShip === 1;
  var shipFee = freeShip ? 0 : Math.max(0, Math.round(_crmNumStrict_(raw.shipFee)));
  var surcharge = Math.max(0, Math.round(_crmNumStrict_(raw.surcharge)));
  // Kích thước kiện (dài×rộng×cao, cm) → chuỗi 'LxWxH' (rỗng nếu không nhập gì); 'Chỉ thu phí nếu hoàn' chỉ là CỜ ghi nhận (KHÔNG đổi tiền cần thu — chờ Duyên xác nhận cách tính).
  var dm = [raw.dimL, raw.dimW, raw.dimH].map(function (v) { return Math.min(9999, Math.max(0, Math.round(_crmNum_(v) * 10) / 10)); });
  var dims = (dm[0] || dm[1] || dm[2]) ? dm.join('x') : '';
  var shipOnlyIfReturn = !freeShip && (raw.shipOnlyIfReturn === true || raw.shipOnlyIfReturn === 'true' || raw.shipOnlyIfReturn === 1);
  var total = afterItems + taxTotal - orderDiscount + shipFee + surcharge;
  if (total > CRM_ORDER_MAX_TOTAL_ || shipFee > CRM_ORDER_MAX_PRICE_ || surcharge > CRM_ORDER_MAX_PRICE_) return { error: 'Tong don qua lon (toi da ' + CRM_ORDER_MAX_TOTAL_ + 'd), kiem tra lai so luong/don gia/phi.' };
  var paid = Math.max(0, Math.round(_crmNumStrict_(raw.paid)));
  var tags = raw.tags; if (Object.prototype.toString.call(tags) === '[object Array]') tags = tags.map(function (t) { return _crmStr_(t, 60); }).filter(String).join(', ');
  return { order: {
    source: _crmStr_(raw.source, 60), warehouse: _crmStr_(raw.warehouse, 60), saleName: _crmStr_(raw.saleName, 80), packerName: _crmStr_(raw.packerName, 80),
    careName: _crmStr_(raw.careName, 80), marketer: _crmStr_(raw.marketer, 80), tags: _crmStr_(tags, 300),
    custName: _crmStr_(raw.custName, 120), phone: phone, gender: _crmStr_(raw.gender, 20), email: _crmStr_(raw.email, 120), birthday: _crmStr_(raw.birthday, 20),
    recvName: _crmStr_(raw.recvName, 120), recvPhone: normPhone_(String(raw.recvPhone || '')) || phone, province: _crmStr_(raw.province, 80), district: _crmStr_(raw.district, 80),
    ward: _crmStr_(raw.ward, 80), address: _crmStr_(raw.address, 300), expectedDate: _crmStr_(raw.expectedDate, 20), carrier: _crmStr_(raw.carrier, 60), shipCode: _crmStr_(raw.shipCode, 60),
    items: items, itemCount: items.length, qty: qty, gross: gross, itemDiscount: itemDiscount, orderDiscount: orderDiscount, shipFee: shipFee, surcharge: surcharge,
    tax: taxTotal, dims: dims, shipOnlyIfReturn: shipOnlyIfReturn, total: total, paid: paid, due: Math.max(0, total - paid), note: _crmStr_(raw.note, 1000), printNote: _crmStr_(raw.printNote, 1000) } };
}
// Mã đơn: CRM + yyMMdd + '-' + số thứ tự trong ngày (4 chữ số). existingIds: mã đã có (để không trùng).
// Khoá sổ điểm của lần dùng điểm cho 1 đơn CRM (cố định theo mã đơn → Hủy/Hoàn tìm đúng dòng để hoàn tác).
// Chuyển khoản (paid) KHÔNG được lớn hơn tổng đơn SAU KHI trừ điểm (Duyên chốt 1/12: chặn + cảnh báo thừa tiền). Trả '' nếu hợp lệ.
function _crmOverpaidErr_(o) {
  var over = Math.round(Number(o.paid) || 0) - Math.round(Number(o.total) || 0);
  return over > 0 ? 'Da chuyen khoan ' + Math.round(o.paid) + 'd lon hon tong don ' + Math.round(o.total) + 'd (thua ' + over + 'd). Kiem tra lai so tien da chuyen khoan.' : '';
}
function _crmRedeemKey_(phone, orderId) { return 'redeem|' + phone + '|crm|' + orderId; }
function _crmNextOrderId_(ymd, existingIds) {
  var pre = 'CRM' + String(ymd || '').replace(/-/g, '').slice(2), n = 0, re = new RegExp('^' + pre + '-(\\d+)$');
  (existingIds || []).forEach(function (id) { var m = re.exec(String(id)); if (m) n = Math.max(n, parseInt(m[1], 10) || 0); });
  n++; return pre + '-' + ('0000' + n).slice(-4);
}
function _crmOrderRowToObj_(r) {
  var o = {}; CRM_ORDER_HEADERS_.forEach(function (h, i) { o[h] = r[i]; });
  var items = []; try { items = JSON.parse(String(o.items || '[]')); } catch (e) {}
  o.items = items; ['itemCount', 'qty', 'gross', 'itemDiscount', 'orderDiscount', 'shipFee', 'surcharge', 'total', 'paid', 'due', 'tax', 'pointsUsed', 'pointsDiscount'].forEach(function (k) { o[k] = Number(o[k]) || 0; });
  o.shipOnlyIfReturn = String(o.shipOnlyIfReturn) === 'Có'; o.dims = String(o.dims || '');
  o.phone = normPhone_(String(o.phone || '')); o.createdAt = Object.prototype.toString.call(o.createdAt) === '[object Date]' ? o.createdAt.getTime() : o.createdAt;
  return o;
}
function _crmReadAll_() {
  var sh = getSheet_(SH_CRM_ORDER_, CRM_ORDER_HEADERS_), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, CRM_ORDER_HEADERS_.length).getValues().map(_crmOrderRowToObj_);
}
// Phạm vi XEM đơn của 1 tài khoản → { level: 'all'|'dept'|'team'|'own', keys: {tên chuẩn hoá→1}, usernames: {username thường→1} }.
function _crmScopeFor_(user) {
  var base = _roleBase_(user.role), own = {};
  [user.name, user.username].concat(user.names || []).forEach(function (n) { n = String(n || '').trim(); if (n) own[n] = 1; });
  if (base === 'admin' || base === 'viewer') return { level: 'all' };
  var allowed = {}, level = 'own';
  Object.keys(own).forEach(function (n) { allowed[n] = 1; });
  if (base === 'leader') {
    level = 'team';
    try {
      readTeams_(getCrmSS_().getSheetByName(SH_TEAM)).forEach(function (t) {
        if (own[String(t.leader || '').trim()] || (user.team && String(t.name || '') === String(user.team))) {
          if (t.leader) allowed[String(t.leader).trim()] = 1;
          (t.members || []).forEach(function (m) { m = String(m || '').trim(); if (m) allowed[m] = 1; });
        }
      });
    } catch (eT) {}
  } else if (base === 'manager') {
    level = 'dept';
    var dk = {}; String(user.team || '').split(',').forEach(function (k) { k = String(k).trim(); if (k) dk[k] = 1; });
    try { var sd = readSaleDepts_().raw; Object.keys(sd).forEach(function (n) { if (dk[sd[n]]) allowed[n] = 1; }); } catch (eD) {}
  }
  var keys = _scopeSameNameKeys_(allowed), usernames = {};
  try {
    readUsers_(getCrmSS_().getSheetByName(SH_USER)).forEach(function (u) {   // tài khoản của người thuộc phạm vi → đơn họ TẠO cũng thấy được
      var nm = [u.name, u.username].concat(u.names || []);
      for (var i = 0; i < nm.length; i++) { var n = String(nm[i] || '').trim(); if (n && (keys[_normTxt_(n)] || keys[_scopeNameKey_(n)])) { usernames[String(u.username || '').trim().toLowerCase()] = 1; break; } }
    });
  } catch (eU) {}
  usernames[String(user.username || '').trim().toLowerCase()] = 1;
  // Duyên chốt 30/11 (câu viewMonths): Trưởng nhóm có danh sách tháng (users.viewMonths) chỉ xem ĐƠN CỦA NHÂN VIÊN trong team khi đơn phát sinh trong các tháng đó
  // (cùng nguyên tắc báo cáo: _leadMonths_); ĐƠN CỦA CHÍNH MÌNH luôn xem được. Danh sách rỗng = không giới hạn (như cũ). Chỉ áp cho đơn CRM (có orderId).
  var months = _leadMonths_(user), ownKeys = {};
  Object.keys(own).forEach(function (n) { ownKeys[_normTxt_(n)] = 1; ownKeys[_scopeNameKey_(n)] = 1; });
  return { level: level, keys: keys, usernames: usernames, months: months, ownKeys: ownKeys, ownUser: String(user.username || '').trim().toLowerCase() };
}
function _crmCanSee_(sc, o) {
  if (sc.level === 'all') return true;
  var mine = String(o.createdBy || '').trim().toLowerCase() === sc.ownUser, names = String(o.saleName || '').split(',');
  var saleMatch = false, ownSale = false;
  for (var i = 0; i < names.length; i++) {
    var n = names[i].trim(); if (!n) continue;
    if (sc.keys[_normTxt_(n)] || sc.keys[_scopeNameKey_(n)]) saleMatch = true;
    if (sc.ownKeys && (sc.ownKeys[_normTxt_(n)] || sc.ownKeys[_scopeNameKey_(n)])) ownSale = true;
  }
  var inScope = saleMatch || !!sc.usernames[String(o.createdBy || '').trim().toLowerCase()];
  if (!inScope) return false;
  if (sc.months && sc.months.length && o.orderId && !mine && !ownSale) {
    var ymd = o.createdAt ? _vnYmd_(new Date(Number(o.createdAt))) : '';
    if (!ymd || sc.months.indexOf(ymd.slice(0, 7)) === -1) return false;   // đơn nhân viên ngoài các tháng được xem
  }
  return true;
}
// Tài khoản CHỈ XEM (vai trò gốc 'viewer', vd CEO/Giám đốc) không được lên/đổi đơn: chặn Ở SERVER (ẩn tab trên web không đủ, gọi thẳng API vẫn qua được).
function _crmReadOnlyErr_(a) { return _roleBase_(a.user.role) === 'viewer' ? jsonOut_({ ok: false, error: 'Tai khoan chi xem, khong duoc len/doi don.', code: 'FORBIDDEN' }) : null; }
// ═══ B5 (2026-11-27): LEN DON CRM CHI TIET TU DON KENH ═══
// crmOrderSave nhan them `kenhId` (cap ngoai, nhu fromBrief): don CRM ghi kenhId; don kenh ghi crmOrderId + dong he thong + chuong bao sale. Moi don kenh chi co 1 don CRM con hieu luc
// (don CRM cu da 'Huy' thi duoc len lai). Ai duoc len don tu don kenh: admin | (da qua giai doan Tiep nhan don VA la nguoi nhan viec / thanh vien phong cua giai doan hien tai —
// cung quy tac "Chuyen tiep"). Sale truoc khi qua giai doan Tiep nhan chua duoc lap don CRM tu don kenh (don o buoc sale tu sua).
function _kenhLinkCheck_(user, kenhId, crmAll) {
  var all = _kenhLoadAll_(), o = all.orders.rows.filter(function (x) { return String(x.id) === String(kenhId); })[0];
  if (!o) return { error: 'Khong tim thay don kenh #' + kenhId + '.' };
  var acc = _kenhAccess_(user, _crmScopeFor_(user), o, all.tasks.rows);
  if (!acc.see) return { error: 'Khong co quyen voi don kenh nay.', code: 'FORBIDDEN' };
  var stage = String(o.stage || KENH_STAGES_[0]);
  if (!_kenhIsAdmin_(user) && !(stage !== KENH_STAGES_[0] && _kenhCanAdvance_(user, o, acc, all, kenhFlowRead_())))
    return { error: stage === KENH_STAGES_[0] ? 'Don kenh con o giai doan "' + stage + '": sale can bam Chuyen tiep, bo phan len don moi lap don CRM.' : 'Ban khong thuoc bo phan cua giai doan "' + stage + '" nen chua lap don CRM tu don kenh nay duoc.', code: 'FORBIDDEN' };
  var cur = String(o.crmOrderId || '');
  if (cur) { var ex = (crmAll || []).filter(function (x) { return String(x.orderId) === cur; })[0]; if (ex && String(ex.status) !== 'Hủy') return { error: 'Don kenh nay da co don CRM ' + cur + ' (huy don do truoc neu muon lap lai).', code: 'EXISTS' }; }
  return { all: all, o: o };
}
function _kenhLinkAfter_(kc, crmOrder, user) {
  var all = kc.all, o = kc.o, who = _kenhWho_(user), nowMs = Date.now();
  o.crmOrderId = String(crmOrder.orderId); o.updatedAt = nowMs; _kenhWrite_(all.orders.sh, KENH_ORDER_HEADERS_, o);
  _kenhSysComment_(all.cmts.sh, o.id, who, 'đã lên đơn CRM ' + crmOrder.orderId + ' (' + (Number(crmOrder.itemCount) || 0) + ' dòng, tổng ' + (Number(crmOrder.total) || 0).toLocaleString('vi-VN') + 'đ)', nowMs, _kenhNextId_(all.cmts.rows, 'id', 0));
  _kenhNotify_(o, all.tasks.rows, who, _kenhMoneyNames_(o), 'kenh_task', { kenh_task: 'đã lên đơn CRM ' + crmOrder.orderId + ' — đơn ' + o.phone + ' (' + o.maBoDem + ')' });
}
function crmOrderDoPost_(action, d) {
  if (action === 'crmBriefEntryUsers') return crmBriefEntryUsersDoPost_(d);
  if (CRM_BRIEF_POST_ACTIONS_[action] === 1) return crmBriefDoPost_(action, d);
  if (action === 'crmOrderStatus') return crmOrderStatusDoPost_(d);
  if (action === 'crmOrderEdit') return crmOrderEditDoPost_(d);
  if (action === 'crmOrderEditRespond') return crmOrderEditRespondDoPost_(d);
  if (action === 'crmOrderEditDecide') return crmOrderEditDecideDoPost_(d);
  if (action === 'crmOrderStockRetry') return crmOrderStockRetryDoPost_(d);
  if (action === 'crmOrderKhoTransfer') return crmOrderKhoTransferDoPost_(d);
  if (action === 'crmOrderKhoDone') return crmOrderKhoDoneDoPost_(d);
  if (action === 'crmOrderForward') return crmOrderForwardDoPost_(d);
  if (action === 'crmOrderApprovers') return crmOrderApproversDoPost_(d);
  if (action === 'crmOrderFlowSave') return crmOrderFlowSaveDoPost_(d);
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    var roErr = _crmReadOnlyErr_(a); if (roErr) return roErr;
    var n = _crmOrderNormalize_(d && d.order); if (n.error) return jsonOut_({ ok: false, error: n.error });
    var isDemoU = String(a.user.role || '') === 'demo';   // don thu: khong dung/tich diem, ghi chu [TEST]
    if (isDemoU) { d.pointsUse = 0; n.order.note = '[TEST - tai khoan test] ' + String(n.order.note || ''); }
    return _khoWithLock_(function () {
      var all = _crmReadAll_(), refKey = _crmStr_(d.refKey, 80);
      if (refKey) for (var i = 0; i < all.length; i++) if (String(all[i].refKey) === refKey) {
        var dup = all[i], de = { points: 0 };   // bấm Lưu lại (cùng refKey): trả đơn cũ; nếu lần trước ghi đơn xong mà tích điểm lỗi thì tích bù ở đây (khoá cố định nên không tích 2 lần)
        try { if (!isDemoU && String(dup.status) !== 'Hủy' && String(dup.status) !== 'Hoàn') de = _loyaltyCrmEarn_(dup, String(a.user.username || a.user.name || ''), dup.createdAt); } catch (eD) {}
        return jsonOut_({ ok: true, duplicate: true, pointsEarned: de.points, pointsExpireOn: de.expiresOn || '', order: dup });
      }
      // Đơn mẫu đã lên đơn / đã hủy → TỪ CHỐI (2 người cùng bấm "Lên đơn chuẩn" sẽ ra 2 đơn, trừ điểm 2 lần).
      var briefBlock = d.fromBrief ? _crmBriefBlock_(d.fromBrief) : '';
      if (briefBlock) return jsonOut_({ ok: false, code: 'BRIEF', error: briefBlock });
      var now = new Date(), who = String(a.user.username || a.user.name || ''), o = n.order;
      o.orderId = _crmNextOrderId_(_vnYmd_(now), all.map(function (x) { return String(x.orderId); }));
      o.refKey = refKey; o.createdAt = now.getTime(); o.createdBy = who; o.status = 'Mới';
      var kenhId = _crmStr_(d.kenhId, 20), kc = null;
      if (kenhId) { kc = _kenhLinkCheck_(a.user, kenhId, all); if (kc.error) return jsonOut_({ ok: false, error: kc.error, code: kc.code || '' }); o.kenhId = kenhId; }   // kiem TRUOC khi tru diem
      if (!o.saleName) o.saleName = String(a.user.name || who);   // Sale mặc định = người tạo (để Trưởng team/phòng lọc đúng theo tên Sale)
      // Dùng điểm tích luỹ (bước 4b): 1 điểm = pointValue đồng, TRỪ THẲNG vào đơn. Muốn dùng nhiều hơn mức cho phép → TỪ CHỐI (không âm thầm cắt, vì người lên đơn đã thấy tổng tiền).
      var want = Math.floor(_crmNum_(d.pointsUse)), redeemKey = '';
      o.pointsUsed = 0; o.pointsDiscount = 0;
      if (want > 0) {
        var sync = loyaltySync_(o.phone); if (sync.error) return jsonOut_({ ok: false, error: sync.error });
        var st = loyaltyState_(o.phone), rd = _loyaltyRedeem_(o.total, st.points.balance, want, st.config);
        if (rd.points < want) return jsonOut_({ ok: false, code: 'POINTS', error: 'Khong du diem: muon dung ' + want + ' diem, toi da dung duoc ' + rd.points + ' diem (so du ' + st.points.balance + ', don ' + o.total + 'd).', maxPoints: rd.points, points: st.points });
        o.pointsUsed = rd.points; o.pointsDiscount = rd.discount; o.total = o.total - rd.discount; o.due = Math.max(0, o.total - o.paid);
        var eOv = _crmOverpaidErr_(o); if (eOv) return jsonOut_({ ok: false, code: 'OVERPAID', error: eOv });   // kiểm TRƯỚC khi ghi sổ điểm
        redeemKey = _crmRedeemKey_(o.phone, o.orderId);
        _loyaltyAppend_(SH_LOYALTY_, LOYALTY_HEADERS_, [[redeemKey, o.phone, 'redeem', o.orderId, _vnYmd_(now), rd.points, rd.discount + o.total, 'Don CRM ' + o.orderId, who, now]]);
      }
      var eOv2 = _crmOverpaidErr_(o); if (eOv2) return jsonOut_({ ok: false, code: 'OVERPAID', error: eOv2 });
      var row = CRM_ORDER_HEADERS_.map(function (h) { return h === 'items' ? JSON.stringify(o.items) : (h === 'shipOnlyIfReturn' ? (o.shipOnlyIfReturn ? 'Có' : '') : (o[h] == null ? '' : o[h])); });
      try {
        var sh = getSheet_(SH_CRM_ORDER_, CRM_ORDER_HEADERS_), rng = sh.getRange(sh.getLastRow() + 1, 1, 1, row.length);
        if (rng.setNumberFormat) rng.setNumberFormat('@');   // SĐT/ngày giữ dạng chữ (khỏi mất số 0 đầu)
        rng.setValues([row]);
      } catch (eW) {   // ghi đơn lỗi sau khi đã trừ điểm → hoàn lại điểm ngay, không để khách mất điểm mà không có đơn
        if (redeemKey) { try { _loyaltyUndoApply_({ phone: o.phone, key: redeemKey, note: 'ghi don loi, hoan diem' }, who); } catch (eU) {} }
        throw eW;
      }
      // Tích điểm cho đơn (sau khi đơn đã ghi): lỗi chỉ báo `pointsEarnError`, KHÔNG làm hỏng đơn (bấm Lưu lại cùng refKey sẽ tích bù).
      var earn = { points: 0 };
      try { if (!isDemoU) earn = _loyaltyCrmEarn_(o, who, o.createdAt); } catch (eE) { earn = { points: 0, error: String(eE && eE.message || eE) }; }
      var kenhLinkError = ''; if (kc) { try { _kenhLinkAfter_(kc, o, a.user); } catch (eK) { kenhLinkError = String(eK && eK.message || eK); } }   // loi lien ket KHONG lam hong don da ghi
      var briefDone = d.fromBrief ? _crmBriefMarkConverted_(d.fromBrief, o, who, String(a.user.name || who)) : false;   // đơn mẫu → 'Đã lên đơn' (bước 2 của luồng 2 bước)
      var apNames = [];   // đơn mới → chờ duyệt, báo chuông người duyệt (không có ai thì báo admin); lỗi chuông không hỏng đơn
      try {
        var users = _crmUsers_(), ap = _crmApprovers_(users); apNames = _crmNames_(ap);
        var to = ap.length ? ap : users.filter(function (u) { return _roleBase_(u.role) === 'admin'; });
        if (!isDemoU) _crmBriefNotify_(to.map(function (u) { return u.username; }), String(a.user.name || who), 'crmorder', o.orderId, 'Đơn chờ duyệt: ' + _crmOrderSummary_(o), who, 'crmorder');
      } catch (eN) {}
      var dispatch = _crmDispatchOnCreate_(o, a.user, isDemoU);   // Online: trừ kho + báo kho NGAY khi tạo (Duyên chốt 4/12), không chờ duyệt
      return jsonOut_({ ok: true, dispatch: dispatch, approvers: apNames, duplicate: false, pointsEarned: earn.points, pointsExpireOn: earn.expiresOn || '', pointsEarnError: earn.error || '', order: o, saleShares: crmOrderSaleShares_(o), briefConverted: briefDone, kenhLinked: !!kc && !kenhLinkError, kenhLinkError: kenhLinkError });
    });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi luu don CRM: ' + (err && err.message || err) }); }
}
// ── ĐƠN MẪU (bước 1 của luồng lên đơn 2 bước — Duyên chốt 30/11) ───────────────────────────────────────────────
// Sale KHÔNG lên đơn chuẩn trực tiếp: Sale điền ĐƠN MẪU theo bảng quy trình (tên-SĐT-địa chỉ, thông tin đơn: sản phẩm/size/màu/CTKM/quà, phân loại thanh toán,
// giá trị cọc = số tiền KH đã CK, tổng giá trị đơn KHÔNG gồm ship, tệp đính kèm) → bấm "Chuyển tiếp" → THÔNG BÁO tới bộ phận lên đơn → họ check chuẩn rồi mở màn
// Tạo đơn (bước 2) điền sẵn từ đơn mẫu. Ai có quyền lên đơn chuẩn vẫn tạo thẳng bước 2. Sheet RIÊNG 'Đơn mẫu' (không lẫn 'Đơn CRM' → không ảnh hưởng báo cáo/kho/điểm).
// Trạng thái: Nháp → Chờ lên đơn → Đã lên đơn (tự động khi crmOrderSave có fromBrief) | Hủy. Người nhận thông báo: Settings 'crmOrderEntryUsers' (username, cách nhau dấu phẩy); trống → mọi admin đang hoạt động.
// Action: GET crmBriefs {token,status?,limit?}; POST crmBriefSave {token,refKey?,briefId?,brief,forward?}, crmBriefForward {token,briefId}, crmBriefStatus {token,briefId,status:'Hủy',note?}.
var SH_CRM_BRIEF_ = 'Đơn mẫu';
var CRM_BRIEF_HEADERS_ = ['briefId', 'refKey', 'createdAt', 'createdBy', 'saleName', 'status', 'custName', 'phone', 'address', 'productInfo', 'priceOrig', 'priceAfter', 'classification', 'deposit',
  'totalNoShip', 'shipFee', 'persuasion', 'attachments', 'note', 'forwardedAt', 'forwardedBy', 'orderId', 'updatedAt', 'updatedBy', 'statusNote'];
var CRM_BRIEF_POST_ACTIONS_ = { crmBriefSave: 1, crmBriefForward: 1, crmBriefStatus: 1 };
var CRM_BRIEF_CLASS_ = ['Thanh toán toàn bộ', 'Cọc trước', 'Thu COD'];
var CRM_BRIEF_ATT_KINDS_ = { persuasion: 'Thông tin Sale đã thuyết phục KH CK', handsize: 'Hình ảnh size tay của KH', product: 'Hình ảnh sản phẩm' };
// Hàm thuần: kiểm + chuẩn hoá đơn mẫu → { brief } | { error }. forward=true thì kiểm đủ trường bắt buộc.
function _crmBriefNormalize_(b, forward) {
  b = b || {};
  var phoneRaw = _crmStr_(b.phone, 20), phone = normPhone_(phoneRaw);
  if (!phoneRaw || !isValidVnPhone_(phone)) return { error: 'SDT khach khong hop le.' };
  var out = { custName: _crmStr_(b.custName, 80), phone: phone, address: _crmStr_(b.address, 300), productInfo: _crmStr_(b.productInfo, 1500),
    persuasion: _crmStr_(b.persuasion, 500), note: _crmStr_(b.note, 500), saleName: _crmStr_(b.saleName, 80) };
  var nums = { priceOrig: 'Gia goc', priceAfter: 'Gia sau giam', deposit: 'Gia tri coc', totalNoShip: 'Tong gia tri don', shipFee: 'Phi ship' };
  for (var k in nums) {
    var raw = b[k]; var v = (raw === '' || raw == null) ? 0 : _crmNumStrict_(raw);
    if (v == null || isNaN(v) || v < 0 || v > CRM_ORDER_MAX_TOTAL_) return { error: nums[k] + ' khong hop le.' };
    out[k] = Math.round(v);
  }
  var cls = _crmStr_(b.classification, 30);
  if (cls && CRM_BRIEF_CLASS_.indexOf(cls) < 0) return { error: 'Phan loai thanh toan khong hop le (Thanh toan toan bo / Coc truoc / Thu COD).' };
  out.classification = cls;
  var atts = [];
  (Array.isArray(b.attachments) ? b.attachments : []).slice(0, 12).forEach(function (a) {
    var kind = a && CRM_BRIEF_ATT_KINDS_[a.kind] ? a.kind : '', val = _crmStr_(a && (a.url || a.text), 500);
    if (kind && val) atts.push({ kind: kind, url: val });
  });
  out.attachments = atts;
  if (forward) {
    if (!out.custName) return { error: 'Thieu ten khach.' };
    if (!out.address) return { error: 'Thieu dia chi.' };
    if (!out.productInfo) return { error: 'Thieu thong tin don hang (san pham, size, mau, CTKM, qua tang...).' };
    if (!out.classification) return { error: 'Chua chon phan loai thanh toan.' };
    if (!(out.totalNoShip > 0)) return { error: 'Chua nhap tong gia tri don (khong gom ship).' };
    if (out.classification === 'Cọc trước' && !(out.deposit > 0)) return { error: 'Phan loai Coc truoc thi phai nhap gia tri coc (so tien KH da CK).' };
  }
  return { brief: out };
}
function _crmBriefNextId_(ymd, existing) {
  var pre = 'DM' + String(ymd).replace(/-/g, '').slice(2), max = 0;
  (existing || []).forEach(function (id) { id = String(id); if (id.indexOf(pre + '-') === 0) { var n = parseInt(id.slice(pre.length + 1), 10); if (n > max) max = n; } });
  return pre + '-' + ('000' + (max + 1)).slice(-3);
}
function _crmBriefRowToObj_(r) {
  var o = {}; CRM_BRIEF_HEADERS_.forEach(function (h, i) { o[h] = r[i]; });
  try { o.attachments = o.attachments ? JSON.parse(o.attachments) : []; } catch (e) { o.attachments = []; }
  o.phone = normPhone_(String(o.phone || ''));
  ['createdAt', 'forwardedAt', 'updatedAt', 'priceOrig', 'priceAfter', 'deposit', 'totalNoShip', 'shipFee'].forEach(function (k) { o[k] = Number(o[k]) || 0; });
  return o;
}
function _crmBriefReadAll_() {
  var sh = getSheet_(SH_CRM_BRIEF_, CRM_BRIEF_HEADERS_), last = sh.getLastRow();
  if (last < 2) return [];
  var vals = sh.getRange(2, 1, last - 1, CRM_BRIEF_HEADERS_.length).getValues(), out = [];
  vals.forEach(function (r, i) { var o = _crmBriefRowToObj_(r); o._row = i + 2; out.push(o); });
  return out;
}
function _crmBriefWrite_(o, rowNo) {
  var row = CRM_BRIEF_HEADERS_.map(function (h) { return h === 'attachments' ? JSON.stringify(o.attachments || []) : (o[h] == null ? '' : o[h]); });
  var sh = getSheet_(SH_CRM_BRIEF_, CRM_BRIEF_HEADERS_), r = rowNo || (sh.getLastRow() + 1), rng = sh.getRange(r, 1, 1, row.length);
  if (rng.setNumberFormat) rng.setNumberFormat('@');
  rng.setValues([row]);
  return r;
}
// Người nhận thông báo "có đơn mẫu cần lên": Settings 'crmOrderEntryUsers' (username, dấu phẩy); trống → mọi admin đang hoạt động.
function _crmBriefEntryUsernames_() {
  var users = readUsers_(getCrmSS_().getSheetByName(SH_USER)), want = {}, out = [];
  String(getSetting_('crmOrderEntryUsers') || '').split(',').forEach(function (x) { x = String(x).trim().toLowerCase(); if (x) want[x] = 1; });
  var has = Object.keys(want).length > 0;
  users.forEach(function (u) {
    if (u.active === false) return;
    var un = String(u.username || '').trim(); if (!un) return;
    if (has ? want[un.toLowerCase()] : String(u.role || '') === 'admin') out.push(un);
  });
  return out;
}
function _crmBriefIsEntry_(user) {
  if (_roleBase_(user.role) === 'admin') return true;
  var un = String(user.username || '').toLowerCase();
  return _crmBriefEntryUsernames_().some(function (x) { return x.toLowerCase() === un; });
}
function _crmBriefNotify_(usernames, fromName, kind, briefId, text, skipUser, refType) {
  try {
    var seen = {}, tos = [];
    (usernames || []).forEach(function (u) { u = String(u || '').trim(); if (u && !seen[u.toLowerCase()] && u.toLowerCase() !== String(skipUser || '').toLowerCase()) { seen[u.toLowerCase()] = 1; tos.push(u); } });
    if (!tos.length) return 0;
    var sh = getSheet_(SH_NOTIF, NOTIF_HEADERS), now = new Date().toISOString(), snip = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    var rows = tos.map(function (to, i) { return ['nt_' + Date.now() + '_' + i + '_' + Math.floor(Math.random() * 1000), to, fromName || 'He thong', kind, refType || 'crmbrief', String(briefId), '', snip, now, '']; });
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, NOTIF_HEADERS.length).setValues(rows);
    return rows.length;
  } catch (e) { return 0; }
}
function _crmBriefSummary_(o) { return o.briefId + ' · ' + (o.custName || o.phone) + (o.classification ? ' · ' + o.classification : '') + ' · ' + String(Math.round(Number(o.totalNoShip) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; }
function _crmBriefCanSee_(user, sc, o) {
  if (_crmBriefIsEntry_(user)) return true;
  return _crmCanSee_(sc, o);
}
function _crmBriefDoForward_(o, user, who) {
  o.status = 'Chờ lên đơn'; o.forwardedAt = Date.now(); o.forwardedBy = who; o.updatedAt = o.forwardedAt; o.updatedBy = who;
  return _crmBriefNotify_(_crmBriefEntryUsernames_(), String(user.name || who), 'crmbrief', o.briefId, 'Đơn mẫu cần lên đơn: ' + _crmBriefSummary_(o), who);
}
function crmBriefDoPost_(action, d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    var roErr = _crmReadOnlyErr_(a); if (roErr) return roErr;
    var who = String(a.user.username || a.user.name || ''), admin = _roleBase_(a.user.role) === 'admin';
    return _khoWithLock_(function () {
      var all = _crmBriefReadAll_(), cur = null, id = _crmStr_(d && d.briefId, 40);
      if (id) { for (var i = 0; i < all.length; i++) if (String(all[i].briefId) === id) { cur = all[i]; break; } if (!cur) return jsonOut_({ ok: false, error: 'Khong tim thay don mau ' + id + '.' }); }
      if (action === 'crmBriefSave') {
        var refKey = _crmStr_(d.refKey, 80);
        if (!cur && refKey) for (var j = 0; j < all.length; j++) if (String(all[j].refKey) === refKey) { return jsonOut_({ ok: true, duplicate: true, brief: all[j] }); }
        var n = _crmBriefNormalize_(d.brief, !!d.forward); if (n.error) return jsonOut_({ ok: false, error: n.error });
        var o;
        if (cur) {
          if (!admin && String(cur.createdBy).toLowerCase() !== who.toLowerCase()) return jsonOut_({ ok: false, error: 'Chi nguoi tao (hoac admin) duoc sua don mau.' });
          if (cur.status !== 'Nháp') return jsonOut_({ ok: false, error: 'Don mau da chuyen tiep/xu ly (' + cur.status + '), khong sua duoc.' });
          o = cur; for (var k in n.brief) o[k] = n.brief[k]; if (!n.brief.saleName) o.saleName = cur.saleName; o.updatedAt = Date.now(); o.updatedBy = who;
        } else {
          o = n.brief; o.briefId = _crmBriefNextId_(_vnYmd_(new Date()), all.map(function (x) { return String(x.briefId); }));
          o.refKey = refKey; o.createdAt = Date.now(); o.createdBy = who; o.status = 'Nháp'; if (!o.saleName) o.saleName = String(a.user.name || who);
          o.forwardedAt = 0; o.forwardedBy = ''; o.orderId = ''; o.updatedAt = o.createdAt; o.updatedBy = who; o.statusNote = '';
        }
        var notified = 0; if (d.forward) notified = _crmBriefDoForward_(o, a.user, who);
        _crmBriefWrite_(o, cur ? cur._row : 0);
        return jsonOut_({ ok: true, duplicate: false, notified: notified, brief: o });
      }
      if (!cur) return jsonOut_({ ok: false, error: 'Thieu ma don mau.' });
      if (action === 'crmBriefForward') {
        if (!admin && String(cur.createdBy).toLowerCase() !== who.toLowerCase()) return jsonOut_({ ok: false, error: 'Chi nguoi tao (hoac admin) duoc chuyen tiep don mau.' });
        if (cur.status === 'Chờ lên đơn') return jsonOut_({ ok: true, unchanged: true, brief: cur });
        if (cur.status !== 'Nháp') return jsonOut_({ ok: false, error: 'Don mau dang o trang thai ' + cur.status + ', khong chuyen tiep duoc.' });
        var nf = _crmBriefNormalize_(cur, true); if (nf.error) return jsonOut_({ ok: false, error: nf.error });
        var nt = _crmBriefDoForward_(cur, a.user, who); _crmBriefWrite_(cur, cur._row);
        return jsonOut_({ ok: true, notified: nt, brief: cur });
      }
      if (action === 'crmBriefStatus') {   // chỉ Hủy: người tạo / admin / bộ phận lên đơn / trưởng nhóm-phòng trong phạm vi; "Đã lên đơn" chỉ do crmOrderSave(fromBrief) đặt
        var to = _crmStr_(d.status, 30), note = _crmStr_(d.note, 300);
        if (to !== 'Hủy') return jsonOut_({ ok: false, error: 'Chi doi duoc sang Huy (Da len don do he thong dat khi luu don).' });
        var allowed = admin || String(cur.createdBy).toLowerCase() === who.toLowerCase() || _crmBriefIsEntry_(a.user) ||
          ((_roleBase_(a.user.role) === 'leader' || _roleBase_(a.user.role) === 'manager') && _crmCanSee_(_crmScopeFor_(a.user), cur));
        if (!allowed) return jsonOut_({ ok: false, error: 'Ban khong co quyen huy don mau nay.' });
        if (cur.status === 'Hủy') return jsonOut_({ ok: true, unchanged: true, brief: cur });
        if (cur.status === 'Đã lên đơn') return jsonOut_({ ok: false, error: 'Don mau da len don, khong huy duoc.' });
        if (!note) return jsonOut_({ ok: false, error: 'Huy don mau phai ghi ly do.' });
        cur.status = 'Hủy'; cur.statusNote = note; cur.updatedAt = Date.now(); cur.updatedBy = who; _crmBriefWrite_(cur, cur._row);
        if (String(cur.createdBy).toLowerCase() !== who.toLowerCase()) _crmBriefNotify_([cur.createdBy], String(a.user.name || who), 'crmbrief', cur.briefId, 'Đơn mẫu bị hủy: ' + _crmBriefSummary_(cur) + ' — ' + note, who);
        return jsonOut_({ ok: true, brief: cur });
      }
      return jsonOut_({ ok: false, error: 'Action khong hop le.' });
    });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi don mau: ' + (err && err.message || err) }); }
}
// Gọi TRONG khoá của crmOrderSave sau khi đơn chuẩn đã ghi: đơn mẫu (Nháp/Chờ lên đơn) → 'Đã lên đơn' + mã đơn; báo người tạo đơn mẫu. Lỗi chỉ bỏ qua (không làm hỏng đơn).
function _crmBriefBlock_(briefId) {
  var id = _crmStr_(briefId, 40), all = id ? _crmBriefReadAll_() : [];
  for (var i = 0; i < all.length; i++) if (String(all[i].briefId) === id) {
    if (all[i].status === 'Đã lên đơn') return 'Đơn mẫu ' + id + ' đã được lên đơn ' + all[i].orderId + ' — không tạo thêm đơn.';
    if (all[i].status === 'Hủy') return 'Đơn mẫu ' + id + ' đã hủy — không lên đơn được.';
  }
  return '';
}
function _crmBriefMarkConverted_(briefId, order, who, userName) {
  try {
    var id = _crmStr_(briefId, 40); if (!id) return false;
    var all = _crmBriefReadAll_();
    for (var i = 0; i < all.length; i++) if (String(all[i].briefId) === id) {
      var b = all[i]; if (b.status !== 'Chờ lên đơn' && b.status !== 'Nháp') return false;
      b.status = 'Đã lên đơn'; b.orderId = String(order.orderId); b.updatedAt = Date.now(); b.updatedBy = who; _crmBriefWrite_(b, b._row);
      _crmBriefNotify_([b.createdBy], userName || who, 'crmbrief', b.briefId, 'Đơn mẫu ' + b.briefId + ' đã lên thành đơn ' + order.orderId, who);
      return true;
    }
  } catch (e) {}
  return false;
}
// GET crmBriefs: admin + bộ phận lên đơn thấy hết; người khác thấy đơn mẫu trong phạm vi của mình (chính mình / team / phòng, theo _crmScopeFor_).
// Danh sách người nhận chuông ĐÃ CHỌN (username thật, theo Settings); trống = chưa chọn → hệ thống dùng mọi admin.
function _crmBriefEntryChosen_() {
  var want = {}, out = [];
  String(getSetting_('crmOrderEntryUsers') || '').split(',').forEach(function (x) { x = String(x).trim().toLowerCase(); if (x) want[x] = 1; });
  readUsers_(getCrmSS_().getSheetByName(SH_USER)).forEach(function (u) { if (u.active !== false && want[String(u.username || '').toLowerCase()]) out.push(String(u.username)); });
  return out;
}
// POST crmBriefEntryUsers {token, users:[username]} — CHỈ admin. Chọn ai nhận chuông "Đơn mẫu cần lên đơn"; để trống = mọi admin.
function crmBriefEntryUsersDoPost_(d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    if (_roleBase_(a.user.role) !== 'admin') return jsonOut_({ ok: false, code: 'FORBIDDEN', error: 'Chỉ admin được đổi người nhận chuông đơn mẫu.' });
    var users = _crmUsers_(), t = _crmHandoffTargets_({ users: d.users }, users); if (t.error) return jsonOut_({ ok: false, error: t.error });
    setSetting_('crmOrderEntryUsers', t.users.join(','));
    return jsonOut_({ ok: true, entryUsers: _crmBriefEntryChosen_(), receivers: _crmBriefEntryUsernames_() });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi luu nguoi nhan chuong: ' + (err && err.message || err) }); }
}
function crmBriefDoGet_(p) {
  try {
    var a = _khoAuth_(p); if (a.err) return a.err;
    var sc = _crmScopeFor_(a.user), st = _crmStr_(p && p.status, 20), limit = Math.max(1, Math.min(500, parseInt(p && p.limit, 10) || 100));
    var rows = _crmBriefReadAll_().filter(function (o) { return _crmBriefCanSee_(a.user, sc, o) && (!st || o.status === st); });
    rows.sort(function (x, y) { return (Number(y.createdAt) || 0) - (Number(x.createdAt) || 0); });
    rows.forEach(function (o) { delete o._row; });
    var res = { ok: true, entry: _crmBriefIsEntry_(a.user), total: rows.length, briefs: rows.slice(0, limit) };
    if (_roleBase_(a.user.role) === 'admin') {   // admin: danh sách người nhận chuông đã chọn + người có thể chọn
      res.entryUsers = _crmBriefEntryChosen_(); res.receivers = _crmBriefEntryUsernames_();
      res.people = _crmUsers_().map(function (u) { return { username: u.username, name: u.name || u.username }; });
    }
    return jsonOut_(res);
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi doc don mau: ' + (err && err.message || err) }); }
}
// ── BƯỚC 4c: TRỪ / CỘNG TRẢ KHO THEO TRẠNG THÁI ĐƠN CRM ───────────────────────────────────────────────────────
// Dùng lại hạ tầng kho của đơn POS (gas/24_TonKho.gs): sheet TonKho/TonKhoLog, KhoCombo, KhoCauHinh, sổ cái TonKhoTruDon (khoá đơn CRM = 'CRM|<mã đơn>' để KHÔNG trùng khoá đơn POS).
// Quy tắc (cùng luật docs/KHO-TRU-TON.md): đơn → "Đã xác nhận" thì TRỪ kho; → "Hủy"/"Hoàn" thì CỘNG TRẢ đúng số đã trừ. Chỉ chạy khi KhoCauHinh.mode = 'on' (mặc định TẮT → không đụng kho).
// Mã SP lấy từ cột `code` của từng dòng đơn; dòng thiếu mã / combo chưa khai báo / mã nằm nhiều kho chưa đặt ưu tiên → GIỮ cả đơn (ghi sổ 'cho_duyet', KHÔNG trừ, KHÔNG chặn đổi trạng thái).
// Mã không thuộc kho nào (dịch vụ, quà…) → bỏ qua. Không để tồn âm: trừ tối đa bằng tồn, phần thiếu báo trong `shortage`. Mỗi đơn trừ đúng 1 lần (sổ cái). Cộng trả luôn chạy dù mode đã tắt (hàng đã trừ thì phải trả).
var CRM_STOCK_PREFIX_ = 'CRM|';
function _crmStockKey_(orderId) { return CRM_STOCK_PREFIX_ + String(orderId); }
// Hàm thuần: items đơn → { plan:[{khoId,code,qty}], hold:[lý do], unknown:[mã không thuộc kho] }.
function _crmStockPlan_(items, combosMap, byCode, known, priority, khoName) {
  var hold = [], plan = [], unknown = [];
  (items || []).forEach(function (it, i) {
    var code = _tonkhoCode_(it && it.code), q = _khoNum_(it && it.qty), label = 'Dong ' + (i + 1) + (it && it.name ? ' (' + String(it.name).slice(0, 40) + ')' : '');
    if (!code) { hold.push(label + ' chua co ma SP'); return; }
    if (isNaN(q) || q <= 0) { hold.push(label + ': SL khong hop le'); return; }
    if (q > TKD_MAX_QTY_) { hold.push(label + ': SL bat thuong ' + q); return; }
    var cb = combosMap[code.toUpperCase()], lines;
    if (cb) lines = cb.components.map(function (c) { return { code: c.code, qty: Math.round(c.qty * q * 1000) / 1000 }; });
    else if (_tkdLooksCombo_(code, it && it.name) && !known[code.toUpperCase()]) { hold.push('Combo chua khai bao: ' + code); return; }
    else lines = [{ code: code, qty: q }];
    lines.forEach(function (ln) {
      var pick = _tkdPickKho_(ln.code.toUpperCase(), byCode, priority);
      if (pick.none) unknown.push(ln.code);
      else if (pick.multi) hold.push('Ma ' + ln.code + ' co o nhieu kho (' + pick.multi.map(function (id) { return khoName[id] || id; }).join(', ') + ') — dat thu tu uu tien');
      else plan.push({ khoId: pick.khoId, code: ln.code, qty: ln.qty });
    });
  });
  return { plan: plan, hold: hold, unknown: unknown };
}
// ── ĐIỀU PHỐI ĐƠN KHO ONLINE (Duyên chốt 4/12) ──
// Đơn có ô "Kho" = Online (không phân biệt hoa/dấu) → tự chọn kho xuất. Mỗi dòng SP: thử lần lượt các Kho Online theo ưu tiên RIÊNG của SP (KhoUuTien) → thứ tự chung (KhoCauHinh.priority) → Kho Online còn lại có mã đó;
// kho nào hết thì lấy phần còn thiếu ở kho kế (tách nguồn). Thiếu cả hệ thống: lấy hết có, phần thiếu báo trong `short` (không trừ âm).
function _crmWhGroup_(o) { var w = _stripVN_(String(o && o.warehouse || '')).toLowerCase(); return w.indexOf('online') > -1 ? 'online' : (w.indexOf('quay') > -1 ? 'quay' : ''); }
// Hàm thuần: ton = { 'khoId|MÃ': số tồn } (KHÔNG bị sửa), onlineIds = id Kho Online đang hoạt động → { plan:[{khoId,code,qty}], hold, unknown, short:['MÃ thiếu n'] }.
function _crmDispatchPlan_(items, combosMap, ton, onlineIds, uu, cfgPriority, khoName) {
  var hold = [], plan = [], unknown = [], short = [], left = {}, merged = {};
  Object.keys(ton).forEach(function (k) { left[k] = ton[k]; });
  if (!onlineIds.length) return { plan: [], hold: ['Chua co Kho Online nao (vao Kho > dat nhom "Kho Online" cho cac kho)'], unknown: [], short: [] };
  var known = {}; Object.keys(ton).forEach(function (k) { var sp = k.indexOf('|'); if (onlineIds.indexOf(k.slice(0, sp)) > -1) known[k.slice(sp + 1)] = true; });
  (items || []).forEach(function (it, i) {
    var code = _tonkhoCode_(it && it.code), q = _khoNum_(it && it.qty), label = 'Dong ' + (i + 1) + (it && it.name ? ' (' + String(it.name).slice(0, 40) + ')' : '');
    if (!code) { hold.push(label + ' chua co ma SP'); return; }
    if (isNaN(q) || q <= 0) { hold.push(label + ': SL khong hop le'); return; }
    if (q > TKD_MAX_QTY_) { hold.push(label + ': SL bat thuong ' + q); return; }
    var cb = combosMap[code.toUpperCase()], lines;
    if (cb) lines = cb.components.map(function (c) { return { code: c.code, qty: Math.round(c.qty * q * 1000) / 1000 }; });
    else if (_tkdLooksCombo_(code, it && it.name) && !known[code.toUpperCase()]) { hold.push('Combo chua khai bao: ' + code); return; }
    else lines = [{ code: code, qty: q }];
    lines.forEach(function (ln) {
      var cu = ln.code.toUpperCase(), order = [];
      (uu[cu] || []).concat(cfgPriority || [], onlineIds).forEach(function (id) { if (onlineIds.indexOf(id) > -1 && order.indexOf(id) < 0) order.push(id); });
      order = order.filter(function (id) { return left[id + '|' + cu] !== undefined; });
      if (!order.length) { unknown.push(ln.code); return; }
      var need = ln.qty;
      order.forEach(function (id) {
        if (need <= 0) return;
        var key = id + '|' + cu, take = Math.min(left[key], need);
        if (take <= 0) return;
        left[key] = Math.round((left[key] - take) * 1000) / 1000; need = Math.round((need - take) * 1000) / 1000;
        var mk = id + '|' + cu; if (merged[mk]) merged[mk].qty = Math.round((merged[mk].qty + take) * 1000) / 1000; else { merged[mk] = { khoId: id, code: ln.code, qty: take }; plan.push(merged[mk]); }
      });
      if (need > 0) short.push(ln.code + ' thieu ' + need);
    });
  });
  return { plan: plan, hold: hold, unknown: unknown, short: short };
}
// Sheet 'Đơn CRM kho': đơn Online đang xuất từ kho nào (mỗi kho 1 dòng). status: 'dang_xu_ly' | 'da_chuyen' (kho cũ sau khi chuyển).
var SH_CRM_KHO_ = 'Đơn CRM kho';
var CRM_KHO_HEADERS_ = ['at', 'orderId', 'khoId', 'khoName', 'lines', 'status', 'by', 'note'];
function _crmKhoAssignRead_() {
  var sh = getCrmSS_().getSheetByName(SH_CRM_KHO_), last = sh ? sh.getLastRow() : 0;   // chỉ ĐỌC, không tạo sheet
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, CRM_KHO_HEADERS_.length).getValues().map(function (r, i) {
    var ln = []; try { ln = JSON.parse(String(r[4] || '[]')); } catch (e) { ln = []; }
    return { row: i + 2, at: Number(r[0]) || 0, orderId: String(r[1]), khoId: String(r[2]), khoName: String(r[3]), lines: ln, status: String(r[5] || ''), by: String(r[6] || ''), note: String(r[7] || '') };
  });
}
function _crmKhoLinesText_(lines) { return (lines || []).map(function (l) { return l.maHang + ' x' + l.qty; }).join(', '); }
// Ghi phân bổ + báo chuông + cho nhân sự kho XEM đơn. applied = [{khoId,maHang,qty}] → trả [{khoId,khoName,lines,notified}].
function _crmKhoAssignAfter_(o, applied, user, note) {
  var kho = {}, groups = {}, order = [], who = String(user.username || user.name || ''), now = Date.now();
  readKho_().forEach(function (k) { kho[k.id] = k; });
  (applied || []).forEach(function (a) { if (!(a.qty > 0)) return; if (!groups[a.khoId]) { groups[a.khoId] = []; order.push(a.khoId); } groups[a.khoId].push({ maHang: a.maHang, qty: a.qty }); });
  var out = [];
  order.forEach(function (id) {
    var k = kho[id] || { id: id, name: id, leaders: [], staff: [] }, ppl = _khoUnames_((k.leaders || []).concat(k.staff || []));
    var sh = getSheet_(SH_CRM_KHO_, CRM_KHO_HEADERS_), rng = sh.getRange(sh.getLastRow() + 1, 1, 1, CRM_KHO_HEADERS_.length); if (rng.setNumberFormat) rng.setNumberFormat('@');
    rng.setValues([[now, o.orderId, id, k.name, JSON.stringify(groups[id]), 'dang_xu_ly', who, note || '']]);
    var sent = 0;
    if (ppl.length && String(o.note || '').indexOf('[TEST') !== 0) {
      var hs = getSheet_(SH_CRM_HANDOFF_, CRM_HANDOFF_HEADERS_), hr = hs.getRange(hs.getLastRow() + 1, 1, 1, CRM_HANDOFF_HEADERS_.length); if (hr.setNumberFormat) hr.setNumberFormat('@');
      hr.setValues([[now, o.orderId, who, String(user.name || who), '', ppl.join(', '), ppl.join(', '), k.name + ' xuat hang']]);   // để nhân sự kho xem được đơn
      sent = _crmBriefNotify_(ppl, String(user.name || who), 'crmorder', o.orderId, 'Đơn mới cho ' + k.name + ': ' + _crmOrderSummary_(o) + ' — ' + _crmKhoLinesText_(groups[id]), who, 'crmorder');
    }
    out.push({ khoId: id, khoName: k.name, lines: groups[id], notified: sent });
  });
  return out;
}
// Tạo đơn Online: tự trừ kho theo ưu tiên + báo kho. Lỗi KHÔNG làm hỏng đơn đã ghi. Trả { status, assigned:[], shortage:[] , error }.
function _crmDispatchOnCreate_(o, user, isDemo) {
  try {
    if (isDemo || _crmWhGroup_(o) !== 'online') return null;
    var who = String(user.username || user.name || ''), r = _crmStockApply_(o, who);
    if (r.status === 'deducted') return { status: 'deducted', assigned: _crmKhoAssignAfter_(o, r.applied, user, ''), shortage: r.shortage || [] };
    return { status: r.status, reasons: r.reasons || [], unknown: r.unknown || [] };
  } catch (e) { return { status: 'error', error: String(e && e.message || e) }; }
}
function _crmStockLedgerWrite_(led, e) {
  if (e.row) led.sh.getRange(e.row, 1, 1, TKD_HEADERS.length).setValues([_tkdLedgerRow_(e)]);
  else led.sh.getRange(led.sh.getLastRow() + 1, 1, 1, TKD_HEADERS.length).setValues([_tkdLedgerRow_(e)]);
}
// Trừ kho cho 1 đơn (gọi TRONG _khoWithLock_). Trả { status:'off'|'already'|'held'|'no_stock'|'deducted', ... }.
function _crmStockApply_(o, who) {
  // KHÔNG tạo sheet khi kho chưa từng bật: chỉ đọc cấu hình nếu sheet KhoCauHinh đã tồn tại (getSheet_ sẽ tự tạo).
  if (!getCrmSS_().getSheetByName(SH_KHOCFG) || _tkdCfg_().mode !== 'on') return { status: 'off' };
  var cfg = _tkdCfg_(), key = _crmStockKey_(o.orderId), led = _tkdLedger_(), e = led.map[key];
  if (e && e.status === 'da_tru') return { status: 'already', lines: (e.applied || []).length };
  var khoName = {}, activeId = {};
  readKho_().filter(function (k) { return k.active; }).forEach(function (k) { khoName[k.id] = k.name; activeId[k.id] = true; });
  var combosMap = {}; readKhoCombo_().forEach(function (c) { if (c.active) combosMap[c.code.toUpperCase()] = c; });
  var L = _tonkhoLoad_(), byCode = {}, known = {}, online = _crmWhGroup_(o) === 'online';
  L.items.forEach(function (it) { if (!activeId[it.khoId]) return; var cu = _tonkhoCode_(it.maHang).toUpperCase(); known[cu] = true; (byCode[cu] = byCode[cu] || []).push(it.khoId); });
  var p;
  if (online) {
    var onlineIds = readKho_().filter(function (k) { return k.active && k.group === 'online'; }).map(function (k) { return k.id; }), ton = {};
    L.items.forEach(function (it) { if (activeId[it.khoId]) ton[_tonkhoKey_(it.khoId, it.maHang)] = it.ton; });
    p = _crmDispatchPlan_(o.items, combosMap, ton, onlineIds, readKhoUuTien_(), cfg.priority, khoName);
  } else p = _crmStockPlan_(o.items, combosMap, byCode, known, cfg.priority, khoName);
  var ngay = _vnYmd_(new Date(Number(o.createdAt) || Date.now()));
  var le = { key: key, ngay: ngay, sdt: String(o.phone || ''), trangThai: 'Đã xác nhận', applied: [], problems: '', note: 'Don CRM ' + o.orderId, row: e ? e.row : 0 };
  if (p.hold.length) {
    le.status = 'cho_duyet'; le.problems = p.hold.join(' | ');
    if (!e || e.status !== 'cho_duyet' || e.problems !== le.problems) _crmStockLedgerWrite_(led, le);
    return { status: 'held', reasons: p.hold };
  }
  if (!p.plan.length) return { status: 'no_stock', unknown: p.unknown };
  var now = _khoNowIso_(), logs = [], dirty = {}, shortLines = [], applied = [];
  p.plan.forEach(function (pl) {
    var it = L.items[L.idx[_tonkhoKey_(pl.khoId, pl.code)]], take = Math.min(it.ton, pl.qty), miss = Math.round((pl.qty - take) * 1000) / 1000, before = it.ton;
    it.ton = Math.round((it.ton - take) * 1000) / 1000; it.ver += 1; it.updatedAt = now; it.updatedBy = who || TKD_SYSTEM_USER_; dirty[it.row] = it;
    applied.push({ khoId: it.khoId, maHang: it.maHang, qty: take });
    if (miss > 0) shortLines.push(it.maHang + ' thieu ' + miss);
    if (take > 0) logs.push({ khoId: it.khoId, maHang: it.maHang, tenHang: it.tenHang, user: who || TKD_SYSTEM_USER_, loai: 'tru_don', before: before, after: it.ton, delta: -take, lyDo: 'Don CRM ' + o.orderId + (miss > 0 ? ' (thieu ' + miss + ')' : ''), ref: key });
  });
  Object.keys(dirty).forEach(function (rw) { L.sh.getRange(Number(rw), 1, 1, TONKHO_HEADERS.length).setValues([_tonkhoItemToRow_(dirty[rw])]); });
  (p.short || []).forEach(function (s) { shortLines.push(s); });
  le.status = 'da_tru'; le.applied = applied; le.shortage = shortLines.join('; ');
  _crmStockLedgerWrite_(led, le); _tonkhoLog_(logs);
  return { status: 'deducted', lines: applied.length, shortage: shortLines, unknown: p.unknown, applied: applied, online: online };
}
// Cộng trả kho khi Hủy/Hoàn (gọi TRONG _khoWithLock_). Chỉ khi sổ cái ghi 'da_tru'; trả { status:'none'|'returned', lines }.
function _crmStockReverse_(o, toStatus, who) {
  if (!getCrmSS_().getSheetByName(SH_TKD)) return { status: 'none' };   // chưa từng trừ kho đơn nào → không có gì để trả (và không tạo sheet)
  var key = _crmStockKey_(o.orderId), led = _tkdLedger_(), e = led.map[key];
  if (!e || e.status !== 'da_tru') return { status: 'none' };
  var L = _tonkhoLoad_(), now = _khoNowIso_(), logs = [], dirty = {};
  e.applied.forEach(function (a) {
    var pos = L.idx[_tonkhoKey_(a.khoId, a.maHang)]; if (pos === undefined) return;
    var it = L.items[pos], before = it.ton; it.ton = Math.round((it.ton + a.qty) * 1000) / 1000; it.ver += 1; it.updatedAt = now; it.updatedBy = who || TKD_SYSTEM_USER_; dirty[it.row] = it;
    logs.push({ khoId: it.khoId, maHang: it.maHang, tenHang: it.tenHang, user: who || TKD_SYSTEM_USER_, loai: 'hoan_don', before: before, after: it.ton, delta: a.qty, lyDo: 'Don CRM ' + o.orderId + ' ' + toStatus, ref: key });
  });
  Object.keys(dirty).forEach(function (rw) { L.sh.getRange(Number(rw), 1, 1, TONKHO_HEADERS.length).setValues([_tonkhoItemToRow_(dirty[rw])]); });
  e.status = 'da_hoan'; e.trangThai = toStatus; e.note = 'Hoan do don CRM ' + toStatus;
  _crmStockLedgerWrite_(led, e); _tonkhoLog_(logs);
  return { status: 'returned', lines: e.applied.length };
}
// POST crmOrderKhoTransfer {token, orderId, toKhoId, fromKhoId?, note?} — nhân sự kho đang giữ đơn (hoặc admin) chuyển đơn sang Kho Online khác (hết hàng thật/lệch tồn, nhường đơn).
// Trả hàng về kho cũ, trừ ở kho mới (thiếu thì lấy hết có + báo), báo chuông + cấp quyền xem cho nhân sự kho mới. fromKhoId bắt buộc khi đơn đang tách ở nhiều kho.
function crmOrderKhoTransferDoPost_(d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    var id = _crmStr_(d && d.orderId, 40), to = String(d && d.toKhoId || '').trim(), from = String(d && d.fromKhoId || '').trim(), note = _crmStr_(d && d.note, 200);
    if (!id || !to) return jsonOut_({ ok: false, error: 'Thieu ma don hoac kho nhan.' });
    return _khoWithLock_(function () {
      var o = _crmReadAll_().filter(function (x) { return String(x.orderId) === id; })[0];
      if (!o) return jsonOut_({ ok: false, error: 'Khong tim thay don ' + id + '.' });
      if (String(o.status) === 'Hủy' || String(o.status) === 'Hoàn') return jsonOut_({ ok: false, error: 'Don da ' + o.status + ' — khong chuyen kho duoc.' });
      var rows = _crmKhoAssignRead_().filter(function (r) { return r.orderId === id && r.status === 'dang_xu_ly'; });
      if (!rows.length) return jsonOut_({ ok: false, error: 'Don nay chua duoc dieu phoi ve kho nao (chi don Kho Online da tru kho).' });
      if (!from) { if (rows.length > 1) return jsonOut_({ ok: false, error: 'Don dang tach o nhieu kho — chon kho can chuyen (fromKhoId).' }); from = rows[0].khoId; }
      var src = rows.filter(function (r) { return r.khoId === from; })[0]; if (!src) return jsonOut_({ ok: false, error: 'Don khong o kho ' + from + '.' });
      var kmap = {}; readKho_().forEach(function (k) { kmap[k.id] = k; });
      var kf = kmap[from], kt = kmap[to];
      if (_roleBase_(a.user.role) !== 'admin' && !_khoLevel_(a.user, kf)) return jsonOut_({ ok: false, code: 'FORBIDDEN', error: 'Chi nhan su kho dang giu don (hoac admin) moi chuyen kho duoc.' });
      if (!kt || !kt.active) return jsonOut_({ ok: false, error: 'Kho nhan khong ton tai hoac da tat.' });
      if (kt.group !== 'online') return jsonOut_({ ok: false, error: 'Chi chuyen sang Kho Online khac.' });
      if (to === from) return jsonOut_({ ok: false, error: 'Kho nhan trung kho dang giu.' });
      var who = String(a.user.username || a.user.name || ''), key = _crmStockKey_(id), led = _tkdLedger_(), e = led.map[key];
      if (!e || e.status !== 'da_tru') return jsonOut_({ ok: false, error: 'Don chua o trang thai da tru kho.' });
      var L = _tonkhoLoad_(), now = _khoNowIso_(), logs = [], dirty = {}, moved = [], miss = [], keep = [];
      var touch = function (it, delta, loai, why) { var before = it.ton; it.ton = Math.round((it.ton + delta) * 1000) / 1000; it.ver += 1; it.updatedAt = now; it.updatedBy = who; dirty[it.row] = it; logs.push({ khoId: it.khoId, maHang: it.maHang, tenHang: it.tenHang, user: who, loai: loai, before: before, after: it.ton, delta: delta, lyDo: why, ref: key }); };
      (e.applied || []).forEach(function (ap) { if (ap.khoId !== from) { keep.push(ap); return; }
        var fi = L.items[L.idx[_tonkhoKey_(ap.khoId, ap.maHang)]]; if (fi) touch(fi, ap.qty, 'hoan_don', 'Don CRM ' + id + ' chuyen kho ' + (kt.name));
        var ti = L.items[L.idx[_tonkhoKey_(to, ap.maHang)]], take = ti ? Math.min(ti.ton, ap.qty) : 0, lack = Math.round((ap.qty - take) * 1000) / 1000;
        if (lack > 0) miss.push(ap.maHang + ' thieu ' + lack);
        if (ti && take > 0) { touch(ti, -take, 'tru_don', 'Don CRM ' + id + ' nhan tu ' + kf.name); moved.push({ khoId: to, maHang: ap.maHang, qty: take }); }
      });
      Object.keys(dirty).forEach(function (rw) { L.sh.getRange(Number(rw), 1, 1, TONKHO_HEADERS.length).setValues([_tonkhoItemToRow_(dirty[rw])]); });
      e.applied = keep.concat(moved); e.shortage = (e.shortage ? e.shortage + '; ' : '') + miss.join('; ');
      _crmStockLedgerWrite_(led, e); _tonkhoLog_(logs);
      var sh = getCrmSS_().getSheetByName(SH_CRM_KHO_); sh.getRange(src.row, 6, 1, 1).setValues([['da_chuyen']]);
      var after = _crmKhoAssignAfter_(o, moved, a.user, 'Chuyen tu ' + kf.name + (note ? ': ' + note : ''));
      if (!after.length) _crmKhoAssignAfter_(o, [{ khoId: to, maHang: '(het hang)', qty: 1 }], a.user, 'Chuyen tu ' + kf.name + ' (kho nhan khong du hang)');
      return jsonOut_({ ok: true, from: from, to: to, moved: moved, shortage: miss, assigned: _crmKhoAssignRead_().filter(function (r) { return r.orderId === id && r.status === 'dang_xu_ly'; }) });
    });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi chuyen kho: ' + (err && err.message || err) }); }
}
// POST crmOrderKhoDone {token, orderId, khoId?} — nhân sự kho đang giữ đơn (hoặc admin) bấm "Đã xuất": dòng điều phối chuyển 'dang_xu_ly' → 'da_xuat' (đơn rời danh sách "Chờ kho").
// Duyên 6/12: màn riêng cho nhân sự kho xem đơn chờ xử lý. Không đụng tồn kho / trạng thái đơn.
function crmOrderKhoDoneDoPost_(d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    var id = _crmStr_(d && d.orderId, 40), kid = String(d && d.khoId || '').trim();
    if (!id) return jsonOut_({ ok: false, error: 'Thieu ma don.' });
    return _khoWithLock_(function () {
      var rows = _crmKhoAssignRead_().filter(function (r) { return r.orderId === id && r.status === 'dang_xu_ly' && (!kid || r.khoId === kid); });
      if (!rows.length) return jsonOut_({ ok: false, error: 'Don nay khong con cho kho xu ly (da xuat / da chuyen / chua dieu phoi).' });
      var kmap = {}; readKho_().forEach(function (k) { kmap[k.id] = k; });
      var admin = _roleBase_(a.user.role) === 'admin', who = String(a.user.username || a.user.name || ''), n = 0;
      var sh = getCrmSS_().getSheetByName(SH_CRM_KHO_);
      rows.forEach(function (r) {
        if (!admin && !_khoLevel_(a.user, kmap[r.khoId])) return;
        sh.getRange(r.row, 6, 1, 1).setValues([['da_xuat']]);
        sh.getRange(r.row, 8, 1, 1).setValues([[(r.note ? r.note + ' | ' : '') + 'Da xuat: ' + who + ' ' + _khoNowIso_()]]); n++;
      });
      if (!n) return jsonOut_({ ok: false, code: 'FORBIDDEN', error: 'Chi nhan su kho dang giu don (hoac admin) moi bam Da xuat duoc.' });
      return jsonOut_({ ok: true, done: n });
    });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi danh dau da xuat: ' + (err && err.message || err) }); }
}
// POST crmOrderStockRetry {token, orderId}: ADMIN chạy lại trừ kho cho đơn đang ở Đã xác nhận/Đang giao/Đã giao mà trước đó bị GIỮ (thiếu mã, combo chưa khai báo…) hoặc lúc đó kho đang tắt.
function crmOrderStockRetryDoPost_(d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    if (_roleBase_(a.user.role) !== 'admin') return jsonOut_({ ok: false, error: 'Chi admin duoc chay lai tru kho.' });
    var id = _crmStr_(d && d.orderId, 40); if (!id) return jsonOut_({ ok: false, error: 'Thieu ma don.' });
    return _khoWithLock_(function () {
      var all = _crmReadAll_(), o = null;
      for (var i = 0; i < all.length; i++) if (String(all[i].orderId) === id) { o = all[i]; break; }
      if (!o) return jsonOut_({ ok: false, error: 'Khong tim thay don ' + id + '.' });
      if (['Đã xác nhận', 'Đang giao', 'Đã giao'].indexOf(String(o.status)) < 0) return jsonOut_({ ok: false, error: 'Chi chay lai khi don dang o Da xac nhan / Dang giao / Da giao (hien: ' + o.status + ').' });
      return jsonOut_({ ok: true, stock: _crmStockApply_(o, String(a.user.username || a.user.name || '')) });
    });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi chay lai tru kho: ' + (err && err.message || err) }); }
}
// Quyền ĐỔI trạng thái đơn (Duyên chốt 29/11: "chủ đơn + admin luôn được; trưởng nhóm/trưởng bộ phận được đổi đơn trong phạm vi của mình"):
// admin = mọi đơn | người tạo đơn = đơn mình tạo | vai trò leader (trưởng nhóm) / manager (trưởng bộ phận) = đơn nằm trong phạm vi XEM của họ (_crmScopeFor_).
// KHÔNG mở cho viewer (CEO chỉ xem) và nhân viên thường (chỉ đơn mình tạo).
function _crmCanChangeStatus_(user, o) {
  var base = _roleBase_(user.role);
  if (base === 'admin') return true;
  if (String(o.createdBy || '').toLowerCase() === String(user.username || user.name || '').toLowerCase()) return true;
  if (base === 'leader' || base === 'manager') { try { return _crmCanSee_(_crmScopeFor_(user), o); } catch (e) { return false; } }
  return false;
}
// ── DUYỆT ĐƠN (Duyên chốt 1/12: "ai cũng được tạo đơn nhưng đơn chuẩn đều phải qua Thơm Xuxi duyệt và chuyển các bước tiếp theo đến các bộ phận tương ứng xử lý") ──
// Đơn mới = 'Mới' (chờ duyệt). 'Mới' → 'Đã xác nhận' CHỈ người duyệt + admin (dự phòng khi người duyệt vắng). Người duyệt = Settings crmOrderApprovers (username, dấu phẩy; chỉ admin ghi);
// trống → tài khoản có tên/bí danh "Thơm Xuxi". Chuyển bộ phận ghi vào sheet RIÊNG 'Đơn CRM chuyển' (không đổi cột 'Đơn CRM'); người nhận XEM được đơn + đổi trạng thái giao/hoàn.
var SH_CRM_HANDOFF_ = 'Đơn CRM chuyển';
var CRM_HANDOFF_HEADERS_ = ['at', 'orderId', 'by', 'byName', 'depts', 'users', 'userNames', 'note'];
function _crmUsers_() {
  try { return readUsers_(getCrmSS_().getSheetByName(SH_USER)).filter(function (u) { return u.username && u.active !== false && u.locked !== true && String(u.role || '') !== 'demo'; }); } catch (e) { return []; }
}
function _crmApprovers_(users) {
  var want = {}, n = 0;
  String(getSetting_('crmOrderApprovers') || '').split(',').forEach(function (x) { x = String(x).trim().toLowerCase(); if (x) { want[x] = 1; n++; } });
  return (users || _crmUsers_()).filter(function (u) {
    if (n) return !!want[String(u.username).toLowerCase()];
    return [u.username, u.name].concat(u.names || []).some(function (x) { return _stripVN_(String(x || '')).toLowerCase().replace(/[^a-z0-9]/g, '').indexOf('thomxuxi') > -1; });
  });
}
function _crmNames_(users) { return users.map(function (u) { return String(u.name || u.username); }); }
function _crmIsApprover_(user, approvers) {
  if (_roleBase_(user.role) === 'admin') return true;
  var me = String(user.username || user.name || '').toLowerCase();
  return approvers.some(function (u) { return String(u.username).toLowerCase() === me; });
}
function _crmOrderSummary_(o) { return o.orderId + ' · ' + (o.custName || o.phone) + ' · ' + String(Math.round(Number(o.total) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; }
function _crmHandoffRead_() {
  var sh = getCrmSS_().getSheetByName(SH_CRM_HANDOFF_), last = sh ? sh.getLastRow() : 0;   // chỉ ĐỌC: không tạo sheet khi chưa ai chuyển đơn
  if (last < 2) return [];
  var list = function (v) { return String(v || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); };
  return sh.getRange(2, 1, last - 1, CRM_HANDOFF_HEADERS_.length).getValues().map(function (r) {
    return { at: Number(r[0]) || 0, orderId: String(r[1]), by: String(r[2]), byName: String(r[3]), depts: list(r[4]), users: list(r[5]), userNames: list(r[6]), note: String(r[7] || '') };
  });
}
function _crmHandoffOf_(orderId, rows) { return (rows || _crmHandoffRead_()).filter(function (h) { return h.orderId === String(orderId); }); }
function _crmHandoffMine_(user, rows) {
  var me = String(user.username || user.name || '').toLowerCase(), out = {};
  rows.forEach(function (h) { if (h.users.some(function (u) { return u.toLowerCase() === me; })) out[h.orderId] = 1; });
  return out;
}
// Hàm đọc/kiểm người nhận: {depts:[key], users:[username], note} → {depts:[tên phòng], users:[username], userNames, note} | {error}. Phòng chưa có tài khoản nào → báo lỗi, không âm thầm bỏ.
function _crmHandoffTargets_(raw, users) {
  raw = raw || {};
  var out = { depts: [], users: [], userNames: [], note: _crmStr_(raw.note, 300) }, seen = {}, empty = [];
  var add = function (u) { var k = String(u.username).toLowerCase(); if (!seen[k]) { seen[k] = 1; out.users.push(String(u.username)); out.userNames.push(String(u.name || u.username).replace(/,/g, ' ')); } };
  var keys = _kenhFlowKeys_(raw.depts), picked = _kenhFlowKeys_(raw.users), dl = keys.length ? readDeptList_() : [], sd = keys.length ? readSaleDepts_() : null;
  for (var i = 0; i < keys.length; i++) {
    var d = dl.filter(function (x) { return x.key === keys[i]; })[0]; if (!d) return { error: 'Không thấy phòng ban "' + keys[i] + '".' };
    var label = d.label.replace(/,/g, ' '), mem = _kenhDeptUsers_(d.key, users, sd); out.depts.push(label); if (!mem.length) empty.push(label); mem.forEach(add);
  }
  for (var j = 0; j < picked.length; j++) {
    var u = users.filter(function (x) { return String(x.username).toLowerCase() === picked[j].toLowerCase(); })[0]; if (!u) return { error: 'Không thấy tài khoản "' + picked[j] + '".' };
    add(u);
  }
  if (empty.length) return { error: 'Phòng ' + empty.join(', ') + ' chưa có tài khoản nào — gán người vào phòng (Cài đặt phòng ban) hoặc chọn đích danh người nhận.' };
  return out;
}
function _crmHandoffApply_(o, user, t) {
  if (!t.users.length && !t.note) return null;
  var who = String(user.username || user.name || ''), name = String(user.name || who), sh = getSheet_(SH_CRM_HANDOFF_, CRM_HANDOFF_HEADERS_);
  var rng = sh.getRange(sh.getLastRow() + 1, 1, 1, CRM_HANDOFF_HEADERS_.length); if (rng.setNumberFormat) rng.setNumberFormat('@');
  rng.setValues([[Date.now(), o.orderId, who, name, t.depts.join(', '), t.users.join(', '), t.userNames.join(', '), t.note]]);
  var sent = String(o.note || '').indexOf('[TEST') === 0 ? 0 : _crmBriefNotify_(t.users, name, 'crmorder', o.orderId, 'Đơn cần xử lý: ' + _crmOrderSummary_(o) + (t.note ? ' — ' + t.note : ''), who, 'crmorder');
  return { sent: sent, depts: t.depts, userNames: t.userNames };
}
// POST crmOrderForward {token, orderId, handoff:{depts,users,note}} — người duyệt/admin chuyển BƯỚC TIẾP THEO cho bộ phận (chuyển được nhiều lần sau khi đơn đã duyệt).
function crmOrderForwardDoPost_(d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    var id = _crmStr_(d && d.orderId, 40); if (!id) return jsonOut_({ ok: false, error: 'Thieu ma don.' });
    return _khoWithLock_(function () {
      var users = _crmUsers_();
      if (!_crmIsApprover_(a.user, _crmApprovers_(users))) return jsonOut_({ ok: false, code: 'FORBIDDEN', error: 'Chỉ người duyệt đơn hoặc admin được chuyển đơn cho bộ phận.' });
      var o = _crmReadAll_().filter(function (x) { return String(x.orderId) === id; })[0];
      if (!o) return jsonOut_({ ok: false, error: 'Khong tim thay don ' + id + '.' });
      if (String(o.status || 'Mới') === 'Mới') return jsonOut_({ ok: false, error: 'Đơn chưa duyệt — duyệt trước rồi mới chuyển bộ phận.' });
      var t = _crmHandoffTargets_(d.handoff, users); if (t.error) return jsonOut_({ ok: false, error: t.error });
      if (!t.users.length) return jsonOut_({ ok: false, error: 'Chưa chọn bộ phận hoặc người nhận.' });
      return jsonOut_({ ok: true, handoff: _crmHandoffApply_(o, a.user, t), handoffs: _crmHandoffOf_(id) });
    });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi chuyen don: ' + (err && err.message || err) }); }
}
// GET crmOrderFlow {token} — luồng đang áp dụng + luồng mặc định + phần admin chỉnh được (màn "🔀 Luồng trạng thái đơn" dựng từ đây). Mọi tài khoản đăng nhập xem được.
function crmOrderFlowDoGet_(p) {
  try {
    var a = _khoAuth_(p); if (a.err) return a.err;
    var raw = null; try { raw = getSetting_('crmOrderFlow'); } catch (e0) {}
    var c = null; try { c = raw ? JSON.parse(raw) : null; } catch (e1) { c = null; }
    var cur = _crmFlow_(), def = _crmFlowDefault_(), custom = JSON.stringify(cur) !== JSON.stringify(def);
    return jsonOut_({ ok: true, flow: cur, defaults: def, custom: custom, editFrom: CRM_FLOW_EDIT_FROM_, editTo: CRM_FLOW_EDIT_TO_, statuses: Object.keys(def), canEdit: _roleBase_(a.user.role) === 'admin', updatedBy: c && c.updatedBy || '', updatedAt: c && c.updatedAt || 0 });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi doc luong trang thai: ' + (err && err.message || err) }); }
}
// POST crmOrderFlowSave {token, edges:{"Đã xác nhận":[...],"Đang giao":[...],"Đã giao":[...]}} — CHỈ ADMIN. edges rỗng/null = quay về luồng mặc định. Luật khoá cứng: xem _crmFlowBuild_.
function crmOrderFlowSaveDoPost_(d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    if (_roleBase_(a.user.role) !== 'admin') return jsonOut_({ ok: false, code: 'FORBIDDEN', error: 'Chỉ admin được vẽ luồng trạng thái đơn.' });
    var edges = d && d.edges, who = String(a.user.username || a.user.name || '');
    if (!edges || typeof edges !== 'object' || !Object.keys(edges).length) { setSetting_('crmOrderFlow', ''); return jsonOut_({ ok: true, reset: true, flow: _crmFlowDefault_() }); }
    var b = _crmFlowBuild_(edges); if (b.error) return jsonOut_({ ok: false, error: b.error });
    setSetting_('crmOrderFlow', JSON.stringify({ edges: b.flow, updatedBy: who, updatedAt: Date.now() }));
    return jsonOut_({ ok: true, flow: b.flow });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi luu luong trang thai: ' + (err && err.message || err) }); }
}
// POST crmOrderApprovers {token, users:[username]} — ADMIN chọn người duyệt đơn; danh sách rỗng = quay về mặc định (tài khoản "Thơm Xuxi").
function crmOrderApproversDoPost_(d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    if (_roleBase_(a.user.role) !== 'admin') return jsonOut_({ ok: false, code: 'FORBIDDEN', error: 'Chỉ admin được đổi người duyệt đơn.' });
    var users = _crmUsers_(), t = _crmHandoffTargets_({ users: d.users }, users); if (t.error) return jsonOut_({ ok: false, error: t.error });
    setSetting_('crmOrderApprovers', t.users.join(','));
    return jsonOut_({ ok: true, approvers: _crmNames_(_crmApprovers_(users)) });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi luu nguoi duyet: ' + (err && err.message || err) }); }
}
// POST crmOrderStatus {token, orderId, status, note?}: quyền theo _crmCanChangeStatus_ (admin / chủ đơn / trưởng nhóm-bộ phận trong phạm vi). Ghi statusAt/statusBy/statusNote (lý do huỷ ở statusNote).
function crmOrderStatusDoPost_(d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    var id = _crmStr_(d && d.orderId, 40), to = _crmStr_(d && d.status, 30), note = _crmStr_(d && d.note, 300);
    if (!id) return jsonOut_({ ok: false, error: 'Thieu ma don.' });
    return _khoWithLock_(function () {
      var all = _crmReadAll_(), idx = -1;
      for (var i = 0; i < all.length; i++) if (String(all[i].orderId) === id) { idx = i; break; }
      if (idx < 0) return jsonOut_({ ok: false, error: 'Khong tim thay don ' + id + '.' });
      var o = all[idx], who = String(a.user.username || a.user.name || '');
      var users = _crmUsers_(), ap = _crmApprovers_(users), isAp = _crmIsApprover_(a.user, ap);
      var approving = String(o.status || 'Mới') === 'Mới' && to === 'Đã xác nhận';   // = DUYỆT ĐƠN
      if (approving && !isAp) return jsonOut_({ ok: false, code: 'APPROVAL', error: 'Đơn đang chờ ' + (_crmNames_(ap).join(', ') || 'admin') + ' duyệt — bạn không duyệt được đơn này.' });
      var targets = null;
      if (approving && d.handoff) { targets = _crmHandoffTargets_(d.handoff, users); if (targets.error) return jsonOut_({ ok: false, error: targets.error }); }
      var received = to !== 'Hủy' && _roleBase_(a.user.role) !== 'viewer' && !!_crmHandoffMine_(a.user, _crmHandoffRead_())[id];   // bộ phận được chuyển đơn: đổi tiếp trạng thái giao/hoàn (không Hủy; vai trò chỉ xem vẫn chỉ xem)
      if (!isAp && !received && !_crmCanChangeStatus_(a.user, o)) return jsonOut_({ ok: false, error: 'Ban chi doi duoc trang thai don do minh tao hoac don thuoc pham vi nhom/phong cua ban (truong nhom/truong phong).' });   // CEO/viewer chi xem; Truong team/phong DUOC doi don trong pham vi cua ho (Duyen chot 30/11)
      if (String(o.status) === to) return jsonOut_({ ok: true, unchanged: true, order: o });   // bấm 2 lần cùng trạng thái: không lỗi, không ghi
      var err = _crmStatusCheck_(o.status, to, note); if (err) return jsonOut_({ ok: false, error: err });
      // Hủy/Hoàn đơn có dùng điểm → hoàn lại điểm TRƯỚC khi đổi trạng thái (lỗi thật thì dừng, trạng thái giữ nguyên; đã hoàn tác tay rồi/không thấy dòng = bỏ qua).
      var refunded = 0;
      if ((to === 'Hủy' || to === 'Hoàn') && Number(o.pointsUsed) > 0) {
        var ur = _loyaltyUndoApply_({ phone: o.phone, key: _crmRedeemKey_(o.phone, o.orderId), note: (to === 'Hủy' ? 'Huy' : 'Hoan') + ' don CRM ' + o.orderId }, who);
        if (ur.ok) refunded = ur.undone.points; else if (ur.code !== 'DUPLICATE' && ur.code !== 'NOTFOUND') return jsonOut_({ ok: false, error: 'Khong hoan duoc diem, don giu nguyen trang thai: ' + ur.error });
      }
      // Hủy/Hoàn đơn đã TÍCH điểm: KHÔNG trừ ngay — điểm bị trừ khi CHỐT THÁNG (_loyaltyCrmCloseMonth_, Duyên chốt 28/11). Ở đây chỉ báo số điểm đang CHỜ trừ (đọc lỗi → bỏ qua, không chặn đổi trạng thái).
      var pending = 0;
      if (to === 'Hủy' || to === 'Hoàn') { try { pending = _loyaltyCrmPending_(o); } catch (eP) {} }
      // Bước 4c: Đã xác nhận → trừ kho; Hủy/Hoàn → cộng trả kho đã trừ. Lỗi thật (sheet kho hỏng) thì DỪNG, trạng thái giữ nguyên; kho tắt/đơn bị giữ KHÔNG chặn đổi trạng thái (xem `stock` trong kết quả).
      var stock = null;
      try {
        if (to === 'Đã xác nhận') stock = _crmStockApply_(o, who);
        else if (to === 'Hủy' || to === 'Hoàn') stock = _crmStockReverse_(o, to, who);
      } catch (eSt) { return jsonOut_({ ok: false, error: 'Loi kho, don giu nguyen trang thai: ' + (eSt && eSt.message || eSt) }); }
      var now = Date.now(), sh = getSheet_(SH_CRM_ORDER_, CRM_ORDER_HEADERS_);
      var col = function (h) { return CRM_ORDER_HEADERS_.indexOf(h) + 1; };
      var set = function (h, v) { var r = sh.getRange(idx + 2, col(h), 1, 1); if (r.setNumberFormat) r.setNumberFormat('@'); r.setValues([[v]]); };
      set('status', to); set('statusAt', now); set('statusBy', who); set('statusNote', note);
      o.status = to; o.statusAt = now; o.statusBy = who; o.statusNote = note;
      var handoff = null, fromName = String(a.user.name || who);
      try {
        if (targets) handoff = _crmHandoffApply_(o, a.user, targets);
        if ((approving || to === 'Hủy') && String(o.note || '').indexOf('[TEST') !== 0)
          _crmBriefNotify_([o.createdBy], fromName, 'crmorder', o.orderId, (approving ? 'Đơn đã được duyệt: ' : 'Đơn bị hủy: ') + _crmOrderSummary_(o) + (note ? ' — ' + note : ''), who, 'crmorder');
      } catch (eH) { handoff = { error: String(eH && eH.message || eH) }; }
      // Ai đổi trạng thái đơn cũng BÁO mọi người liên quan (Duyên chốt 1/12: "bất cứ ai tác động vào đơn hàng"). Người tạo đã được báo riêng khi Duyệt/Hủy (ở trên) → bỏ khỏi lượt này để không báo 2 lần. Lỗi thông báo không chặn.
      try {
        if (String(o.note || '').indexOf('[TEST') !== 0) {
          var creatorL = String(o.createdBy || '').toLowerCase(), rel = _crmRelatedUsers_([o]).filter(function (u) { return !((approving || to === 'Hủy') && u.toLowerCase() === creatorL); });
          _crmOrderNotify_(rel, fromName, 'crmorder_status', o.orderId, '', '🔄 ' + fromName + ' chuyển đơn ' + _crmOrderSummary_(o) + ' sang "' + to + '"' + (note ? ' — ' + note : ''), who);
        }
      } catch (eN) {}
      return jsonOut_({ ok: true, unchanged: false, handoff: handoff, handoffs: _crmHandoffOf_(id), pointsRefunded: refunded, pointsRevokePending: pending, stock: stock, order: o });
    });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi doi trang thai don CRM: ' + (err && err.message || err) }); }
}
// Điểm của đơn Hủy/Hoàn (để màn Đơn CRM hiện rõ "đã tích X điểm — sẽ trừ khi chốt tháng" / "đã trừ"): đọc sổ điểm 1 LẦN cho cả trang trả về,
// chỉ gắn cho đơn Hủy/Hoàn. Lỗi đọc sổ chỉ bỏ phần thông tin này, KHÔNG làm hỏng danh sách đơn.
// ── SỬA ĐƠN CRM (Duyên chốt 1/12) ───────────────────────────────────────────────────────────────────────────────
// Trưởng team/trưởng phòng/admin SỬA đơn (thêm/bớt sản phẩm, thêm/bớt sale, địa chỉ, giảm giá, ship…). Sửa là ÁP DỤNG NGAY và ghi vào sổ 'Sửa đơn CRM'
// (ảnh chụp TRƯỚC/SAU) + THÔNG BÁO cho mọi người liên quan (người tạo đơn, sale/NV chăm sóc/marketer trước & sau khi sửa, trưởng team của họ).
// Người liên quan bấm thông báo → "Không đồng ý" → sổ chuyển 'disputed' → CẤP CAO HƠN người sửa (admin; trưởng phòng trong phạm vi) QUYẾT: giữ thay đổi hoặc HOÀN LẠI (áp ảnh chụp TRƯỚC).
// Chỉ sửa khi đơn ở Mới / Đã xác nhận / Đang giao (Đã giao/Hủy/Hoàn đã chốt tiền/kho). Không đổi được SĐT khách (điểm/kho/sổ điểm gắn theo SĐT).
// Sửa sản phẩm khi đã trừ kho: trả kho theo đơn cũ rồi trừ lại theo đơn mới. Điểm tích của đơn được tính lại theo tổng mới; điểm ĐÃ DÙNG giữ nguyên (tổng mới không được thấp hơn số tiền giảm bằng điểm).
var SH_CRM_EDIT_ = 'Sửa đơn CRM';
var CRM_EDIT_HEADERS_ = ['editId', 'orderId', 'createdAt', 'byUser', 'byName', 'byBase', 'summary', 'note', 'before', 'after', 'status', 'related', 'responses', 'decidedBy', 'decidedAt', 'decideNote', 'earnBefore', 'earnAfter'];
var CRM_EDIT_ORDER_STATUSES_ = ['Mới', 'Đã xác nhận', 'Đang giao'];
var CRM_EDIT_RANK_ = { admin: 3, manager: 2, leader: 1 };
var CRM_EDIT_KEYS_ = ['source', 'warehouse', 'saleName', 'packerName', 'careName', 'marketer', 'tags', 'custName', 'gender', 'email', 'birthday', 'recvName', 'recvPhone', 'province', 'district', 'ward', 'address',
  'expectedDate', 'carrier', 'shipCode', 'items', 'discType', 'discValue', 'freeShip', 'shipFee', 'surcharge', 'paid', 'dimL', 'dimW', 'dimH', 'shipOnlyIfReturn', 'note', 'printNote'];
var CRM_EDIT_LABELS_ = { saleName: 'Sale', careName: 'NV chăm sóc', marketer: 'Marketer', tags: 'Thẻ', packerName: 'Người đóng gói', custName: 'Tên khách', gender: 'Giới tính', email: 'Email', birthday: 'Ngày sinh',
  recvName: 'Người nhận', recvPhone: 'SĐT nhận', province: 'Tỉnh/TP', district: 'Quận/Huyện', ward: 'Phường/Xã', address: 'Địa chỉ', expectedDate: 'Ngày giao dự kiến', carrier: 'Đơn vị vận chuyển', shipCode: 'Mã vận đơn',
  source: 'Nguồn', warehouse: 'Kho', dims: 'Kích thước kiện', note: 'Ghi chú', printNote: 'Ghi chú in', shipFee: 'Phí ship', surcharge: 'Phụ thu', orderDiscount: 'Giảm giá đơn', paid: 'Đã chuyển khoản' };
function _crmEditRank_(user) { return CRM_EDIT_RANK_[_roleBase_(user.role)] || 0; }
function _crmFmtMoney_(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; }
// Ảnh chụp các trường SỬA ĐƯỢC của 1 đơn (đủ để áp lại bằng _crmOrderNormalize_ khi HOÀN LẠI).
function _crmEditSnap_(o) {
  var s = {}, dm = String(o.dims || '').split('x');
  ['source', 'warehouse', 'saleName', 'packerName', 'careName', 'marketer', 'tags', 'custName', 'gender', 'email', 'birthday', 'recvName', 'recvPhone', 'province', 'district', 'ward', 'address', 'expectedDate', 'carrier', 'shipCode', 'note', 'printNote'].forEach(function (k) { s[k] = String(o[k] == null ? '' : o[k]); });
  s.items = (o.items || []).map(function (it) { return { code: it.code, name: it.name, qty: it.qty, price: it.price, discType: it.discType, discValue: it.discValue, taxPct: it.taxPct, note: it.note }; });
  s.discType = 'amt'; s.discValue = Number(o.orderDiscount) || 0; s.shipFee = Number(o.shipFee) || 0; s.surcharge = Number(o.surcharge) || 0; s.paid = Number(o.paid) || 0;
  s.dimL = dm[0] || 0; s.dimW = dm[1] || 0; s.dimH = dm[2] || 0; s.shipOnlyIfReturn = !!o.shipOnlyIfReturn;
  return s;
}
function _crmEditRaw_(o, override) {
  var raw = _crmEditSnap_(o); raw.phone = o.phone;
  override = override || {};
  CRM_EDIT_KEYS_.forEach(function (k) { if (override.hasOwnProperty(k)) raw[k] = override[k]; });
  return raw;
}
function _crmEditSig_(it) { return [it.code || '', it.name || '', it.qty, it.price, it.discType, it.discValue].join('|'); }
function _crmEditLabel_(it) { return String(it.name || it.code || '?') + ' ×' + it.qty; }
// Mô tả NGẮN thay đổi giữa đơn cũ và mới + cờ itemsChanged/changed.
function _crmEditDiff_(o, n) {
  var parts = [], oldMap = {}, newMap = {};
  (o.items || []).forEach(function (it) { var k = it.code || it.name; (oldMap[k] = oldMap[k] || []).push(it); });
  (n.items || []).forEach(function (it) { var k = it.code || it.name; (newMap[k] = newMap[k] || []).push(it); });
  var add = [], del = [], mod = [];
  Object.keys(newMap).forEach(function (k) {
    if (!oldMap[k]) { newMap[k].forEach(function (it) { add.push(_crmEditLabel_(it)); }); return; }
    var a = oldMap[k].map(_crmEditSig_).join(';'), b = newMap[k].map(_crmEditSig_).join(';');
    if (a !== b) { var x = oldMap[k][0], y = newMap[k][0]; mod.push(String(y.name || y.code) + ' (' + (x.qty !== y.qty ? 'SL ' + x.qty + '→' + y.qty : '') + (x.qty !== y.qty && x.price !== y.price ? ', ' : '') + (x.price !== y.price ? 'giá ' + _crmFmtMoney_(x.price) + '→' + _crmFmtMoney_(y.price) : (x.qty === y.qty ? 'chiết khấu/ghi chú' : '')) + ')'); }
  });
  Object.keys(oldMap).forEach(function (k) { if (!newMap[k]) oldMap[k].forEach(function (it) { del.push(_crmEditLabel_(it)); }); });
  if (add.length) parts.push('Thêm SP: ' + add.join(', '));
  if (del.length) parts.push('Bỏ SP: ' + del.join(', '));
  if (mod.length) parts.push('Sửa SP: ' + mod.join('; '));
  var itemsChanged = !!(add.length || del.length || mod.length);
  Object.keys(CRM_EDIT_LABELS_).forEach(function (k) {
    var a = o[k], b = n[k];
    if (['shipFee', 'surcharge', 'orderDiscount', 'paid'].indexOf(k) >= 0) { if ((Number(a) || 0) !== (Number(b) || 0)) parts.push(CRM_EDIT_LABELS_[k] + ': ' + _crmFmtMoney_(a) + ' → ' + _crmFmtMoney_(b)); return; }
    a = String(a == null ? '' : a); b = String(b == null ? '' : b);
    if (a !== b) parts.push(CRM_EDIT_LABELS_[k] + ': ' + (a || '(trống)') + ' → ' + (b || '(trống)'));
  });
  if (!!o.shipOnlyIfReturn !== !!n.shipOnlyIfReturn) parts.push('Chỉ thu phí nếu hoàn: ' + (n.shipOnlyIfReturn ? 'Có' : 'Không'));
  if (parts.length && Math.round(Number(o.total) || 0) !== Math.round(Number(n.total) || 0)) parts.push('Tổng đơn: ' + _crmFmtMoney_(o.total) + ' → ' + _crmFmtMoney_(n.total));
  return { text: parts.join(' · ').slice(0, 900), itemsChanged: itemsChanged, changed: parts.length > 0 };
}
// Tích điểm của đơn tính lại theo tổng mới (sửa tại chỗ dòng 'earn|crm|<mã đơn>'; chưa có dòng thì tích mới). Đơn đã bị thu hồi điểm (refund) / đơn thử [TEST] → bỏ qua.
function _loyaltyCrmEarnResync_(o, who) {
  var ph = normPhone_(String(o && o.phone || '')); if (!ph || String(o.note || '').indexOf('[TEST') === 0) return { skipped: true, before: 0, after: 0 };
  var sh = getSheet_(SH_LOYALTY_, LOYALTY_HEADERS_), last = sh.getLastRow(), oid = 'crm|' + o.orderId, ek = 'earn|' + oid, rk = 'refund|' + oid;
  var ki = LOYALTY_HEADERS_.indexOf('key'), pi = LOYALTY_HEADERS_.indexOf('points'), ai = LOYALTY_HEADERS_.indexOf('amount'), ni = LOYALTY_HEADERS_.indexOf('note');
  var rowN = 0, oldP = 0, refunded = false;
  if (last >= 2) { var v = sh.getRange(2, 1, last - 1, LOYALTY_HEADERS_.length).getValues(); for (var i = 0; i < v.length; i++) { var k = String(v[i][ki]); if (k === ek) { rowN = i + 2; oldP = Number(v[i][pi]) || 0; } if (k === rk) refunded = true; } }
  if (refunded) return { skipped: true, before: oldP, after: oldP };
  var base = _loyaltyCrmBase_(o), np = _loyaltyEarnPoints_(base, _loyaltyCfg_());
  if (!rowN) { if (np <= 0) return { before: 0, after: 0 }; var r = _loyaltyCrmEarn_(o, who, o.createdAt); return { before: 0, after: r.points }; }
  if (np === oldP) return { before: oldP, after: oldP };
  sh.getRange(rowN, pi + 1, 1, 1).setValues([[np]]); sh.getRange(rowN, ai + 1, 1, 1).setValues([[base]]);
  sh.getRange(rowN, ni + 1, 1, 1).setValues([['Don CRM ' + o.orderId + ' (sua don: ' + oldP + '→' + np + ' diem)']]);
  return { before: oldP, after: np, changed: true };
}
// LÕI áp dụng sửa (gọi TRONG _khoWithLock_): chuẩn hoá → kiểm → kho → ghi đơn → điểm tích. Trả {error,code} | {unchanged:true} | {order, diff, stock, earn}.
function _crmEditCore_(o, idx, override, who) {
  var n = _crmOrderNormalize_(_crmEditRaw_(o, override)); if (n.error) return { error: n.error };
  var nw = n.order;
  CRM_ORDER_HEADERS_.forEach(function (h) { if (!nw.hasOwnProperty(h)) nw[h] = o[h]; });
  nw.pointsUsed = Number(o.pointsUsed) || 0; nw.pointsDiscount = Number(o.pointsDiscount) || 0;
  if (nw.pointsDiscount > 0) {
    if (nw.total < nw.pointsDiscount) return { error: 'Tong don moi (' + nw.total + 'd) nho hon so tien da giam bang diem (' + nw.pointsDiscount + 'd). Khong sua duoc — huy don hoac giu tong don toi thieu ' + nw.pointsDiscount + 'd.', code: 'POINTS' };
    nw.total = nw.total - nw.pointsDiscount; nw.due = Math.max(0, nw.total - nw.paid);
  }
  var eOv = _crmOverpaidErr_(nw); if (eOv) return { error: eOv, code: 'OVERPAID' };
  var diff = _crmEditDiff_(o, nw); if (!diff.changed) return { unchanged: true };
  var stock = { status: 'none' }, deducted = ['Đã xác nhận', 'Đang giao'].indexOf(String(o.status)) >= 0;
  if (diff.itemsChanged && deducted) {
    _crmStockReverse_(o, 'Sua don', who);
    try { stock = _crmStockApply_(nw, who); }
    catch (eS) { try { _crmStockApply_(o, who); } catch (eS2) {} return { error: 'Loi kho khi sua don (da giu nguyen don cu): ' + (eS && eS.message || eS) }; }
  }
  try {
    var row = CRM_ORDER_HEADERS_.map(function (h) { return h === 'items' ? JSON.stringify(nw.items) : (h === 'shipOnlyIfReturn' ? (nw.shipOnlyIfReturn ? 'Có' : '') : (nw[h] == null ? '' : nw[h])); });
    var sh = getSheet_(SH_CRM_ORDER_, CRM_ORDER_HEADERS_), rng = sh.getRange(idx + 2, 1, 1, row.length);
    if (rng.setNumberFormat) rng.setNumberFormat('@');
    rng.setValues([row]);
  } catch (eW) {   // ghi đơn lỗi → trả kho về đúng đơn cũ
    if (diff.itemsChanged && deducted) { try { _crmStockReverse_(nw, 'Sua don loi', who); _crmStockApply_(o, who); } catch (eR) {} }
    throw eW;
  }
  var earn = { before: 0, after: 0 };
  try { earn = _loyaltyCrmEarnResync_(nw, who); } catch (eE) { earn = { before: 0, after: 0, error: String(eE && eE.message || eE) }; }
  return { order: nw, diff: diff, stock: stock, earn: earn };
}
function _crmEditCanEdit_(user, o) {
  var base = _roleBase_(user.role);
  if (base === 'admin') return true;
  if (base === 'leader' || base === 'manager') { try { return _crmCanSee_(_crmScopeFor_(user), o); } catch (e) { return false; } }
  return false;   // sale/CS/CEO(viewer): không sửa đơn
}
// Người LIÊN QUAN tới đơn (username thường): người tạo + người ứng với tên Sale/NV chăm sóc/Marketer (trước và sau khi sửa) + trưởng team của họ.
function _crmRelatedUsers_(orders) {
  var users = _crmUsers_(), names = {}, out = {}, order = [];
  var normN = function (n) { return _normTxt_(String(n || '')); };
  var addU = function (u) { var k = String(u.username).toLowerCase(); if (!out[k]) { out[k] = 1; order.push(k); } };
  var hasAlias = function (u, k) { return [u.name, u.username].concat(u.names || []).some(function (x) { return normN(x) === k; }); };
  orders.forEach(function (o) {
    ['saleName', 'careName', 'marketer'].forEach(function (f) { String(o && o[f] || '').split(',').forEach(function (n) { n = n.trim(); if (n) names[normN(n)] = 1; }); });
    var cu = String(o && o.createdBy || '').toLowerCase(); if (cu) users.forEach(function (u) { if (String(u.username).toLowerCase() === cu) addU(u); });
  });
  Object.keys(names).forEach(function (k) { users.forEach(function (u) { if (hasAlias(u, k)) addU(u); }); });
  try {
    readTeams_(getCrmSS_().getSheetByName(SH_TEAM)).forEach(function (t) {
      var mem = (t.members || []).concat(t.leader ? [t.leader] : []);
      if (t.leader && mem.some(function (m) { return names[normN(m)]; })) users.forEach(function (u) { if (hasAlias(u, normN(t.leader))) addU(u); });
    });
  } catch (eT) {}
  return order;
}
function _crmOrderNotify_(usernames, fromName, kind, orderId, editId, text, skipUser) {
  try {
    var seen = {}, tos = [];
    (usernames || []).forEach(function (u) { u = String(u || '').trim(); var k = u.toLowerCase(); if (u && !seen[k] && k !== String(skipUser || '').toLowerCase()) { seen[k] = 1; tos.push(u); } });
    if (!tos.length) return 0;
    var sh = getSheet_(SH_NOTIF, NOTIF_HEADERS), now = new Date().toISOString(), snip = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    var rows = tos.map(function (to, i) { return ['nt_' + Date.now() + '_' + i + '_' + Math.floor(Math.random() * 1000), to, fromName || 'He thong', kind, 'crmorder', String(orderId), String(editId || ''), snip, now, '']; });
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, NOTIF_HEADERS.length).setValues(rows);
    return rows.length;
  } catch (e) { return 0; }   // thông báo hỏng không được làm hỏng việc sửa/đổi trạng thái đơn
}
function _crmEditReadAll_() {
  var sh = getCrmSS_().getSheetByName(SH_CRM_EDIT_), last = sh ? sh.getLastRow() : 0;   // chỉ ĐỌC: không tạo sheet khi chưa ai sửa đơn
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, CRM_EDIT_HEADERS_.length).getValues().map(function (r, i) {
    var e = { row: i + 2 }; CRM_EDIT_HEADERS_.forEach(function (h, j) { e[h] = r[j]; });
    e.createdAt = Number(e.createdAt) || 0; e.decidedAt = Number(e.decidedAt) || 0; e.earnBefore = Number(e.earnBefore) || 0; e.earnAfter = Number(e.earnAfter) || 0;
    try { e.responses = JSON.parse(String(e.responses || '[]')); } catch (x) { e.responses = []; }
    e.related = String(e.related || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    return e;
  });
}
function _crmEditWrite_(e) {
  var sh = getSheet_(SH_CRM_EDIT_, CRM_EDIT_HEADERS_), row = CRM_EDIT_HEADERS_.map(function (h) { return h === 'responses' ? JSON.stringify(e.responses || []) : (h === 'related' ? (e.related || []).join(',') : (e[h] == null ? '' : e[h])); });
  var rng = sh.getRange(e.row || (sh.getLastRow() + 1), 1, 1, row.length);
  if (rng.setNumberFormat) rng.setNumberFormat('@');
  rng.setValues([row]);
}
// Ai được QUYẾT khi có người phản đối: cấp CAO HƠN người sửa (admin > trưởng phòng > trưởng team); admin khác cũng quyết được đơn do admin sửa. Trưởng phòng chỉ quyết đơn trong phạm vi.
function _crmEditCanDecide_(user, e, o) {
  var ur = _crmEditRank_(user), er = Number(CRM_EDIT_RANK_[String(e.byBase)]) || 0, me = String(user.username || user.name || '').toLowerCase();
  if (!ur || me === String(e.byUser).toLowerCase()) return false;
  if (!(ur > er || (ur === 3 && er === 3))) return false;
  if (ur === 3) return true;
  try { return _crmCanSee_(_crmScopeFor_(user), o); } catch (x) { return false; }
}
function _crmEditDeciders_(e, o) { return _crmUsers_().filter(function (u) { return _crmEditCanDecide_(u, e, o); }).map(function (u) { return String(u.username); }); }
function _crmEditView_(e, user, o) {
  var me = String(user.username || user.name || '').toLowerCase(), mine = null;
  e.responses.forEach(function (r) { if (String(r.user).toLowerCase() === me) mine = r; });
  return { editId: e.editId, orderId: e.orderId, createdAt: e.createdAt, byUser: e.byUser, byName: e.byName, summary: e.summary, note: e.note, status: e.status, responses: e.responses,
    decidedBy: e.decidedBy, decidedAt: e.decidedAt, decideNote: e.decideNote, earnBefore: e.earnBefore, earnAfter: e.earnAfter,
    canRespond: (e.status === 'applied' || e.status === 'disputed') && me !== String(e.byUser).toLowerCase() && e.related.map(function (x) { return x.toLowerCase(); }).indexOf(me) >= 0,
    canDecide: e.status === 'disputed' && _crmEditCanDecide_(user, e, o), myResponse: mine };
}
function _crmFindOrder_(id) {
  var all = _crmReadAll_();
  for (var i = 0; i < all.length; i++) if (String(all[i].orderId) === id) return { idx: i, o: all[i] };
  return null;
}
// POST crmOrderEdit {token, orderId, order:{các trường cần sửa}, note?}: sửa + ghi sổ + thông báo người liên quan.
function crmOrderEditDoPost_(d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    var roErr = _crmReadOnlyErr_(a); if (roErr) return roErr;
    var id = _crmStr_(d && d.orderId, 40), note = _crmStr_(d && d.note, 300), ov = (d && d.order) || {};
    if (!id) return jsonOut_({ ok: false, error: 'Thieu ma don.' });
    return _khoWithLock_(function () {
      var f = _crmFindOrder_(id); if (!f) return jsonOut_({ ok: false, error: 'Khong tim thay don ' + id + '.' });
      var o = f.o, who = String(a.user.username || a.user.name || ''), whoName = String(a.user.name || who);
      if (!_crmEditCanEdit_(a.user, o)) return jsonOut_({ ok: false, code: 'FORBIDDEN', error: 'Chi admin, truong phong hoac truong nhom (trong pham vi cua ho) moi duoc sua don.' });
      if (CRM_EDIT_ORDER_STATUSES_.indexOf(String(o.status || 'Mới')) < 0) return jsonOut_({ ok: false, error: 'Don dang o trang thai "' + o.status + '" — chi sua duoc khi don o Moi / Da xac nhan / Dang giao.' });
      if (ov.phone != null && String(ov.phone).trim() !== '' && normPhone_(String(ov.phone)) !== o.phone) return jsonOut_({ ok: false, error: 'Khong doi duoc SDT khach cua don da tao (diem/kho gan theo SDT). Huy don va len don moi neu nham khach.' });
      var before = _crmEditSnap_(o), beforeOrder = JSON.parse(JSON.stringify(o));
      var r = _crmEditCore_(o, f.idx, ov, who); if (r.error) return jsonOut_({ ok: false, error: r.error, code: r.code });
      if (r.unchanged) return jsonOut_({ ok: true, unchanged: true, order: o });
      var now = Date.now(), related = _crmRelatedUsers_([beforeOrder, r.order]).filter(function (u) { return u.toLowerCase() !== who.toLowerCase(); });
      var e = { editId: 'ed_' + now + '_' + Math.floor(Math.random() * 1000), orderId: id, createdAt: now, byUser: who, byName: whoName, byBase: _roleBase_(a.user.role), summary: r.diff.text, note: note,
        before: JSON.stringify(before), after: JSON.stringify(_crmEditSnap_(r.order)), status: 'applied', related: related, responses: [], decidedBy: '', decidedAt: '', decideNote: '', earnBefore: r.earn.before || 0, earnAfter: r.earn.after || 0 };
      _crmEditWrite_(e);
      var notified = String(r.order.note || '').indexOf('[TEST') === 0 ? 0 : _crmOrderNotify_(related, whoName, 'crmorder_edit', id, e.editId, '✏️ ' + whoName + ' sửa đơn ' + _crmOrderSummary_(r.order) + ': ' + r.diff.text, who);
      return jsonOut_({ ok: true, unchanged: false, order: r.order, edit: { editId: e.editId, summary: e.summary, status: e.status, related: related.length }, notified: notified, stock: r.stock, pointsEarn: r.earn });
    });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi sua don CRM: ' + (err && err.message || err) }); }
}
// POST crmOrderEditRespond {token, editId, decision:'agree'|'disagree', note?}: người LIÊN QUAN (không phải người sửa) đồng ý / không đồng ý. Có phản đối → 'disputed' + báo cấp cao hơn.
function crmOrderEditRespondDoPost_(d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    var roErr = _crmReadOnlyErr_(a); if (roErr) return roErr;
    var eid = _crmStr_(d && d.editId, 60), dec = String(d && d.decision || ''), note = _crmStr_(d && d.note, 300);
    if (!eid) return jsonOut_({ ok: false, error: 'Thieu ma sua don.' });
    if (dec !== 'agree' && dec !== 'disagree') return jsonOut_({ ok: false, error: 'Chon dong y hoac khong dong y.' });
    if (dec === 'disagree' && !note) return jsonOut_({ ok: false, error: 'Khong dong y thi phai ghi ly do.' });
    return _khoWithLock_(function () {
      var e = _crmEditReadAll_().filter(function (x) { return x.editId === eid; })[0]; if (!e) return jsonOut_({ ok: false, error: 'Khong tim thay lan sua don nay.' });
      var me = String(a.user.username || a.user.name || ''), meL = me.toLowerCase(), meName = String(a.user.name || me);
      if (e.status !== 'applied' && e.status !== 'disputed') return jsonOut_({ ok: false, error: 'Thay doi nay da duoc cap tren quyet (' + e.status + '), khong phan hoi them duoc.' });
      if (meL === String(e.byUser).toLowerCase()) return jsonOut_({ ok: false, error: 'Ban la nguoi sua don nay.' });
      if (e.related.map(function (x) { return x.toLowerCase(); }).indexOf(meL) < 0) return jsonOut_({ ok: false, code: 'FORBIDDEN', error: 'Chi nguoi lien quan toi don moi phan hoi duoc thay doi nay.' });
      var prev = null; e.responses = e.responses.filter(function (r) { if (String(r.user).toLowerCase() === meL) { prev = r; return false; } return true; });
      var f = _crmFindOrder_(e.orderId), o = f ? f.o : { orderId: e.orderId };
      if (prev && prev.decision === dec && String(prev.note || '') === note) { e.responses.push(prev); return jsonOut_({ ok: true, unchanged: true, edit: _crmEditView_(e, a.user, o) }); }
      e.responses.push({ user: me, name: meName, decision: dec, note: note, at: Date.now() });
      e.status = e.responses.some(function (r) { return r.decision === 'disagree'; }) ? 'disputed' : 'applied';
      _crmEditWrite_(e);
      var notified = 0;
      if (dec === 'disagree') {
        var deciders = f ? _crmEditDeciders_(e, o) : [];
        notified = _crmOrderNotify_(deciders.concat([e.byUser]), meName, 'crmorder_dispute', e.orderId, e.editId, '🚫 ' + meName + ' KHÔNG ĐỒNG Ý thay đổi đơn ' + _crmOrderSummary_(o) + ' của ' + e.byName + ' — lý do: ' + note + ' (chờ cấp trên quyết)', me);
      }
      return jsonOut_({ ok: true, unchanged: false, notified: notified, edit: _crmEditView_(e, a.user, o) });
    });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi phan hoi sua don: ' + (err && err.message || err) }); }
}
// POST crmOrderEditDecide {token, editId, decision:'keep'|'revert', note?}: CẤP CAO HƠN quyết khi có người phản đối. revert = áp lại ảnh chụp TRƯỚC (kho + điểm tích tính lại như một lần sửa).
function crmOrderEditDecideDoPost_(d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    var roErr = _crmReadOnlyErr_(a); if (roErr) return roErr;
    var eid = _crmStr_(d && d.editId, 60), dec = String(d && d.decision || ''), note = _crmStr_(d && d.note, 300);
    if (!eid) return jsonOut_({ ok: false, error: 'Thieu ma sua don.' });
    if (dec !== 'keep' && dec !== 'revert') return jsonOut_({ ok: false, error: 'Chon giu thay doi hoac hoan lai.' });
    if (dec === 'revert' && !note) return jsonOut_({ ok: false, error: 'Hoan lai thay doi thi phai ghi ly do.' });
    return _khoWithLock_(function () {
      var all = _crmEditReadAll_(), e = all.filter(function (x) { return x.editId === eid; })[0]; if (!e) return jsonOut_({ ok: false, error: 'Khong tim thay lan sua don nay.' });
      var f = _crmFindOrder_(e.orderId); if (!f) return jsonOut_({ ok: false, error: 'Khong tim thay don ' + e.orderId + '.' });
      var o = f.o, me = String(a.user.username || a.user.name || ''), meName = String(a.user.name || me);
      if (e.status !== 'disputed') return jsonOut_({ ok: false, error: e.status === 'applied' ? 'Chua ai phan doi thay doi nay — khong can quyet.' : 'Thay doi nay da duoc quyet (' + e.status + ').' });
      if (!_crmEditCanDecide_(a.user, e, o)) return jsonOut_({ ok: false, code: 'FORBIDDEN', error: 'Chi cap cao hon nguoi sua (admin, truong phong trong pham vi) moi quyet duoc.' });
      var res = { stock: null, earn: null }, newStatus = 'upheld';
      if (dec === 'revert') {
        if (CRM_EDIT_ORDER_STATUSES_.indexOf(String(o.status || 'Mới')) < 0) return jsonOut_({ ok: false, error: 'Don da sang "' + o.status + '" — khong hoan lai tu dong duoc, xu ly tay.' });
        // theo THỨ TỰ DÒNG (luôn tăng), không theo giờ: 2 lần sửa cùng mili-giây vẫn phân biệt được
        if (all.some(function (x) { return x.orderId === e.orderId && x.row > e.row && x.status !== 'reverted'; })) return jsonOut_({ ok: false, error: 'Don da duoc sua tiep sau thay doi nay — khong hoan lai tu dong duoc, hoan lai lan sua moi nhat truoc.' });
        var snap; try { snap = JSON.parse(String(e.before || '{}')); } catch (x) { return jsonOut_({ ok: false, error: 'Anh chup truoc khi sua bi hong.' }); }
        var r = _crmEditCore_(o, f.idx, snap, me); if (r.error) return jsonOut_({ ok: false, error: 'Khong hoan lai duoc: ' + r.error, code: r.code });
        if (!r.unchanged) { res.stock = r.stock; res.earn = r.earn; o = r.order; }
        newStatus = 'reverted';
      }
      e.status = newStatus; e.decidedBy = me; e.decidedAt = Date.now(); e.decideNote = note; _crmEditWrite_(e);
      var tos = e.related.concat([e.byUser]).concat(e.responses.map(function (r) { return r.user; }));
      var notified = _crmOrderNotify_(tos, meName, 'crmorder_decide', e.orderId, e.editId, (newStatus === 'reverted' ? '↩️ ' + meName + ' HOÀN LẠI thay đổi đơn ' : '✅ ' + meName + ' GIỮ thay đổi đơn ') + _crmOrderSummary_(o) + (note ? ' — ' + note : ''), me);
      return jsonOut_({ ok: true, status: newStatus, order: o, notified: notified, stock: res.stock, pointsEarn: res.earn, edit: _crmEditView_(e, a.user, o) });
    });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi quyet sua don: ' + (err && err.message || err) }); }
}
// GET crmOrderEdits {token, orderId}: lịch sử sửa của 1 đơn (mới → cũ) + quyền của người đang xem (canRespond / canDecide). Chỉ người XEM ĐƯỢC đơn (hoặc người liên quan) mới đọc.
function crmOrderEditsDoGet_(p) {
  try {
    var a = _khoAuth_(p); if (a.err) return a.err;
    var id = _crmStr_(p && p.orderId, 40); if (!id) return jsonOut_({ ok: false, error: 'Thieu ma don.' });
    var f = _crmFindOrder_(id); if (!f) return jsonOut_({ ok: false, error: 'Khong tim thay don ' + id + '.' });
    var me = String(a.user.username || a.user.name || '').toLowerCase(), list = _crmEditReadAll_().filter(function (x) { return x.orderId === id; });
    var related = list.some(function (x) { return x.related.map(function (y) { return y.toLowerCase(); }).indexOf(me) >= 0 || String(x.byUser).toLowerCase() === me; });
    if (!related && !_crmCanSee_(_crmScopeFor_(a.user), f.o)) return jsonOut_({ ok: false, code: 'FORBIDDEN', error: 'Ban khong xem duoc don nay.' });
    list.sort(function (x, y) { return (y.createdAt - x.createdAt) || (y.row - x.row); });
    return jsonOut_({ ok: true, orderId: id, canEdit: _crmEditCanEdit_(a.user, f.o) && CRM_EDIT_ORDER_STATUSES_.indexOf(String(f.o.status || 'Mới')) >= 0 && _roleBase_(a.user.role) !== 'viewer', edits: list.map(function (e) { return _crmEditView_(e, a.user, f.o); }) });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi doc lich su sua don: ' + (err && err.message || err) }); }
}
function _crmAttachPointsInfo_(rows) {
  try {
    var want = {}, any = false;
    rows.forEach(function (o) { var s = String(o.status); if (s === 'Hủy' || s === 'Hoàn') { want['crm|' + o.orderId] = 1; any = true; } });
    if (!any) return;
    var sh = getSheet_(SH_LOYALTY_, LOYALTY_HEADERS_), last = sh.getLastRow(), earn = {}, ref = {};
    if (last >= 2) {
      var ki = LOYALTY_HEADERS_.indexOf('key'), pi = LOYALTY_HEADERS_.indexOf('points');
      sh.getRange(2, 1, last - 1, LOYALTY_HEADERS_.length).getValues().forEach(function (r) {
        var k = String(r[ki] || ''), pts = Math.max(0, Math.floor(Number(r[pi]) || 0));
        if (k.indexOf('earn|') === 0) earn[k.slice(5)] = pts; else if (k.indexOf('refund|') === 0) ref[k.slice(7)] = pts;
      });
    }
    rows.forEach(function (o) {
      var oid = 'crm|' + o.orderId, e = earn[oid] || 0; if (!want[oid] || !e) return;
      o.pointsEarned = e;
      if (Object.prototype.hasOwnProperty.call(ref, oid)) { o.pointsRevoked = ref[oid]; o.pointsRevokePending = 0; } else { o.pointsRevokePending = e; }
    });
  } catch (e) {}
}
function crmOrderDoGet_(action, p) {
  if (action === 'crmBriefs') return crmBriefDoGet_(p);
  if (action === 'crmOrderFlow') return crmOrderFlowDoGet_(p);
  if (action === 'crmOrderEdits') return crmOrderEditsDoGet_(p);
  try {
    var a = _khoAuth_(p); if (a.err) return a.err;
    var sc = _crmScopeFor_(a.user), ph = p && p.phone ? normPhone_(String(p.phone)) : '';
    var from = _crmStr_(p && p.from, 10), to = _crmStr_(p && p.to, 10), limit = Math.max(1, Math.min(500, parseInt(p && p.limit, 10) || 100));
    var only = _crmStr_(p && p.status, 30);   // lọc theo trạng thái (vd 'Mới' = đơn chờ duyệt)
    var users = _crmUsers_(), approvers = _crmApprovers_(users), isAp = _crmIsApprover_(a.user, approvers), hand = _crmHandoffRead_(), mine = _crmHandoffMine_(a.user, hand);
    var rows = _crmReadAll_().filter(function (o) {
      if (!isAp && !mine[o.orderId] && !_crmCanSee_(sc, o)) return false;
      if (ph && o.phone !== ph) return false;
      if (only && String(o.status || 'Mới') !== only) return false;
      var ymd = o.createdAt ? _vnYmd_(new Date(Number(o.createdAt))) : '';
      if (from && ymd < from) return false; if (to && ymd > to) return false;
      return true;
    });
    if (p && String(p.khoWait) === '1') {   // màn "Chờ kho": chỉ đơn còn dòng điều phối 'dang_xu_ly' mà người này xử lý được (admin: tất cả)
      var kwMap = {}, kwOk = {}, kwAdmin = _roleBase_(a.user.role) === 'admin'; readKho_().forEach(function (k) { kwMap[k.id] = k; });
      _crmKhoAssignRead_().forEach(function (r) { if (r.status === 'dang_xu_ly' && (kwAdmin || _khoLevel_(a.user, kwMap[r.khoId]))) kwOk[r.orderId] = 1; });
      rows = rows.filter(function (o) { return kwOk[o.orderId] && String(o.status) !== 'Hủy' && String(o.status) !== 'Hoàn'; });
    }
    rows.sort(function (x, y) { return (Number(y.createdAt) || 0) - (Number(x.createdAt) || 0); });
    var page = rows.slice(0, limit); _crmAttachPointsInfo_(page);
    page.forEach(function (o) { o.handoffs = _crmHandoffOf_(o.orderId, hand); });
    var khoAs = _crmKhoAssignRead_(), khoAll = khoAs.length ? readKho_() : [], khoBy = {}; khoAll.forEach(function (k) { khoBy[k.id] = k; });
    page.forEach(function (o) {   // Kho xuất hàng của đơn Online + người này có chuyển kho được không (nhân sự kho đang giữ / admin)
      var cur = khoAs.filter(function (r) { return r.orderId === o.orderId && (r.status === 'dang_xu_ly' || r.status === 'da_xuat'); });
      if (!cur.length || String(o.status) === 'Hủy' || String(o.status) === 'Hoàn') return;   // đơn đã hủy/hoàn: kho đã được trả, không còn gì để chuyển
      o.khoAssign = cur.map(function (r) { return { khoId: r.khoId, khoName: r.khoName, lines: r.lines, note: r.note, done: r.status === 'da_xuat', can: r.status === 'dang_xu_ly' && (_roleBase_(a.user.role) === 'admin' || !!_khoLevel_(a.user, khoBy[r.khoId])) }; });
    });
    var res = { ok: true, scope: isAp ? 'all' : sc.level, total: rows.length, orders: page, approver: isAp, approvers: _crmNames_(approvers), flow: _crmFlow_() };
    if (khoAs.length) res.khoOnline = khoAll.filter(function (k) { return k.active && k.group === 'online'; }).map(function (k) { return { id: k.id, name: k.name }; });
    if (isAp) {
      var sd = readSaleDepts_();
      res.depts = readDeptList_().map(function (x) { return { key: x.key, label: x.label, count: _kenhDeptUsers_(x.key, users, sd).length }; });
      res.people = users.map(function (u) { return { username: u.username, name: u.name || u.username }; });
      if (_roleBase_(a.user.role) === 'admin') res.approverUsers = approvers.map(function (u) { return u.username; });
    }
    return jsonOut_(res);
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi doc don CRM: ' + (err && err.message || err) }); }
}

// ═══════════════════════════════════════════════════════════════
//  ĐỀ XUẤT SỬA MỤC VIẾT TẮT / MẪU TIN → ADMIN DUYỆT CHO CẢ TEAM (Duyên yêu cầu 2026-11-17)
//  Bản sửa NỘI BỘ (cá nhân hoá) vẫn ở riêng từng máy (app Android). Muốn cả team dùng: bấm "Gửi đề xuất" → ghi 1 dòng vào sheet VietTatDeXuat
//  + THÔNG BÁO cho MỌI admin đang hoạt động (cùng cách mẫu tin chờ duyệt: kind 'vtpropose' trong chuông CRM; extension Pancake AI / app đọc `vietTatProposals`).
//  Admin duyệt → áp vào đích: mục 'tpl_<id>' (CRM · Mẫu tin) = cập nhật nội dung + viết tắt của MẪU TIN; mục VietTat chung = cập nhật abbr/keyword/options;
//  không có đích = TẠO MỤC CHUNG MỚI. Từ chối kèm lý do; người đề xuất xem trạng thái qua `vietTatProposals` (app hiện "Đề xuất của tôi").
//  Chỉ gửi được CHỮ (hình/ghi âm của mục chung giữ nguyên). Người gửi chưa đăng nhập (app) xác định bằng TÊN (by=) — vô hại vì phải qua admin duyệt; tối đa 20 đề xuất chờ/người.
// ═══════════════════════════════════════════════════════════════
var SH_VT_PROP = 'VietTatDeXuat';
var VT_PROP_HEADERS = ['id', 'targetId', 'kind', 'nhom', 'abbr', 'keyword', 'options', 'proposer', 'via', 'baseUpdatedAt', 'createdAt', 'status', 'decidedBy', 'decidedAt', 'note', 'nhomSet'];   // nhomSet='1': de xuat DOI THU MUC cua muc da co (nhom co the rong = ra thu muc goc)
var VT_PROP_MAX_PENDING = 20, VT_PROP_STATUS_ = { pending: 1, approved: 1, rejected: 1 };
function _vpTarget_(raw) {   // 'crm_tpl_12' / 'tpl_12' -> {kind:'tpl', id:'12'}; 'crm_vt_ab' / 'vt_ab' -> {kind:'vt', id:'vt_ab'}; '' -> {kind:'new'}
  var s = String(raw == null ? '' : raw).trim().replace(/^crm_/, '');
  if (!s) return { kind: 'new', id: '' };
  if (/^tpl_/.test(s)) return { kind: 'tpl', id: s.slice(4) };
  return { kind: 'vt', id: s };
}
function _vpRead_() {
  var sh = getCrmSS_().getSheetByName(SH_VT_PROP), out = [];
  if (!sh || sh.getLastRow() < 2) return out;
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, VT_PROP_HEADERS.length).getValues();
  for (var i = 0; i < v.length; i++) {
    var r = v[i]; if (!r[0]) continue;
    var opts = []; try { opts = JSON.parse(String(r[6] || '[]')) || []; } catch (e) { opts = []; }
    var st = String(r[11] || 'pending').toLowerCase(); if (!VT_PROP_STATUS_[st]) st = 'pending';
    out.push({ row: i + 2, id: String(r[0]), targetId: String(r[1] || ''), kind: String(r[2] || 'new'), nhom: String(r[3] || ''), abbr: String(r[4] || ''), keyword: String(r[5] || ''), options: opts,
               proposer: String(r[7] || ''), via: String(r[8] || ''), baseUpdatedAt: String(r[9] || ''), createdAt: r[10] instanceof Date ? r[10].toISOString() : String(r[10] || ''), status: st,
               decidedBy: String(r[12] || ''), decidedAt: r[13] instanceof Date ? r[13].toISOString() : String(r[13] || ''), note: String(r[14] || ''), nhomSet: String(r[15] || '') === '1' });
  }
  return out;
}
// Nội dung HIỆN TẠI của đích (để admin so sánh + phát hiện mục chung đã đổi sau khi đề xuất). null = không còn / không hợp lệ.
function _vpTargetCur_(kind, id) {
  try {
    if (kind === 'tpl') {
      var v = getSheet_(SH_MSG_TPL, MSG_TPL_HEADERS).getDataRange().getValues();
      for (var i = 1; i < v.length; i++) if (String(v[i][0]) === String(id)) {
        var o = _tplRowToObj_(v[i]);
        return { row: i + 1, status: o.status, abbr: String(v[i][15] || ''), keyword: '', options: [o.content], updatedAt: String(o.updatedAt || ''), nhom: _vtNhom_(VIETTAT_TPL_NHOM + (o.nhom ? '/' + o.nhom : '')), tplNhom: o.nhom };
      }
    } else if (kind === 'vt') {
      var w = getSheet_(SH_VIETTAT, VIETTAT_HEADERS).getDataRange().getValues();
      for (var j = 1; j < w.length; j++) if (String(w[j][0]) === String(id)) {
        var op = []; try { op = JSON.parse(String(w[j][4] || '[]')) || []; } catch (e) { op = []; }
        return { row: j + 1, owner: String(w[j][5] || ''), nhom: _vtNhom_(w[j][1]), abbr: String(w[j][2] || ''), keyword: String(w[j][3] || ''), options: op, updatedAt: String(w[j][7] instanceof Date ? w[j][7].toISOString() : (w[j][7] || '')) };
      }
    }
  } catch (e) {}
  return null;
}
function _vpApprovers_(excludeName) {   // username của mọi admin đang hoạt động (trừ người đề xuất) — cùng quy tắc _tplNotifyPending_
  var users = []; try { users = readUsers_(getCrmSS_().getSheetByName(SH_USER)) || []; } catch (e) {}
  var me = String(excludeName || '').trim().toLowerCase(), to = [];
  users.forEach(function (u) {
    if (!u || u.active === false || MSG_TPL_APPROVER_ROLES_.indexOf(String(u.role || '')) < 0) return;
    if (me && [u.name, u.username].some(function (x) { return String(x || '').trim().toLowerCase() === me; })) return;
    to.push(String(u.username));
  });
  return to;
}
function _vpIsAdminName_(name) {
  var n = String(name || '').trim(); if (!n) return false;
  try {
    return (readUsers_(getCrmSS_().getSheetByName(SH_USER)) || []).some(function (u) {
      return u && u.active !== false && MSG_TPL_APPROVER_ROLES_.indexOf(String(u.role || '')) >= 0 && (_vtSame_(u.name, n) || _vtSame_(u.username, n));
    });
  } catch (e) { return false; }
}
function _vpNotifClear_(id) {
  try {
    var sh = getCrmSS_().getSheetByName(SH_NOTIF); if (!sh || sh.getLastRow() < 2) return 0;
    var v = sh.getDataRange().getValues(), now = new Date().toISOString(), n = 0;
    for (var i = 1; i < v.length; i++) if (String(v[i][3]) === 'vtpropose' && String(v[i][5]) === String(id) && !v[i][9]) { sh.getRange(i + 1, 10).setValue(now); n++; }
    return n;
  } catch (e) { return 0; }
}
function _vpNotifyAdmins_(p) {
  try {
    var to = _vpApprovers_(p.proposer); if (!to.length) return 0;
    var sh = getSheet_(SH_NOTIF, NOTIF_HEADERS), now = new Date().toISOString(), rows = [];
    var what = p.kind === 'new' ? 'đề xuất mục viết tắt MỚI' : 'đề xuất sửa mục viết tắt';
    var txt = ('📝 ' + (p.proposer || 'Nhân viên') + ' ' + what + ' "' + p.abbr + '" — chờ bạn duyệt cho cả team').slice(0, 160);
    to.forEach(function (u, k) { rows.push(['nt_' + Date.now() + '_vp' + k + '_' + Math.floor(Math.random() * 1000), u, p.proposer || 'Nhân viên', 'vtpropose', 'vtpropose', p.id, '', txt, now, '']); });
    if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, NOTIF_HEADERS.length).setValues(rows);
    return rows.length;
  } catch (e) { return 0; }   // thông báo hỏng không được làm hỏng việc gửi đề xuất
}
function vietTatPropose_(d, caller) {
  d = d || {}; caller = caller || { name: '' };
  var who = String(caller.name || '').trim().slice(0, 60);
  if (!who) return jsonOut_({ error: 'Thiếu tên người đề xuất (đăng nhập CRM hoặc nhập Tên CS trong app).', code: 'AUTH' });
  var abbr = String(d.abbr || '').trim();
  if (!abbr || /\s/.test(abbr) || abbr.length > 30) return jsonOut_({ error: 'Viết tắt phải là 1 từ (không có khoảng trắng, tối đa 30 ký tự).' });
  var stripped = 0;
  var options = (Array.isArray(d.options) ? d.options : []).map(function (x) { return String(x == null ? '' : x).trim(); })
    .filter(function (x) { if (/^\[\[(img|aud):/i.test(x)) { stripped++; return false; } return !!x; })   // hình/ghi âm trên máy không gửi được: bỏ, mục chung giữ hình/ghi âm của nó
    .map(function (x) { return x.slice(0, 4000); }).slice(0, 10);
  if (!options.length) return jsonOut_({ error: 'Thiếu nội dung chữ để đề xuất.' });
  var banned = _vtBannedErr_(options); if (banned) return banned;   // dính từ cấm → không gửi đề xuất được
  var tg = _vpTarget_(d.targetId), cur = null;
  if (tg.kind !== 'new') {
    cur = _vpTargetCur_(tg.kind, tg.id);
    if (!cur) return jsonOut_({ error: 'Không tìm thấy mục chung để sửa (có thể đã bị xoá trên CRM). Hãy bấm ☁ CRM để cập nhật rồi thử lại.' });
    if (tg.kind === 'vt' && cur.owner) return jsonOut_({ error: 'Chỉ đề xuất được cho mục CHUNG của team (mục riêng của người khác thì không).' });
    if (tg.kind === 'tpl' && cur.status !== 'approved') return jsonOut_({ error: 'Mẫu tin này chưa được duyệt nên chưa đề xuất sửa được.' });
    if (tg.kind === 'tpl' && options.length > 1) return jsonOut_({ error: 'Mục "CRM · Mẫu tin" chỉ có 1 nội dung — hãy gộp lại thành 1 đoạn, hoặc lưu thành mục riêng của bạn.' });
  }
  var all = _vpRead_(), mineCnt = 0, dup = null;
  all.forEach(function (p) {
    if (p.status !== 'pending' || !_vtSame_(p.proposer, who)) return;
    mineCnt++;
    if (tg.kind !== 'new' ? (p.targetId === (tg.kind === 'tpl' ? 'tpl_' + tg.id : tg.id)) : (p.kind === 'new' && p.abbr.toLowerCase() === abbr.toLowerCase())) dup = p;
  });
  if (!dup && mineCnt >= VT_PROP_MAX_PENDING) return jsonOut_({ error: 'Bạn đang có ' + mineCnt + ' đề xuất chờ duyệt (tối đa ' + VT_PROP_MAX_PENDING + '). Chờ admin duyệt bớt rồi gửi tiếp.' });
  var nhomSet = false, nhom = '';
  if (tg.kind === 'new') nhom = _vtNhom_(d.nhom);
  else if (d.nhom !== undefined && d.nhom !== null && _vtNhom_(d.nhom) !== cur.nhom) {   // DOI THU MUC / CHU DE cua muc da co (chi khi khac thu muc hien tai)
    nhom = _vtNhom_(d.nhom); nhomSet = true;
    if (tg.kind === 'tpl' && nhom !== VIETTAT_TPL_NHOM && nhom.indexOf(VIETTAT_TPL_NHOM + '/') !== 0) return jsonOut_({ error: 'Mau tin CRM chi chuyen duoc trong thu muc "' + VIETTAT_TPL_NHOM + '" — muon dua ra thu muc khac hay luu thanh ban rieng cua ban.' });
  }
  var keyword = String(d.keyword || '').trim().slice(0, 200), now = new Date().toISOString();
  var base = String(d.baseUpdatedAt || (cur && cur.updatedAt) || '');
  var sh = getSheet_(SH_VT_PROP, VT_PROP_HEADERS), id;
  var targetStored = tg.kind === 'new' ? '' : (tg.kind === 'tpl' ? 'tpl_' + tg.id : tg.id);
  var rowVals = function (pid) { return [pid, targetStored, tg.kind, nhom, abbr, keyword, JSON.stringify(options), who, String(caller.via || ''), base, now, 'pending', '', '', '', nhomSet ? '1' : '']; };
  if (dup) {   // gửi lại cho cùng mục: cập nhật đề xuất cũ (không nhân đôi), báo lại admin
    id = dup.id; sh.getRange(dup.row, 1, 1, VT_PROP_HEADERS.length).setValues([rowVals(id)]); _vpNotifClear_(id);
  } else {
    id = 'vp_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    sh.getRange(sh.getLastRow() + 1, 1, 1, VT_PROP_HEADERS.length).setValues([rowVals(id)]);
  }
  var notified = _vpNotifyAdmins_({ id: id, kind: tg.kind, abbr: abbr, proposer: who });
  return jsonOut_({ ok: true, id: id, status: 'pending', updatedExisting: !!dup, notified: notified, strippedMedia: stripped, nhomSet: nhomSet });
}
// Xoa cac ban RIENG (owner = who) dang ghi de muc chung targetId. Tra so dong da xoa.
function _vtDropPersonalCopies_(who, targetId) {
  var n = 0, tid = String(targetId || '').trim();
  if (!tid || !String(who || '').trim()) return 0;
  try {
    var sh = getSheet_(SH_VIETTAT, VIETTAT_HEADERS), vals = sh.getDataRange().getValues();
    for (var i = vals.length - 1; i >= 1; i--) {
      if (String(vals[i][5] || '').trim() && _vtSame_(vals[i][5], who) && String(vals[i][10] || '').trim() === tid) { sh.deleteRow(i + 1); n++; }
    }
  } catch (e) {}
  return n;
}
function _vpOwn_(who) {
  return _vpRead_().filter(function (p) { return _vtSame_(p.proposer, who); }).sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
}
// Tóm tắt cho app/extension: đề xuất CỦA MÌNH (trạng thái) + số đề xuất chờ duyệt nếu người gọi là admin.
function _vpSummaryFor_(caller) {
  var who = String((caller && caller.name) || '').trim(), out = { own: [], adminPending: null };
  if (who) out.own = _vpOwn_(who).slice(0, 30).map(function (p) { return { id: p.id, targetId: p.targetId, abbr: p.abbr, status: p.status, note: p.note, createdAt: p.createdAt, decidedAt: p.decidedAt }; });
  if ((caller && caller.priv) || _vpIsAdminName_(who)) out.adminPending = _vpRead_().filter(function (p) { return p.status === 'pending'; }).length;
  return out;
}
function vietTatProposalsList_(caller) {
  caller = caller || { name: '', priv: false };
  var all = _vpRead_();
  if (caller.priv) {
    var pend = all.filter(function (p) { return p.status === 'pending'; }).sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    var done = all.filter(function (p) { return p.status !== 'pending'; }).sort(function (a, b) { return String(b.decidedAt || b.createdAt).localeCompare(String(a.decidedAt || a.createdAt)); }).slice(0, 30);
    var items = pend.concat(done).map(function (p) {
      var tg = p.kind === 'new' ? null : _vpTargetCur_(p.kind, p.kind === 'tpl' ? String(p.targetId).replace(/^tpl_/, '') : p.targetId);
      return { id: p.id, targetId: p.targetId, kind: p.kind, nhom: p.nhom, nhomSet: p.nhomSet, abbr: p.abbr, keyword: p.keyword, options: p.options, proposer: p.proposer, via: p.via, createdAt: p.createdAt, status: p.status, decidedBy: p.decidedBy, decidedAt: p.decidedAt, note: p.note,
               target: tg ? { abbr: tg.abbr, keyword: tg.keyword, options: tg.options, updatedAt: tg.updatedAt, nhom: tg.nhom || '' } : null, targetMissing: p.kind !== 'new' && !tg,
               conflict: !!(tg && p.baseUpdatedAt && tg.updatedAt && String(tg.updatedAt) > String(p.baseUpdatedAt)) };
    });
    return { ok: true, admin: true, pending: pend.length, items: items };
  }
  var who = String(caller.name || '').trim();
  if (!who) return { error: 'Cần đăng nhập CRM hoặc nhập tên CS.', code: 'AUTH' };
  var own = _vpOwn_(who).slice(0, 50).map(function (p) { return { id: p.id, targetId: p.targetId, kind: p.kind, abbr: p.abbr, keyword: p.keyword, options: p.options, createdAt: p.createdAt, status: p.status, decidedBy: p.decidedBy, decidedAt: p.decidedAt, note: p.note }; });
  return { ok: true, admin: false, pending: own.filter(function (p) { return p.status === 'pending'; }).length, items: own };
}
function vietTatDecide_(d, caller) {
  if (!caller || !caller.priv) return jsonOut_({ error: 'Chỉ admin mới duyệt được đề xuất viết tắt.', code: 'FORBIDDEN' });
  d = d || {};
  var decision = String(d.decision || '').toLowerCase();
  if (decision !== 'approve' && decision !== 'reject') return jsonOut_({ error: 'decision phải là approve hoặc reject' });
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return jsonOut_({ error: 'Hệ thống đang bận, thử lại sau vài giây.' });
  try {
    var p = _vpRead_().filter(function (x) { return x.id === String(d.id || ''); })[0];
    if (!p) return jsonOut_({ error: 'Không tìm thấy đề xuất.' });
    if (p.status !== 'pending') return jsonOut_({ error: 'Đề xuất này đã được xử lý (' + p.status + ').' });
    var sh = getSheet_(SH_VT_PROP, VT_PROP_HEADERS), now = new Date(), applied = '';
    if (decision === 'approve') {
      var r = _vpApply_(p, caller);
      if (r.error) return jsonOut_({ error: r.error });
      applied = r.applied;
      if (p.kind !== 'new') _vtDropPersonalCopies_(p.proposer, p.targetId);   // ban chung da = ban cua nguoi de xuat -> xoa ban rieng ghi de (khong de 2 ban trung nhau)
    }
    var st = decision === 'approve' ? 'approved' : 'rejected';
    sh.getRange(p.row, 12, 1, 4).setValues([[st, caller.name, now.toISOString(), decision === 'reject' ? String(d.note || '').trim().slice(0, 300) : '']]);
    _vpNotifClear_(p.id);   // đã xử lý (ở CRM hoặc Pancake AI) → thông báo của MỌI admin chuyển "đã đọc"
    return jsonOut_({ ok: true, id: p.id, status: st, applied: applied });
  } finally { try { lock.releaseLock(); } catch (e9) {} }
}
// DUYET / TU CHOI HANG LOAT de xuat viet tat (2026-12-10, Duyen: nhan vien gui de xuat muc chung, admin tich chon duyet 1 loat).
// Moi de xuat van di qua vietTatDecide_ (khoa, kiem tra quyen, ap vao dich, xoa thong bao) nen hanh vi y het duyet tung cai; 1 cai loi KHONG dung ca lo.
function vietTatDecideMany_(d, caller) {
  if (!caller || !caller.priv) return jsonOut_({ error: 'Chỉ admin mới duyệt được đề xuất viết tắt.', code: 'FORBIDDEN' });
  d = d || {};
  var decision = String(d.decision || '').toLowerCase();
  if (decision !== 'approve' && decision !== 'reject') return jsonOut_({ error: 'decision phải là approve hoặc reject' });
  var seen = {}, ids = [];
  (Array.isArray(d.ids) ? d.ids : []).forEach(function (x) { x = String(x == null ? '' : x).trim(); if (x && !seen[x]) { seen[x] = 1; ids.push(x); } });
  if (!ids.length) return jsonOut_({ error: 'Chưa chọn đề xuất nào' });
  if (ids.length > 100) return jsonOut_({ error: 'Mỗi lần tối đa 100 đề xuất' });
  var done = [], failed = [];
  ids.forEach(function (id) {
    var obj = null;
    try { obj = JSON.parse(vietTatDecide_({ id: id, decision: decision, note: d.note }, caller).getContent()); } catch (e) { obj = { error: String((e && e.message) || e) }; }
    if (obj && obj.ok) done.push(id); else failed.push({ id: id, error: String((obj && obj.error) || 'Không rõ lỗi') });
  });
  return jsonOut_({ ok: true, status: decision === 'approve' ? 'approved' : 'rejected', done: done.length, ids: done, failed: failed });
}
// Áp đề xuất đã duyệt vào đích. Trả {applied} hoặc {error}.
function _vpApply_(p, decider) {
  var now = new Date();
  if (p.kind === 'tpl') {
    var tid = String(p.targetId).replace(/^tpl_/, ''), cur = _vpTargetCur_('tpl', tid);
    if (!cur) return { error: 'Mẫu tin gốc không còn — không thể áp đề xuất.' };
    var sh = getSheet_(SH_MSG_TPL, MSG_TPL_HEADERS);
    sh.getRange(cur.row, 3).setValue(String(p.options[0] || ''));            // content
    sh.getRange(cur.row, 7).setValue(now);                                   // updatedAt
    if (p.abbr) sh.getRange(cur.row, 16).setValue(p.abbr);                   // abbr
    if (p.nhomSet) sh.getRange(cur.row, 14).setValue(p.nhom === VIETTAT_TPL_NHOM ? '' : String(p.nhom).slice(VIETTAT_TPL_NHOM.length + 1));   // thu muc trong 'Mau tin/...'
    return { applied: 'tpl' };
  }
  if (p.kind === 'vt') {
    var cv = _vpTargetCur_('vt', p.targetId);
    if (!cv) return { error: 'Mục chung gốc không còn — không thể áp đề xuất.' };
    var sv = getSheet_(SH_VIETTAT, VIETTAT_HEADERS);
    sv.getRange(cv.row, 3, 1, 3).setValues([[p.abbr, p.keyword, JSON.stringify(p.options)]]);   // abbr, keyword, options
    sv.getRange(cv.row, 8).setValue(now.toISOString());                                          // updatedAt
    if (p.nhomSet) sv.getRange(cv.row, 2).setValue(p.nhom);                                      // thu muc / chu de (co the rong = thu muc goc)
    return { applied: 'vt' };
  }
  // mục MỚI → tạo mục chung
  var res = saveVietTat_({ abbr: p.abbr, keyword: p.keyword, options: p.options, nhom: p.nhom, scope: 'team' }, { priv: true, name: decider.name, role: 'admin' });
  var obj = null; try { obj = JSON.parse(res.getContent()); } catch (e) {}
  if (!obj || obj.error) return { error: (obj && obj.error) || 'Không tạo được mục chung.' };
  return { applied: 'new' };
}


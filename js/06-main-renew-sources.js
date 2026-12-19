// Nguồn được tính là "mua lại" — dùng để phân loại VIP/Thân thiết/Tiềm năng
const RENEW_SOURCES = ['kh renew','kh renew mkt','kh giới thiệu','data đảo renew'];
// Thu thập TẤT CẢ các nguồn (không lọc bỏ nguồn nào)
const VALID_SOURCES = null; // null = lấy tất cả
// CARE_STATUS_TREE — cấu trúc cây (nhóm mẹ/con), tương đồng CUSTOMER_STATUS_TREE
// backward-compat: nếu localStorage còn lưu string[] cũ → tự migrate sang tree phẳng
const CARE_STATUS_TREE_DEFAULT = [
  { label: 'Đã chốt', children: [
    { label: 'Chốt', value: 'Chốt' },
    { label: 'Phân vân/Tiềm năng', value: 'Phân vân/Tiềm năng' },
  ]},
  { label: 'Đang liên hệ', children: [
    { label: 'Hẹn gọi lại sau', value: 'Hẹn gọi lại sau' },
    { label: 'Đang sd', value: 'Đang sd' },
    { label: 'Đang tạm ngưng', value: 'Đang tạm ngưng' },
  ]},
  { label: 'Không liên lạc được', children: [
    { label: 'Knm/Máy bận', value: 'Knm/Máy bận' },
    { label: 'Cúp ngang', value: 'Cúp ngang' },
    { label: 'Thuê bao', value: 'Thuê bao' },
  ]},
  { label: 'Không hợp lệ', children: [
    { label: 'Kcnc/Không hiệu quả', value: 'Kcnc/Không hiệu quả' },
    { label: 'Đặt hộ/Sai số', value: 'Đặt hộ/Sai số' },
    { label: 'Bầu', value: 'Bầu' },
  ]},
  { label: 'Chưa sử dụng', value: 'Chưa sử dụng' },
  { label: 'Chưa liên hệ', value: 'Chưa liên hệ' },
];

let CARE_STATUS_TREE = (function() {
  var raw = loadLS('ome_care_status');
  var migrated = _migrateCareStatusIfNeeded(raw);
  return migrated ? migrated : JSON.parse(JSON.stringify(CARE_STATUS_TREE_DEFAULT));
})();

// CARE_STATUS_DEFAULT kept for reference (reset button)
const CARE_STATUS_DEFAULT = [
  'Chốt','Phân vân/Tiềm năng','Hẹn gọi lại sau','Đang sd','Đang tạm ngưng',
  'Knm/Máy bận','Kcnc/Không hiệu quả','Đặt hộ/Sai số','Cúp ngang',
  'Bầu','Thuê bao','Chưa sử dụng','Chưa liên hệ'
];

// Proxy object: mọi nơi đọc CARE_STATUS[i] hoặc CARE_STATUS.map(...) vẫn hoạt động
let CARE_STATUS = _flatCareStatusValues();
// ── TRẠNG THÁI KHÁCH HÀNG (phân cấp, động) ──
// Cấu trúc: { label, value?, children? }
// Trạng thái mẹ có children → chỉ hiển thị làm nhóm, không chọn được
const CUSTOMER_STATUS_TREE_DEFAULT = [
  { label: '1. Không thể kết nối', value: '1. Không thể kết nối' },
  { label: '2. Đang sử dụng', children: [
    { label: '2.1 Không hiệu quả', value: '2.1 Không hiệu quả' },
    { label: '2.2 Hiệu quả', value: '2.2 Hiệu quả' },
    { label: '2.3 Chưa rõ tác dụng', value: '2.3 Chưa rõ tác dụng' },
  ]},
  { label: '3. Chưa dùng', value: '3. Chưa dùng' },
  { label: '4. Không còn sử dụng', children: [
    { label: '4.1 Không hiệu quả', value: '4.1 Không hiệu quả' },
    { label: '4.2 Đã có kết quả', value: '4.2 Đã có kết quả' },
    { label: '4.3 Đã đổi sang sản phẩm khác', value: '4.3 Đã đổi sang sản phẩm khác' },
  ]},
  { label: '5. Đang tạm dừng', value: '5. Đang tạm dừng' },
  { label: '6. Nhận hộ / Sai số', value: '6. Nhận hộ / Sai số' },
  { label: '7. Ngang Cúp', value: '7. Ngang Cúp' },
  { label: '8. Từ chối', value: '8. Từ chối' },
];
let CUSTOMER_STATUS_TREE = JSON.parse(JSON.stringify(loadLS('ome_kh_status_tree') || CUSTOMER_STATUS_TREE_DEFAULT));
// Hoãn gọi bằng setTimeout: gsUrl được khai báo (let) ở PHÍA SAU trong cùng script này — gọi
// ngay tại đây sẽ chạm biến trước khi khởi tạo (temporal dead zone) và ném ReferenceError.
setTimeout(_syncKhStatusTreeFromGAS, 0);

// Mốc màu xanh/vàng/đỏ cho widget "Tỷ lệ chốt theo Sale" — admin tự chỉnh được (yêu cầu
// 2026-09-24): mặc định đỏ <2%, vàng 2–10%, xanh >10% (khác mặc định cũ cứng 30/50 chỉ hợp
// khi mẫu số là số ĐƠN, không hợp khi mẫu số đổi thành TỔNG TƯƠNG TÁC Pancake — tỷ lệ tự
// nhiên thấp hơn nhiều). Luu chung 1 setting ('closeRateThresholds') cho ca CRM, dung GIONG
// pattern khStatusTree/fieldLabelCS o tren (cache local + dong bo GAS).
let CLOSE_RATE_THRESHOLDS = _crNormalize_(loadLS('ome_close_rate_thresholds'));   // dạng nhiều mức { levels:[{from,color}...] }; cấu hình cũ {red,green} tự đổi (xem _crNormalize_ ở js/01)
setTimeout(_syncCloseRateThresholdsFromGAS, 0);
// Ẩn/hiện Page & Sale khỏi báo cáo chung (yêu cầu 2026-09-25): admin tự chọn những
// Page/kênh và Sale KHÔNG thuộc phạm vi mình quản lý để ẩn khỏi Dashboard/Báo cáo doanh
// số/KPI Pancake — khác _inUserScope (đó là ẩn theo VAI TRÒ đăng nhập, cái này là danh
// sách admin TỰ CHỌN, áp dụng chung cho MỌI người xem báo cáo, kể cả admin khác).
let HIDDEN_CHANNELS = loadLS('ome_hidden_channels') || [];
let HIDDEN_SALES = loadLS('ome_hidden_sales') || [];
setTimeout(_syncHiddenPageSaleFromGAS, 0);
// Don gia 1 don vi "vang" (mục "Thêm vàng" trong giỏ hàng Soạn đơn của Pancake AI) — admin cài
// ở đây (gear Cài đặt > 💰 Đơn giá vàng, trong Báo cáo doanh số) HOẶC ngay ở trang Options của
// Pancake AI; cả 2 nơi cùng đọc/ghi 1 setting GAS 'goldUnitAmount' nên chỉ cần cài 1 chỗ là áp
// dụng cho cả team ngay. Mặc định 350.000đ nếu GAS chưa có setting này.
let GOLD_UNIT_AMOUNT = loadLS('ome_gold_unit_amount') || 350000;
setTimeout(_syncGoldUnitAmountFromGAS, 0);
// Tên hiển thị của 2 trường lớn CỐ ĐỊNH — cho phép admin đổi tên (khác với XÓA/tạo trường,
// 2 trường này luôn tồn tại vì có cột riêng trong CareData, chỉ đổi được CÁCH GỌI/hiển thị).
let FIELD_LABEL_CS = loadLS('ome_field_label_cs') || 'Tình trạng CS';
let FIELD_LABEL_KH = loadLS('ome_field_label_kh') || 'Trạng thái KH';
let FIELD_LABEL_ZALO = loadLS('ome_field_label_zalo') || 'Kết bạn Zalo';   // sửa trực tiếp ở ô trường (✏ cạnh nhãn) — xem openFieldEditor
setTimeout(_syncFieldLabelsFromGAS, 0);
setTimeout(_applyFieldLabels, 0);

// ════════════════════════════════════════════════════════════════════
//  TRƯỜNG TỰ TẠO (admin tự thêm "trường lớn" ngoài 2 trường có sẵn)
// ════════════════════════════════════════════════════════════════════
// "Tình trạng CS" và "Trạng thái KH" là 2 trường lớn CỐ ĐỊNH (có cột riêng trong CareData trên
// Google Sheet). Khối này cho phép admin TỰ TẠO THÊM trường lớn mới — mỗi trường có cây lựa chọn
// mẹ/con riêng, dùng đúng cấu trúc { label, value } / { label, children:[...] } như 2 trường kia.
// Giá trị CS chọn được lưu gộp trong careData[phone].custom = { "<id trường>": "giá trị" } nên
// KHÔNG cần thêm cột mới vào Google Sheet mỗi lần admin tạo trường (tránh phải sửa backend GAS).
// Cấu trúc: [{ id: 'cf_...', label: 'Tên trường', tree: [...] }]
let CUSTOM_FIELDS = (function(){
  try { var v = loadLS('ome_custom_fields'); return Array.isArray(v) ? v : []; } catch(e){ return []; }
})();

setTimeout(_syncCustomFieldsFromGAS, 0);

// ════════════════════════════════════════════════════════════════════
//  HOA HỒNG THEO CÁ NHÂN (override) — dùng cùng cơ chế setting chung với
//  CUSTOM_FIELDS/khStatusTree, KHÔNG cần thêm action/cột mới ở backend.
//  { "<tên sale>": { above15: number|'', below15: number|'' } }
//  Ô nào để trống ('' / undefined) thì dùng % của TEAM mà người đó thuộc về
//  (xem _resolveCommissionRate_).
// ════════════════════════════════════════════════════════════════════
let COMMISSION_THRESHOLD = 15000000; // MẶC ĐỊNH 15 triệu — ngưỡng phân loại đơn "≥ ngưỡng" / "< ngưỡng". Admin đổi được ở Cấu hình (Settings 'bizRules'), xem _bizApply_ bên dưới.
// ── QUY TẮC TÍNH DOANH THU/HOA HỒNG CẤU HÌNH ĐƯỢC (bizRules) — CRM sẽ mở rộng/bán cho công ty khác nên không cứng trong code ──
// Nguồn thật = Settings 'bizRules' (JSON) trên GAS; client giữ bản sao ở BIZ_RULES + localStorage 'ome_biz_rules'. Trống/sai kiểu => mặc định = hành vi cũ.
// Phải khớp BIZ_RULES_DEFAULT_ / _bizRules_ ở gas_v13.js. Hiện client chỉ DÙNG commissionThreshold (hoa hồng ở Báo cáo E); các khóa còn lại
// (trạng thái đơn bị loại, tỷ lệ quầy) do backend áp khi dựng báo cáo — client giữ để hiển thị/sửa ở trang Cấu hình.
var _BIZ_DEFAULT_ = { commissionThreshold: 15000000, baseExcludedStatuses: ['Thất bại'], posExcludedStatuses: ['Hủy đơn', 'Hoàn đơn', 'Đã hoàn', 'Đang hoàn'], quayRatio: 0.3, quayKeywords: ['Quầy Hào Nam', 'Cửa hàng'] };
var BIZ_RULES = JSON.parse(JSON.stringify(_BIZ_DEFAULT_));
function _bizApply_(raw) {
  var D = _BIZ_DEFAULT_; if (!raw || typeof raw !== 'object') raw = {};
  function list(v, fb) { if (!Array.isArray(v)) return fb.slice(); var o = [], seen = {}; v.forEach(function(x){ x = String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); var k = x.toLowerCase(); if (x && !seen[k]) { seen[k] = 1; o.push(x); } }); return o; }
  var thr = Number(raw.commissionThreshold), ratio = Number(raw.quayRatio);
  var before = JSON.stringify(BIZ_RULES);
  BIZ_RULES = {
    commissionThreshold: (isFinite(thr) && thr > 0) ? thr : D.commissionThreshold,
    baseExcludedStatuses: list(raw.baseExcludedStatuses, D.baseExcludedStatuses),
    posExcludedStatuses: list(raw.posExcludedStatuses, D.posExcludedStatuses),
    quayRatio: (isFinite(ratio) && ratio > 0 && ratio <= 1) ? ratio : D.quayRatio,
    quayKeywords: list(raw.quayKeywords, D.quayKeywords)
  };
  COMMISSION_THRESHOLD = BIZ_RULES.commissionThreshold;
  return before !== JSON.stringify(BIZ_RULES);
}
// Nhãn ngắn của ngưỡng cho chữ trên giao diện: 15000000 -> "15tr", 12500000 -> "12,5tr". Thay cho chữ "15tr" cứng.
function _commThrLabel_() { var m = Math.round(COMMISSION_THRESHOLD / 10000) / 100; return String(m).replace('.', ',') + 'tr'; }
try { var _bizLs = loadLS('ome_biz_rules'); if (_bizLs) _bizApply_(_bizLs); } catch(e) {}
async function _syncBizRulesFromGAS() {
  if (!gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=bizRules', { redirect: 'follow' });
    var data = await r.json();
    var obj = (data && data.value) ? JSON.parse(data.value) : {};   // chưa cài => {} => mặc định
    var changed = _bizApply_(obj);
    saveLS('ome_biz_rules', obj);
    if (changed && typeof _srState !== 'undefined' && _srState.sub === 'E' && typeof renderSalesReportTab === 'function') renderSalesReportTab();
  } catch(e) { /* giữ bản local nếu lỗi mạng/parse */ }
}
setTimeout(_syncBizRulesFromGAS, 0);

// ── DANH SÁCH BÁO CÁO CẤU HÌNH ĐƯỢC (Settings 'reportsConfig') — mỗi công ty bật/tắt + đặt tên báo cáo riêng (CRM bán ra ngoài). ──
// { "<mã A-L>": { enabled: false, label: "tên hiển thị" } }. Chưa cài = bật hết, tên mặc định. Chỉ ẨN trên giao diện chọn báo cáo; quyền xem dữ liệu
// vẫn theo phân quyền tab/backend. Admin vẫn thấy báo cáo đang ẩn (gắn "(đang ẩn)") để bật lại. Luôn giữ ít nhất 1 báo cáo bật.
// Sắp xếp theo MỤC ĐÍCH dùng (đổi thứ tự hiển thị thôi — mã A–N, tên và cấu hình theo mã giữ nguyên):
//  1) Doanh số theo nguồn dữ liệu  2) Hoa hồng · KPI · Thưởng  3) Chia data  4) Đối soát & chốt kỳ.
var _SR_DEFAULT_ITEMS_ = [['A','Báo cáo A — Base'],['B','Báo cáo B — Pos'],['N','Báo cáo N — Tính đơn thuần'],['C','Báo cáo C — So sánh kỳ Pos'],['D','Báo cáo D — Sale tự thêm'],
  ['E','Báo cáo E — Hoa hồng nhân viên Pos'],['F','Báo cáo F — KPI Sale'],['G','Báo cáo G — Thưởng thử việc / chính thức'],
  ['H','Báo cáo H — Tổng quan data đã chia'],['I','Báo cáo I — Chia data Renew'],['M','Báo cáo M – Tổng quan đơn chia'],['K','Báo cáo K — Chốt tháng'],['L','Báo cáo L — KH qua cửa hàng']];
// Nhóm hiển thị trong ô chọn báo cáo (mã không có trong bảng này tự rơi vào nhóm "Khác")
var _SR_GROUPS_ = [['📈 Doanh số', ['A','B','N','C','D']], ['💰 Hoa hồng · KPI · Thưởng', ['E','F','G']], ['🗂 Chia data', ['H','I','M']], ['🧾 Đối soát & chốt kỳ', ['K','L']]];
var REPORTS_CFG = {};
function _rcApply_(raw) {
  var out = {}, before = JSON.stringify(REPORTS_CFG);
  if (raw && typeof raw === 'object') _SR_DEFAULT_ITEMS_.forEach(function(it){
    var o = raw[it[0]]; if (!o || typeof o !== 'object') return;
    var e = { enabled: o.enabled !== false, label: String(o.label || '').replace(/\s+/g, ' ').trim().slice(0, 60) };
    if (!e.enabled || e.label) out[it[0]] = e;
  });
  if (_SR_DEFAULT_ITEMS_.every(function(it){ return out[it[0]] && out[it[0]].enabled === false; })) out = {};   // tắt hết = cấu hình hỏng => bật lại hết
  REPORTS_CFG = out;
  return before !== JSON.stringify(REPORTS_CFG);
}
// [[mã, tên, đangẨn], ...] — tên theo cấu hình (trống = mặc định)
function _srItems_() {
  return _SR_DEFAULT_ITEMS_.map(function(it){ var c = REPORTS_CFG[it[0]] || {}; return [it[0], c.label || it[1], c.enabled === false]; });
}
// Báo cáo N (Tính đơn thuần) = CHẾ ĐỘ XEM của Báo cáo B: dùng chung dữ liệu salesReportB + thanh lọc + bộ lọc đã lưu của B nên _srState.sub vẫn là 'B', chỉ thêm cờ _srState.bView === 'pure'.
// Mã báo cáo hiển thị/cấu hình (A–N) tính qua _srCurCode_(); chuyển báo cáo qua _srApplySub_(mã) (N -> sub 'B' + bView 'pure'; mã khác xóa cờ).
function _srCurCode_() { return _srState.sub === 'BD' ? 'G' : ((_srState.sub === 'B' && _srState.bView === 'pure') ? 'N' : _srState.sub); }
function _srApplySub_(code) {
  var wasB = _srState.sub === 'B', toB = (code === 'B' || code === 'N');   // Duyên 2026-12-15: vào B = Tháng này (xem _srBSetMonth_ ở js/11)
  if (toB && !wasB) { if (_srState.sub === 'A' && typeof _srBEnterFromA_ === 'function') _srBEnterFromA_(); else if (typeof _srBSetMonth_ === 'function') _srBSetMonth_(); }
  else if (!toB && wasB && code === 'A' && typeof _srBLeaveToA_ === 'function') _srBLeaveToA_();
  if (code === 'N') { _srState.sub = 'B'; _srState.bView = 'pure'; } else { _srState.sub = code; _srState.bView = ''; } }
// Người không phải admin đang đứng ở báo cáo bị ẩn => chuyển sang báo cáo bật đầu tiên. Trả true nếu đã đổi.
function _srEnsureSubAllowed_() {
  if (typeof _srIsAdmin === 'function' && _srIsAdmin()) return false;
  var cur = _srCurCode_();
  var items = _srItems_(), hit = items.filter(function(it){ return it[0] === cur; })[0];
  if (!hit || !hit[2]) return false;
  var first = items.filter(function(it){ return !it[2]; })[0];
  if (!first) return false;
  _srApplySub_(first[0]); return true;
}
try { var _rcLs = loadLS('ome_reports_cfg'); if (_rcLs) _rcApply_(_rcLs); } catch(e) {}
async function _syncReportsCfgFromGAS() {
  if (!gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=reportsConfig', { redirect: 'follow' });
    var data = await r.json();
    var obj = (data && data.value) ? JSON.parse(data.value) : {};
    var changed = _rcApply_(obj); saveLS('ome_reports_cfg', obj);
    if (changed && typeof _activeV9Tab !== 'undefined' && _activeV9Tab === 'salesreport' && typeof renderSalesReportTab === 'function') renderSalesReportTab();
  } catch(e) { /* giữ bản local nếu lỗi mạng/parse */ }
}
setTimeout(_syncReportsCfgFromGAS, 0);
let INDIVIDUAL_RATES = (function(){
  try { var v = loadLS('ome_individual_rates'); return (v && typeof v === 'object') ? v : {}; } catch(e){ return {}; }
})();

setTimeout(_syncIndividualRatesFromGAS, 0);

// ════════════════════════════════════════════════════════════════════
//  PHÂN LOẠI SALE ONLINE / OFFLINE — admin cài ở "Quản lý Team", dùng để
//  xác định "Đối tượng áp dụng" của từng CHƯƠNG TRÌNH THƯỞNG bên dưới.
//  { "<tên sale>": "online" | "offline" }  — chưa cài = '' (không thuộc nhóm nào,
//  các chương trình có giới hạn đối tượng sẽ KHÔNG áp dụng cho tới khi được cài).
// ════════════════════════════════════════════════════════════════════
let SALE_CHANNELS = (function(){
  try { var v = loadLS('ome_sale_channels'); return (v && typeof v === 'object') ? v : {}; } catch(e){ return {}; }
})();

// Danh sach "doi Sale" — truoc chi co 2 nhom co dinh Online/Van phong, gio Admin tu dinh nghia
// them nhom moi (vd CSKH/Quay...) o modal "🏷️ Phân loại đội Sale". 2 muc mac dinh nay GIU
// NGUYEN key 'online'/'offline' de khong vo du lieu SALE_CHANNELS/saleType da luu tu truoc.
let SALE_GROUPS = (function(){
  try { var v = loadLS('ome_sale_groups'); return (Array.isArray(v) && v.length) ? v : [{key:'online',label:'Online'},{key:'offline',label:'Văn phòng'}]; }
  catch(e){ return [{key:'online',label:'Online'},{key:'offline',label:'Văn phòng'}]; }
})();
setTimeout(_syncSaleGroupsFromGAS, 0);
setTimeout(_syncSaleChannelsFromGAS, 0);

// ════════════════════════════════════════════════════════════════════
//  % HOA HỒNG THEO KÊNH (Nguồn đơn) — admin cài ở modal "📡 % hoa hồng theo Kênh"
//  (mở từ gear-menu Báo cáo E). Đơn thuộc 1 Nguồn đơn (nguonDon) đã được cài ở đây sẽ
//  tính hoa hồng THEO ĐÚNG % cố định đó, BỎ QUA hoàn toàn % cá nhân/team và ngưỡng 15tr.
//  CHANNEL_COMMISSION_RATES = { "<nguonDon viết thường, đã trim>": <số %, vd 1 = 1%> }
//  Key luôn lưu viết thường + trim để so khớp không phân biệt hoa/thường.
// ════════════════════════════════════════════════════════════════════
let CHANNEL_COMMISSION_RATES = (function(){
  try { var v = loadLS('ome_channel_commission_rates'); return (v && typeof v === 'object') ? v : {}; } catch(e){ return {}; }
})();

setTimeout(_syncChannelCommissionRatesFromGAS, 0);

// ════════════════════════════════════════════════════════════════════
//  CHƯƠNG TRÌNH THƯỞNG — admin cài ở modal "🏆 Chương trình thưởng" (mở từ Báo cáo
//  hoa hồng). Mỗi chương trình gồm các điều kiện CÓ CẤU TRÚC (để tự tính được) và 2 ô
//  ghi chú tự do (chỉ để nhắc kế toán, KHÔNG được tự động chấm — vì là văn bản tự do).
//  BONUS_PROGRAMS = [{
//    id, name,                      // nhãn ngắn để nhận diện chương trình
//    dateFrom, dateTo,               // 'YYYY-MM-DD', dateTo rỗng = không giới hạn
//    audience: {online, offline},    // rỗng cả 2 = áp dụng mọi sale (kể cả sale chưa phân loại)
//    product,                        // từ khoá sản phẩm (phân tách bởi dấu phẩy), rỗng = mọi sản phẩm
//                                     // CÓ điền -> thưởng NHÂN theo số lượng sản phẩm khớp bán được
//    requireProduct,                 // từ khoá BẮT BUỘC có trong ô Sản phẩm của đơn (vd "vòng") thì điều kiện doanh thu THEO ĐƠN mới được tính;
//                                     // khác "product" ở chỗ KHÔNG nhân số lượng — chỉ là cổng lọc. Rỗng = không lọc.
//    extraNote, exclusionNote,       // ghi chú tự do — chỉ hiển thị, không tự tính
//    tier: {enabled, rows:[{count,bonus}]},   // thưởng theo SỐ ĐƠN CHỐT TRONG NGÀY của 1 sale (bậc thang)
//    revenue: {enabled, scope:'order'|'day', min, max},  // thưởng theo giá trị 1 đơn HOẶC doanh số/ngày
//    bonusAmount                     // mức thưởng dùng cho product/revenue (tier dùng bonus riêng từng bậc)
//  }]
// ════════════════════════════════════════════════════════════════════
let BONUS_PROGRAMS = (function(){
  try { var v = loadLS('ome_bonus_programs'); return Array.isArray(v) ? v : []; } catch(e){ return []; }
})();

setTimeout(_syncBonusProgramsFromGAS, 0);

const ZALO_STATUS = [
  'Đã kết bạn','Chưa kết bạn','Chưa đồng ý','Không nhận tn lạ',
  'Chặn','Hủy kết bạn','Không tìm thấy zl','ZL NHD/K có','Zalo ngừng hd'
];
(function(){ var o = loadLS('ome_zalo_status_opts'); if (Array.isArray(o) && o.length) _zaloApplyOpts_(o); })();
const SCHED_TYPES = [
  {key:'goi',     label:'Hẹn gọi',       color:'#2563eb'},
  {key:'sp',      label:'Nhắc SP',        color:'#059669'},
  {key:'cs',      label:'Chăm sóc',       color:'#7c3aed'},
  {key:'hen',     label:'Hẹn mua lại',   color:'#b45309'},
  {key:'notify',  label:'Thông báo',      color:'#0891b2'},
  {key:'birthday',label:'🎂 Sinh nhật',   color:'#e11d48'},
  {key:'custom',  label:'Tùy chỉnh',      color:'#64748b'},
];

// ═══════════════════════════════════════════════════════
//  STATE
// ═══════════════════════════════════════════════════════
let allCustomers = [];
let loadedFiles = [];
let customerMap = {};
let careData = loadLS('ome_care') || {};
// Nguồn "Chăm sóc": KH thêm nhanh (Tên/SĐT/Ghi chú) từ nút "+ Thêm KH/Đơn mới" — lưu ở
// sheet RIÊNG (không chung CareData, không gộp vào báo cáo A/B/C). Key = phone.
let careLeads = loadLS('ome_care_leads') || {};
// Nguồn thứ 3 "CSKH-Duyên" (sheet cùng file DT tổng / dữ liệu đơn): { SĐT: [ {name, tier(VIP/SPV), address, ...} ] }.
// Khách có cùng SĐT ở DT tổng / dữ liệu đơn / CSKH-Duyên được GỘP thành 1 khách (customerMap theo SĐT) — xem buildCustomers.
let cskhData = (function(){ // chuan hoa cache localStorage cu: ban 'lite' tung luu {name,tier} (object) -> phai la MANG dong, neu khong .find()/.forEach nem loi va CRM khong dung duoc danh sach KH
  const raw = loadLS('ome_cskh_duyen') || {}, out = {};
  Object.keys(raw).forEach(function(ph){ const v = raw[ph]; out[ph] = Array.isArray(v) ? v : (v && typeof v === 'object' ? [v] : []); });
  return out;
})();
let cskhMeta = loadLS('ome_cskh_duyen_meta') || { found: null, total: 0, noPhone: 0 };
// Tập SĐT có trong sheet "dữ liệu đơn" (nguồn của Báo cáo B) — chỉ dùng để LỌC nguồn ở
// màn hình chính, không kéo chi tiết sản phẩm vào danh sách khách.
let donPhoneSet = new Set(loadLS('ome_don_phones') || []);
let donSaleByPhone = loadLS('ome_don_sale_by_phone') || {}; // { phone: [ten sale,...] } lay tu "dữ liệu đơn", gop vao csSet de phan quyen CS
let donLastDateByPhone = loadLS('ome_don_last_date') || {}; // { phone: 'yyyy-mm-dd' } ngay mua gan nhat tu Pos (cot "Ngày mua gần nhất")
let donStatsByPhone = loadLS('ome_don_stats') || {};
let _posStatsOn = Object.keys(donStatsByPhone).length > 0;   // true = da co thong ke Pos -> DOANH THU/TONG DON CHI TINH THEO POS (KH khong co don Pos = 0); false (GAS cu chua deploy) -> tam dung Base   // { phone: {n, rev} } tong don + doanh thu POS (bo hoan) -- KH co don Pos thi tinh tong theo Pos, bo qua Base
let donOrderCountByPhone = loadLS('ome_don_order_count') || {}; // { phone: so don } lay tu "dữ liệu đơn" — dung de phan loai hang KH (VIP/Than thiet/...)
let schedules = loadLS('ome_sched') || [];
let currentPhone = null;
let currentTier = 'all', currentCare = 'all', currentZalo = 'all', currentBrand = 'all', currentCS = 'all';
let schedOffset = 0;
let currentDpTab = 'care';
// ── NHÚNG SẴN GS URL Ở ĐÂY — admin điền 1 lần, nhân viên không cần làm gì ──
// Backend CRM web đi qua Cloudflare Worker (cache các action đọc, chuyển tiếp mọi thứ còn lại tới Apps Script; xem cloudflare/README-vi.md).
// LÙI LẠI khi Worker lỗi/quá hạn mức: đổi dòng dưới về URL Apps Script cũ ngay phía dưới (GAS_URL_DIRECT) rồi push.
const GAS_URL_DIRECT = 'https://script.google.com/macros/s/AKfycbx3QT6YIzQ7SQEwQPkljVeEdmTSBQQSxtTp2hTFYOeCKB_K4BHcUTSLi54LlmB9q_E6sQ/exec';
// TAM LUI 2026-10-10: Worker tra loi 520 (CRM khong tai duoc du lieu) -> goi thang Apps Script. Bat lai Worker: dat FIXED_GS_URL = WORKER_URL sau khi kiem tra Cloudflare (Metrics / han muc 100.000 request/ngay).
const WORKER_URL = 'https://duyen-crm-cache.duyenhoang91-tl.workers.dev'; // Worker cache (cloudflare/worker.mjs)
// Mac dinh goi THANG Apps Script. Thu Worker tren 1 may (khong anh huong may khac): mo CRM voi ?worker=1 (nho trong may do); ?worker=0 de tat.
let FIXED_GS_URL = WORKER_URL; // BAT LAI Worker mac dinh (2026-10-10) de kiem tra lai sau khi Cloudflare da them bien GAS_URL; ?worker=0 -> goi thang Apps Script tren may do
try {
  const _wp = new URLSearchParams(location.search).get('worker');
  if (_wp === '0') localStorage.setItem('ome_use_worker', '0');
  else if (_wp === '1') localStorage.removeItem('ome_use_worker');
  if (localStorage.getItem('ome_use_worker') === '0') FIXED_GS_URL = GAS_URL_DIRECT;
} catch (e) { /* localStorage bi chan -> giu goi thang */ }
let gsUrl = FIXED_GS_URL || loadLS('ome_gs_url') || '';
// ── Moi request toi GAS (buoc 3b bao mat, 2026-10-11): kem src=web + token phien (neu da dang nhap) de GAS ghi log "request khong token"
// (xem docs/SECURITY-PLAN.md). Chua chan gi: GAS van chay nhu cu neu thieu token.
// ── Tai khoan TEST: moi request kem demoToken (server chi cho xem bao cao, cat 5 dong, chan ghi).
// Khong gan demoToken cho action=users (man hinh dang nhap can doc danh sach tai khoan truoc khi co token).
(function(){
  var _origFetch = window.fetch.bind(window);
  // Chen khoa vao dau JSON bang noi chuoi (khong JSON.parse/stringify lai: body co the vai MB, vd replaceOrders). Hop le vi body luon bat dau bang "{".
  function _injectBody(body, extra) {
    if (typeof body !== 'string' || body.charAt(0) !== '{') return body;
    var rest = body.slice(1);
    return '{' + extra + (/^\s*\}/.test(rest) ? '' : ',') + rest;
  }
  window.fetch = function(u, o){
    var _isGs = false;
    try {
      if (typeof u === 'string' && gsUrl && u.indexOf(gsUrl) === 0) {
        _isGs = true;
        var tok = localStorage.getItem('ome_demo_token');
        var st = localStorage.getItem('ome_sess_token');
        // Token phien het han (7 ngay): khi GAS bat chan xac thuc, moi request se bi tu choi -> dua nguoi dung ve man hinh dang nhap 1 lan thay vi bao loi chung chung.
        if (st && !tok) {
          var _ex = Number(localStorage.getItem('ome_sess_exp') || 0);
          if (_ex && _ex < Date.now()) {
            localStorage.removeItem('ome_sess_token'); localStorage.removeItem('ome_sess_exp'); st = '';
            if (!window._sessExpiredShown && typeof _showLogin === 'function') { window._sessExpiredShown = true; try { _showLogin(); if (typeof toast === 'function') toast('Phiên đăng nhập đã hết hạn — đăng nhập lại nhé.'); } catch(eX){} }
          }
        }
        if (o && o.method && String(o.method).toUpperCase() === 'POST') {
          if (tok) {
            try { var b = JSON.parse(o.body); b.demo = tok; o = Object.assign({}, o, { body: JSON.stringify(b) }); } catch(e1){}
          }
          var ex = '"src":"web"' + (st ? ',"token":' + JSON.stringify(st) : '');
          o = Object.assign({}, o, { body: _injectBody(o.body, ex) });   // khoa da co trong body (vd saveUsers.token) se thang vi nam sau
        } else {
          var add = [];
          if (tok && u.indexOf('action=users') === -1) add.push('demo=' + encodeURIComponent(tok));
          if (!/[?&]src=/.test(u)) add.push('src=web');
          if (st && !/[?&]token=/.test(u)) add.push('token=' + encodeURIComponent(st));
          // Khach nap qua o tim kiem (ngoai pham vi, js/29 _pullSearchCustomer_): mo ho so can lookup/donOrdersByPhone/cskhDetail -> kem via=search de server khong chan
          if (window._oosPhones && /[?&]action=(lookup|donOrdersByPhone|cskhDetail)(&|$)/.test(u) && !/[?&]via=/.test(u)) {
            var _mm = u.match(/[?&]phone=([^&]*)/);
            if (_mm) { var _pp0 = decodeURIComponent(_mm[1]), _pp = (typeof normPhone === 'function' ? normPhone(_pp0) : '') || _pp0; if (window._oosPhones[_pp]) add.push('via=search'); }
          }
          if (add.length) u += (u.indexOf('?') > -1 ? '&' : '?') + add.join('&');
        }
      }
    } catch(e0){}
    var _p = _origFetch(u, o);
    // CHAN DOAN (2026-10-26): moi phan hoi loi (502/404/...) tu Worker/GAS ghi 1 dong console.error KEM NOI DUNG loi (vd {"error":"Khong ket noi duoc GAS: ..."}),
    // de app Android (onConsoleMessage -> o 'Chan doan') va F12 thay duoc LY DO that thay vi chi 'HTTP 502'. Da cat token khoi URL. Khong anh huong ket qua tra ve.
    if (_isGs) _p.then(function(r){
      if (r && !r.ok) r.clone().text().then(function(t){ console.error('HTTP ' + r.status + ' ' + String(u).replace(/(token|demo|adminKey)=[^&]*/g, '$1=…').slice(0, 200) + ' → ' + String(t).replace(/\s+/g, ' ').slice(0, 200)); }).catch(function(){});
    }, function(){});
    return _p;
  };
})();
// ── Tắt thông báo (toast) liên quan đồng bộ Google Sheets ──
// Đặt = true nếu muốn bật lại các thông báo "đang đồng bộ / đã đồng bộ".
let SHOW_SYNC_TOASTS = false;
// ── Phạm vi theo CS đang chọn ở "Lọc theo CS" ──
let _csFilterMode = 'both';   // 'both' | 'seller' (CS phụ trách) | 'care' (CS chăm sóc)
// Column filters
let colFilters = { name: new Set(), tier: new Set(), hang: new Set(), care: new Set(), zalo: new Set(), product: new Set(), cs: new Set(), careCS: new Set(), source: new Set(), sched: new Set(), lastact: new Set(), tacdong: new Set(), bcstatus: new Set(), lastpos: new Set() };
let _colDdActive = null;

// Advanced filters state
let advFilters = {
  cs: new Set(), products: new Set(), sources: new Set(),
  careStatus: new Set(), zaloStatus: new Set(),
  // Trường tự tạo: { '<id trường>': Set(giá trị đã chọn) } — khách khớp nếu giá trị nằm trong Set
  custom: {},
  yearFrom: '', monthFrom: '', yearTo: '', monthTo: ''
};

// Ẩn/hiện HẲN sidebar bộ lọc KH bên trái (khác toggleSidebar ở trên — cái đó chỉ dành cho
// off-canvas mobile). Dùng ở màn "Báo cáo doanh số" để nhường chỗ cho biểu đồ khi cần chụp màn
// hình gửi báo cáo — bấm lại để hiện lại bình thường.
var _srSidebarHidden = false;
let _lastCareText = null, _lastOrdersText = null, _lastDonText = null, _lastCkText = null, _lastCareLeadsText = null;
let _cskhPulledAt = 0, _assignPulledAt = 0;
// DELTA SYNC CareData: nhip 3s chi xin cac dong co updated > _careSince (server doc 1 cot thay vi ca sheet); keo FULL moi 5 phut
// (bat dong bo dong bi xoa/sua tay tren Sheet khong co 'updated') va khi bam Sync thu cong / lan dau. Server cu khong biet 'since'
// se tra FULL -> client tu nhan ra (khong co d.delta) va xu ly nhu truoc.
let _careSince = '', _careFullAt = 0, _careMaxUpd = '', _careLSTimer = null;
const CARE_FULL_EVERY_MS = 300000;
// Kéo nguồn CSKH-Duyên (bản nhẹ [phone,name]) — tách riêng để dùng được cả ở nhịp kéo đơn lẫn nhịp thường.
// Trả true nếu danh sách vừa được thay mới (cần dựng lại danh sách KH). Lỗi thì GIỮ NGUYÊN dữ liệu cũ và
// báo rõ trên banner (trước đây chỉ console.warn nên CRM âm thầm chỉ còn vài nghìn khách từ DT TỔNG).
let _cskhLastTry = 0, _cskhFailCount = 0, _cskhBannerOn = false;
// ── CACHE BỀN (IndexedDB) CHO DỮ LIỆU LỚN: nguồn CSKH-Duyên (~134k SĐT) + đơn hàng DT TỔNG ───────────────────────
// NGUYÊN NHÂN GỐC lỗi "CRM chỉ hiện vài nghìn / vài chục khách dù data đã ~134k": 2 nguồn này KHÔNG được lưu ở máy
// (CSKH-Duyên vượt hạn mức localStorage ~5MB; đơn hàng chỉ nằm trong bộ nhớ trang) → mỗi lần mở/F5 trang, CRM chỉ có khách từ
// "Chăm sóc" (vài chục) cho tới khi GAS trả được action=orders / cskhDuyenLite. Khi GAS trả HTML lỗi (404 / quá tải / hết
// thời gian — thỉnh thoảng xảy ra lúc nhiều CS cùng mở) thì danh sách kẹt ở số rất nhỏ cho tới lần thử lại thành công.
// Nay lưu bản kéo gần nhất vào IndexedDB (không giới hạn 5MB): mở trang là có đủ khách ngay, GAS lỗi vẫn giữ nguyên danh
// sách đầy đủ (có thể cũ vài phút) thay vì tụt về vài chục khách; bản mới từ GAS luôn ghi đè khi kéo được.
let _cskhIdbTried = false, _cskhFromCache = false, _ordersLoadedNet = false, _ordersCacheUsed = false;
let _idbConn_ = null;   // dùng chung 1 kết nối cho cả phiên (không mở lại ở mỗi lần đọc/ghi)
let _autoSyncFailCount = 0;
let _filterDebounceTimer = null;
// ═══════════════════════════════════════════════════════
//  VIRTUAL TABLE — chỉ render ~50-100 dòng đang nhìn thấy.
//  Xử lý mượt 39.000+ KH vì DOM luôn nhỏ bất kể cuộn sâu.
// ═══════════════════════════════════════════════════════
// Chiều cao 1 dòng (px) PHẢI khớp CSS: 58 (css/01) máy tính; ≤640px là thẻ khách 88 (css/16). Cùng điều kiện matchMedia với CSS; đổi cỡ màn hình thì vẽ lại cửa sổ ảo.
function _vtRowH_(){ try { return window.matchMedia('(max-width:640px)').matches ? 88 : 58; } catch(e){ return 58; } }
let VT_ROW_H = _vtRowH_();
window.addEventListener('resize', function(){ var h = _vtRowH_(); if (h === VT_ROW_H) return; VT_ROW_H = h; try { if (typeof _renderVirtualWindow === 'function') _renderVirtualWindow(true); } catch(e){} });
const VT_BUFFER = 12;      // số dòng đệm trên/dưới khung nhìn
let _vt = { list: [], raf: null, bound: false, lastStart: -1, lastEnd: -1 };

let _schedOpenDay = null; // ngày đang mở trong accordion

// ═══════════════════════════════════════════════════════
//  DETAIL PANEL
// ═══════════════════════════════════════════════════════
// ── Tự làm mới panel chi tiết KH khi có dữ liệu mới từ nguồn khác (vd: Zalo AI extension) ──
let _dpDirty = false; // true nếu người dùng đang gõ dở trong panel (tránh ghi đè mất dữ liệu chưa lưu)
(function _initDpDirtyWatcher(){
  const dpBody = document.getElementById('dp-body');
  if (dpBody) {
    dpBody.addEventListener('input', () => { _dpDirty = true; });
    dpBody.addEventListener('change', () => { _dpDirty = true; });
  }
})();
// ---- Lich su dat hang: KH da co don POS -> chi hien don Pos, bo qua don Base (yeu cau Duyen 2026-10-06) ----
// Pos la chuan (don len Base da co tren Pos). Don Pos lay LUOI theo SDT qua action=donOrdersByPhone khi CS mo tab Lich su.
var _posOrdersCache = {};    // phone -> mang don Pos
var _posOrdersState = {};    // phone -> 'loading' | 'done' | 'fail'
var _baseOrdersCache = {};   // phone -> mang don Base gan day (donOrdersByPhone.baseOrders) — hien canh don Pos
// Khối "CSKH-Duyên" ở tab Tổng quan: thông tin khách từ sheet thứ 3 (mỗi dòng 1 khối nếu trùng SĐT).
// Chỉ hiện trường CÓ giá trị. (Không có CCCD/MST cá nhân — backend không đọc cột đó.)
// ---- Chi tiet CSKH-Duyen tai LUOI (lazy) -- chi tai khi CS mo ho so 1 khach co trong sheet CSKH-Duyen ----
// syncFromGS chi keo ban 'lite' {name,tier} (action=cskhDuyenLite) de CRM khong lag voi ~134k dong. Day du 17 truong (dia chi,
// cong ty, email, ghi chu...) chi lay cho DUNG 1 SDT qua action=lookup (backend findCskhRowsByPhone_ doc index nhe + vai dong).
var _cskhDetailCache = {};   // phone -> MANG dong day du
var _cskhDetailState = {};   // phone -> 'loading' | 'done' | 'fail'  (moi SDT chi tai 1 lan/phien, tranh vong lap khi loi)
document.addEventListener('click', function(e){
  var combo = (e.target && e.target.closest) ? e.target.closest('.cs-assign-combo') : null;
  if (!combo) csAssignClose();
});

let _nickZaloList = _loadNickZaloList();
_syncNickZaloListFromGAS().then(function(list){ _nickZaloList = list || []; });

// ═══════════════════════════════════════════════════════
//  SDT ZALO — SDT khach dang dung de ket ban Zalo (2026-09, thay the "Nick Zalo" rieng cua
//  Pancake, vi khach tren Pancake ket ban Zalo bang nhieu SDT/tai khoan khac nhau, khong co
//  dinh 1 Page nen theo doi theo "nick" khong con dung). Moi khach co 1 MANG cac SDT (co the
//  doi/them theo thoi gian), CS tu go SDT moi hoac chon nhanh SDT chinh cua khach.
//  Cot luu: zaloPhones trong CareData — KHAC HOAN TOAN nickZalos (van giu nguyen rieng cho
//  Zalo AI dinh tuyen gui hang loat theo tai khoan doi ngu, khong dong vao o day).
//  Admin dieu khien qua 2 setting chung (giong nickZaloList): zaloPhoneFieldLocked (khoa han
//  ca truong) va zaloPhoneSaleCanAdd (Sale co duoc tu them SDT khong, mac dinh CO).
// ═══════════════════════════════════════════════════════
let _zaloPhoneFieldLocked = false;
let _zaloPhoneSaleCanAdd = true; // mac dinh: Sale duoc phep them (dung yeu cau ban dau)
_syncZaloPhoneSettingsFromGAS();

// ── Auto lịch chăm sóc (+7/+14/+1t/+2t từ ngày đặt) ──
//   • landipage/messenger/capture/web: áp dụng từ tháng 5/2026 trở đi
//   • data đảo renew: chỉ giữ auto cho đơn tháng 6/2026 (đã bỏ quy tắc theo tháng hiện tại)
var DATA_DAO_SOURCES = ['data đảo renew','data dao renew'];

// Nguồn khách mới cần auto lịch CS (+7/+14/+1t/+2t) — áp dụng từ tháng 5/2026 trở đi
var NEW_LEAD_SOURCES = ['landipage','landing','messenger','capture','web'];
// ── Đưa mốc auto GẦN NHẤT sắp tới của mỗi khách vào ô Hẹn (schedHen) ──
//   → để extension Zalo AI (chỉ đọc schedHen) nhìn thấy lịch auto.
//   KHÔNG đè lịch "Hẹn mua" khách tự đặt tay: chỉ ghi khi ô trống hoặc
//   do chính auto ghi trước đó (nhận diện qua tiền tố AUTO_HEN_TAG).
var AUTO_HEN_TAG = '⟳ auto';
// Bộ lọc theo TRƯỜNG TỰ TẠO ở sidebar (thay cho khối "Thương hiệu" cũ).
// GIỮ NGUYÊN TÊN HÀM updateBrandList để mọi chỗ đang gọi sẵn (setCSFilterMode, onCSFilterChange,
// đăng nhập, sync...) vẫn hoạt động, không phải sửa rải rác.
let currentCF = {};   // { '<id trường>': 'giá trị đang lọc' } — không có khoá = không lọc trường đó
// ── Ô "Lọc theo CS" có tìm kiếm (gõ tên) — MULTI-SELECT: click 1 tên = TICK/BỎ TICK, dropdown
//    KHÔNG đóng lại để chọn tiếp tên khác (giống hệt combo chọn nhiều Sale ở Báo cáo doanh số).
let csComboData = [{value:'all', label:'— Tất cả CS —', count:0}];
let _csComboIdx = -1;
// Đóng danh sách khi bấm ra ngoài
document.addEventListener('click', function(e){
  const combo = document.getElementById('cs-combo');
  if (combo && !combo.contains(e.target)) csComboClose();
});
// ═══════════════════════════════════════════════════════
//  BADGE HELPERS
// ═══════════════════════════════════════════════════════
// ---- PHAN HANG KH theo DOANH THU luy ke (yeu cau Duyen 2026-10-06) ----
// < 15tr: Khach thuong | 15 -> <30tr: Than thiet | 30 -> <50tr: Vip | >= 50tr: Super VVip
// (khac cot 'Phan loai' = theo SO DON Pos). Doanh thu = c.totalRevenue = CHI THEO POS (bo don hoan; KH khong co don Pos = 0) -- xem _custRev_.
// GAS auto-assign (_aaLoadCustomers_) dung CUNG nguong -- doi o day thi doi ca _aaHangKey_ trong gas_v13.js.
var HANG_KEYS = ['thuong','tt','vip','super'];
var HANG_LABEL = { thuong:'Khách thường', tt:'Ưu tiên', vip:'Vip', super:'Super VVip' };
// ═══════════════════════════════════════════════════════
//  NHẮC HẸN — thông báo góc dưới phải màn hình
// ═══════════════════════════════════════════════════════
// Dien thoai (<=640px): mac dinh THU thanh chuong co so. NGUYEN NHAN GOC: bang nhac hen mo san che 1/3 duoi man hinh, de len dung nut dang can bam.
let _reminderPanelOpen = !(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(max-width:640px)').matches);
let _reminderTimer = null;
// parseVNDate_: đọc chuỗi ngày dạng "dd/MM/yyyy" hoặc "dd/MM/yyyy HH:mm" mà backend
// (readAllOrders_/readDTTong_ trong gas_v13.js) trả về cho các trường ngày của đơn hàng.
// KHÔNG dùng new Date(chuỗi) trực tiếp như parseDate() bên dưới — JS sẽ hiểu nhầm chuỗi kiểu
// MM/DD/YYYY, sai âm thầm với các ngày ≤12 (vd "01/07/2026" bị hiểu nhầm thành 7 tháng 1 thay
// vì đúng là 1 tháng 7). Dùng offset VN cố định +7 (không phụ thuộc múi giờ trình duyệt của
// từng người dùng), khớp đúng cách backend đã tính ở _vnMidnight_/parseVNDate_ (gas_v13.js).
// (Fix 20/09/2026: hàm này trước đây bị GỌI Ở FRONTEND nhưng CHƯA TỪNG ĐƯỢC ĐỊNH NGHĨA ở đây —
// chỉ tồn tại bên backend — khiến mọi lần tải đơn hàng báo lỗi "parseVNDate_ is not defined"
// và toàn bộ danh sách KH/đơn bị rớt xuống chỉ còn vài KH tự thêm tay.)
var VN_OFFSET_MS_ = 7 * 3600 * 1000;
// ── Đoán tên khách từ nội dung cột "Sản phẩm" (DT TỔNG) — NV gõ tay tự do, không theo
// khuôn cố định: có đơn ghi "Tên Sđt Địa chỉ...", có đơn ghi "Địa chỉ Sđt ... Tên Nhắn...",
// có đơn chỉ toàn địa chỉ/ghi chú gộp đơn không hề có tên. Dùng CHỈ để HIỂN THỊ tự động
// trong danh sách khi khách chưa có tên thật ở đâu cả — KHÔNG ghi lại vào CareData/DT TỔNG
// (tránh đoán sai làm hỏng dữ liệu gốc). Giống hệt logic phía backend (gas_v13.js) để khớp
// kết quả nếu sau này có đối chiếu.
var NAME_ADDR_KEYWORDS_RE = /\b(đường|phố|phường|xã|quận|huyện|thành phố|tỉnh|ngõ|ngách|khu|tổ|ấp|thôn|xóm|số nhà|tòa|chung cư|đc|địa chỉ)\b/i;
var NAME_MERGE_LABEL_RE = /^(gộp\s*(đơn|cùng)|ghép\s*đơn|địa chỉ)/i;
var NAME_ALLOWED_CHARS_RE = /^[a-zA-ZÀ-ỹ\s.'-]+$/;
// ═══════════════════════════════════════════════════════
//  TÍCH ĐIỂM KH: 1% giá trị đơn (1 điểm = 1.000đ). VD đơn 5.900.000đ -> 59 điểm = 59k.
//  Điểm TIÊU lấy từ GHI CHÚ ĐƠN: "Tích điểm: tiêu 50k" -> trừ 50 điểm (50k). Còn lại = đã tích - đã tiêu.
// ═══════════════════════════════════════════════════════
var PTS_RATE = 0.01, PTS_VALUE = 1000;
// Column visibility state
// Mặc định chỉ 7 cột chính (Ngày mua, Khách, Phân loại, Tình trạng CS, Đơn/DT, CS phụ trách, Lịch kế tiếp); cột khác bật ở nút "📋 Cột hiển thị".
// Ai đã từng bật/tắt cột thì giữ nguyên bố cục đã lưu (localStorage + tài khoản).
const _colVisDefault = { lastpos:true, name:true, tier:true, hang:false, level:false, care:true, zalo:false, order:true, product:false, cs:true, source:false, note:false, sched:true, lastact:false, tacdong:false, carecs:false, bcstatus:false };
const colVisible = Object.assign({}, _colVisDefault, loadLS('ome_col_visible') || {});

// ── Tab chính (Dashboard/Quản lý Team/Nhật ký/Báo cáo doanh số/Báo cáo Pancake/KPI
// Pancake) ẩn/hiện được theo Ý THÍCH TỪNG NGƯỜI, lưu theo TÀI KHOẢN đăng nhập — cùng
// cơ chế với "cột hiển thị" (colVisible/_pullColVisibleForAccount) ở trên, chỉ đổi
// đối tượng áp dụng từ cột bảng sang tab. Mặc định TẤT CẢ đang hiện (giữ hành vi cũ
// cho ai chưa từng đụng vào cài đặt này); tab nào bị Cline thêm mới sau này cũng tự
// hiện luôn (chỉ ẩn khi người dùng CHỦ ĐỘNG bỏ tích).
const _tabVisDefault = { dashboard:true, team:true, audit:true, salesreport:true, pancake:true, kpipancake:true };
const tabVisible = Object.assign({}, _tabVisDefault, loadLS('ome_tab_visible') || {});
// ═══════════════════════════════════════════════════════
//  PHÂN QUYỀN XEM MENU (Admin gán qua modal "🔑 Tài khoản") — khác với "☰ Menu" ở trên
//  (đó là NGƯỜI DÙNG tự sắp xếp thẩm mỹ cho mình). Đây là ADMIN khoá cứng: nhân viên
//  KHÔNG tự bật lại được các mục bị giới hạn, kể cả qua thao tác client.
// ═══════════════════════════════════════════════════════
var _PERM_TAB_DEFS = [
  { id:'overview',     label:'Tổng quan' },
  { id:'tab-kh',       label:'Danh sách KH' },
  { id:'tab-schedule', label:'Lịch chăm sóc' },
  { id:'tab-overdue',  label:'Quá hạn' },
  { id:'tab-mydata',   label:'Data của tôi' },
  { id:'tab-zaloai',   label:'Zalo AI' },
  { id:'tab-chat',     label:'Chat (Social)' },
  { id:'tab-media',    label:'Thư viện (ảnh/ghi âm/mẫu tin)' },
  { id:'tab-teamchat', label:'Chat nội bộ' },
  { id:'tab-task',     label:'Công việc' },
  { id:'dashboard',    label:'Dashboard' },
  { id:'team',         label:'Quản lý Team' },
  { id:'audit',        label:'Nhật ký' },
  { id:'salesreport',  label:'Báo cáo doanh số' },
  { id:'pancake',      label:'Báo cáo Pancake' },
  { id:'kpipancake',   label:'KPI Pancake' },
  { id:'mktchecklist', label:'Checklist MKT' },
  { id:'dailybrief',   label:'Báo cáo ngày' },
  { id:'uploaddata',   label:'Up dữ liệu' }
];
let _lastActSortDir = 0; // 0=off, 1=asc(oldest first), -1=desc(newest first)
let _lastPosSortDir = 0; // 0=off, 1=asc(mua lâu nhất trước), -1=desc(mua gần nhất trước)
document.addEventListener('click', e=>{
  if (!e.target.closest('.col-dropdown') && !e.target.closest('th.filterable')) {
    document.querySelectorAll('.col-dropdown').forEach(d=>d.classList.remove('open'));
    _colDdActive = null;
  }
});

document.addEventListener('click', function(e){
  var w = document.getElementById('tacvu-wrap');
  if (w && !w.contains(e.target)) closeTacVuMenu();
});
document.addEventListener('keydown', function(e){ if (e.key === 'Escape') closeTacVuMenu(); });

// Danh sách gốc (chưa lọc theo search) của nhóm chip CS, dùng để filterAdvChipList tìm lại
const _advChipCache = { cs: [] };
let _advAssignReopenAfterFilter = false; // true = Loc nang cao dang duoc mo tu ben trong modal Chia data

// ── INIT ──
// Vòng xoay "Đang tải dữ liệu…" (html.ev-boot, xem index.html) tắt khi lần đồng bộ ĐẦU TIÊN kết thúc (thành công hay lỗi);
// chưa kết nối Google Sheets thì không có gì để chờ -> tắt ngay để hiện màn "Tải file Excel" thật.
if (gsUrl) {
  (function(){
    var _origSync = syncFromGS, _first = true;
    syncFromGS = async function(){
      try { return await _origSync.apply(this, arguments); }
      finally { if (_first) { _first = false; if (window._evBootDone) window._evBootDone(); } }
    };
  })();
} else if (window._evBootDone) { window._evBootDone(); }
if (gsUrl) {
  updateGsPill(true);
  show('syncbtn');
  // Sync ngay khi mở app (kéo cả đơn hàng + CS)
  syncFromGS({ pullOrders: true }).catch(() => {});
  // Kéo riêng chiến dịch (không phụ thuộc order lớn) — đảm bảo không mất khi mở lại
  if (typeof pullAssignHistory === 'function') pullAssignHistory().catch(() => {});
  if (typeof pullBroadcastHistory === 'function') pullBroadcastHistory().catch(() => {});
}

// ── AUTO SYNC MỖI 5 GIÂY (chỉ khi tab visible, không spam khi lỗi) ──
// Tăng 3s -> 5s theo yêu cầu: mỗi tick/tab gọi GAS 2 request (customers + careLeads); giảm ~40% tải khi nhiều CS cùng mở.
const AUTO_SYNC_MS = 5000;
const ORDERS_PULL_EVERY_TICKS = 9;   // 9 tick x 5s = 45s kéo lại đơn hàng đầy đủ (khớp TTL cache action=orders ở GAS)
let _autoSyncTimer = null;
let _autoSyncRunning = false;
let _autoSyncTick = 0;

window.addEventListener('load', () => {
  if (gsUrl) {
    _autoSyncTimer = setTimeout(autoSyncLoop, AUTO_SYNC_MS);
  }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && gsUrl && !_autoSyncTimer) {
    _autoSyncTimer = setTimeout(autoSyncLoop, 500);
  }
});

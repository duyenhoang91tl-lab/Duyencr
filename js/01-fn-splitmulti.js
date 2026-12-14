// Mo phong var-hoisting cua khoi script goc (da tach file): khai bao truoc cac bien var dung o cac file sau.
var _srSidebarHidden, _posOrdersCache, _posOrdersState, _cskhDetailCache, _cskhDetailState, DATA_DAO_SOURCES, NEW_LEAD_SOURCES, AUTO_HEN_TAG, HANG_KEYS, HANG_LABEL, VN_OFFSET_MS_, NAME_ADDR_KEYWORDS_RE, NAME_MERGE_LABEL_RE, NAME_ALLOWED_CHARS_RE, PTS_RATE, PTS_VALUE, _PERM_TAB_DEFS;

// ═══════════════════════════════════════════════════════
//  CONSTANTS
// ═══════════════════════════════════════════════════════
// BUG FIX: splitMulti_ duoc dung o vai cho (careCSSet, _schedResponsibleCS) trong chinh
// script nay nhung truoc day CHUA duoc dinh nghia o phia client — ham cung ten chi ton tai
// trong ban sao code backend (khoi tham khao "Copy Apps Script Code", khong thuc thi trong
// trinh duyet) — gay loi "splitMulti_ is not defined" khi Auto-sync chay. Dinh nghia lai
// dung y het logic ben backend de dung o day.
// Token chỉ gồm số/dấu ("8", "13", "#8") hoặc "STT 8" là số thứ tự Pancake, KHÔNG phải tên sale — cùng quy tắc với _isNumericTag_ ở gas_v13.js.
function isNumTagSale_(x){ var t = String(x == null ? '' : x).trim(); return /^[#\d\s.,\-\/()]+$/.test(t) || /^stt\s*[#\d.\s]+$/i.test(t); }
function splitMulti_(str, delimiter) {
  if (!str && str !== 0) return [];
  var s = String(str);
  if (!s.trim()) return [];
  return s.split(delimiter).map(function(x){ return x.trim(); }).filter(function(x){ return x !== ''; });
}
// Migration: nếu localStorage lưu string[] cũ → chuyển thành tree phẳng
function _migrateCareStatusIfNeeded(raw) {
  if (!raw) return null;
  // Nếu là mảng thuần string[] → wrap mỗi item thành leaf node
  if (Array.isArray(raw) && raw.length > 0 && typeof raw[0] === 'string') {
    return raw.map(function(s) { return { label: s, value: s }; });
  }
  // Đã là tree
  if (Array.isArray(raw) && raw.length > 0 && typeof raw[0] === 'object') return raw;
  return null;
}

// CARE_STATUS flat array — tự động derive từ CARE_STATUS_TREE (backward-compat với mọi nơi dùng CARE_STATUS)
function _flatCareStatusValues() {
  var out = [];
  CARE_STATUS_TREE.forEach(function(node) {
    if (node.children) {
      node.children.forEach(function(child) { if (child.value) out.push(child.value); });
    } else {
      if (node.value) out.push(node.value);
    }
  });
  return out;
}
function _syncCareStatusFlat() {
  CARE_STATUS.length = 0;
  _flatCareStatusValues().forEach(function(v) { CARE_STATUS.push(v); });
}

// Kéo bản mới nhất từ GSheets lúc tải trang (giống hệt cơ chế nickZaloList) — để CS khác cũng
// thấy đúng cây trạng thái mà Admin vừa sửa, không chỉ đúng trên máy người bấm Lưu.
async function _syncKhStatusTreeFromGAS() {
  if (!gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=khStatusTree', {redirect:'follow'});
    var data = await r.json();
    if (data && data.value) {
      var tree = JSON.parse(data.value);
      if (Array.isArray(tree) && tree.length) {
        CUSTOMER_STATUS_TREE.length = 0;
        tree.forEach(function(n){ CUSTOMER_STATUS_TREE.push(n); });
        saveLS('ome_kh_status_tree', CUSTOMER_STATUS_TREE);
        // Refresh dropdown nếu đang mở form khi đồng bộ xong
        var sel = document.getElementById('cs-kh-status');
        if (sel) { var cur = sel.value; sel.innerHTML = _buildCustStatusOptions(cur); }
      }
    }
  } catch(e) { /* giữ nguyên bản local nếu lỗi mạng/parse */ }
}
// ── Mốc màu "Tỷ lệ chốt" nhiều mức (yêu cầu Duyên 2026-10-14: tự thêm/bớt, vd 5 mức 5 màu theo % khác nhau) ──
// Dạng lưu: { levels: [ {from:0,color:'#dc2626'}, {from:2,color:'#d97706'}, {from:11,color:'#16a34a'} ] } — mức i áp dụng cho tỷ lệ >= from của nó
// (và < from của mức kế tiếp); mức đầu luôn từ 0; 2–8 mức. Dạng CŨ { red, green } (đỏ < red, vàng red..green, xanh > green) được đổi tự động:
// tỷ lệ hiển thị là SỐ NGUYÊN nên "> green" = ">= floor(green)+1" → kết quả màu y hệt trước đây.
var CLOSE_RATE_DEFAULT_LEVELS = [{ from: 0, color: '#dc2626' }, { from: 2, color: '#d97706' }, { from: 11, color: '#16a34a' }];
var CLOSE_RATE_MAX_LEVELS = 8, CLOSE_RATE_MIN_LEVELS = 2;
function _crLevelsDefault_() { return JSON.parse(JSON.stringify(CLOSE_RATE_DEFAULT_LEVELS)); }
function _crNormalize_(t) {
  var raw = null;
  if (t && Array.isArray(t.levels)) raw = t.levels;
  else if (t && typeof t.red === 'number' && typeof t.green === 'number') {
    raw = [{ from: 0, color: '#dc2626' }, { from: t.red, color: '#d97706' }, { from: Math.floor(t.green) + 1, color: '#16a34a' }];
    if (t.red <= 0) raw.shift();   // mốc đỏ = 0 nghĩa là KHÔNG có mức đỏ (không tỷ lệ nào < 0): bỏ mức đỏ rỗng, vàng bắt đầu từ 0
  }
  if (!raw) return { levels: _crLevelsDefault_() };
  var lv = raw.map(function (x) { return { from: Number(x && x.from), color: String((x && x.color) || '') }; })
    .filter(function (x) { return isFinite(x.from) && x.from >= 0 && x.from <= 100 && /^#[0-9a-fA-F]{6}$/.test(x.color); })
    .sort(function (a, b) { return a.from - b.from; });
  var uniq = []; lv.forEach(function (x) { if (!uniq.length || x.from > uniq[uniq.length - 1].from) uniq.push(x); });
  if (uniq.length < CLOSE_RATE_MIN_LEVELS || uniq.length > CLOSE_RATE_MAX_LEVELS) return { levels: _crLevelsDefault_() };
  uniq[0].from = 0;
  return { levels: uniq };
}
function _crColorFor_(p) {
  var lv = (CLOSE_RATE_THRESHOLDS && CLOSE_RATE_THRESHOLDS.levels) || CLOSE_RATE_DEFAULT_LEVELS;
  for (var i = lv.length - 1; i >= 0; i--) if (p >= lv[i].from) return lv[i].color;
  return lv[0].color;
}
async function _syncCloseRateThresholdsFromGAS() {
  if (!gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=closeRateThresholds', {redirect:'follow'});
    var data = await r.json();
    if (data && data.value) {
      var t = JSON.parse(data.value);
      if (t && (Array.isArray(t.levels) || (typeof t.red === 'number' && typeof t.green === 'number'))) {
        CLOSE_RATE_THRESHOLDS = _crNormalize_(t);
        saveLS('ome_close_rate_thresholds', CLOSE_RATE_THRESHOLDS);
        if (typeof renderSalesReportTab === 'function' && _activeV9Tab === 'salesreport') renderSalesReportTab();
        if (typeof renderKpiPancakeTab === 'function' && _activeV9Tab === 'kpipancake') renderKpiPancakeTab();
      }
    }
  } catch(e) { /* giữ nguyên bản local nếu lỗi mạng/parse */ }
}
async function _saveCloseRateThresholds(levels){
  CLOSE_RATE_THRESHOLDS = _crNormalize_({ levels: levels });
  saveLS('ome_close_rate_thresholds', CLOSE_RATE_THRESHOLDS);
  if (!gsUrl) return;
  try {
    await fetch(gsUrl, { method:'POST', body: JSON.stringify({ action:'setSetting', key:'closeRateThresholds', value: JSON.stringify(CLOSE_RATE_THRESHOLDS) }) });
    logAudit('setting','', '', 'Đổi mốc màu Tỷ lệ chốt: ' + CLOSE_RATE_THRESHOLDS.levels.map(function(l){ return '≥'+l.from+'% '+l.color; }).join(', '));
  } catch(e){ toast('❌ Lưu mốc màu lỗi: ' + e.message); }
}

async function _syncHiddenPageSaleFromGAS() {
  if (!gsUrl) return;
  try {
    // Gọi ĐỒNG THỜI (trước là 2 lần await nối đuôi ≈ 2×3 s): js/59 tự gộp thành 1 getSettings. Lỗi từng khóa không làm mất khóa kia (như bản tuần tự cũ).
    var _hq = await Promise.all(['hiddenChannels', 'hiddenSales'].map(function (k) { return fetch(gsUrl + '?action=getSetting&key=' + k, {redirect:'follow'}).then(function (r) { return r.json(); }).catch(function () { return null; }); }));
    var d1 = _hq[0], d2 = _hq[1];
    if (d1 && d1.value) { var hc = JSON.parse(d1.value); if (Array.isArray(hc)) { HIDDEN_CHANNELS = hc; saveLS('ome_hidden_channels', HIDDEN_CHANNELS); } }
    if (d2 && d2.value) { var hs = JSON.parse(d2.value); if (Array.isArray(hs)) { HIDDEN_SALES = hs; saveLS('ome_hidden_sales', HIDDEN_SALES); } }
    if (typeof renderDashboard === 'function' && _activeV9Tab === 'dashboard') renderDashboard();
    if (typeof renderSalesReportTab === 'function' && _activeV9Tab === 'salesreport') renderSalesReportTab();
  } catch(e) { /* giữ nguyên bản local nếu lỗi mạng/parse */ }
}
async function _saveHiddenPageSale(){
  saveLS('ome_hidden_channels', HIDDEN_CHANNELS);
  saveLS('ome_hidden_sales', HIDDEN_SALES);
  if (!gsUrl) return;
  try {
    await fetch(gsUrl, { method:'POST', body: JSON.stringify({ action:'setSetting', key:'hiddenChannels', value: JSON.stringify(HIDDEN_CHANNELS) }) });
    await fetch(gsUrl, { method:'POST', body: JSON.stringify({ action:'setSetting', key:'hiddenSales', value: JSON.stringify(HIDDEN_SALES) }) });
    logAudit('setting','', '', 'Ẩn khỏi báo cáo chung — Page: '+(HIDDEN_CHANNELS.join(', ')||'(không)')+' | Sale: '+(HIDDEN_SALES.join(', ')||'(không)'));
  } catch(e){ toast('❌ Lưu cài đặt ẩn Page/Sale lỗi: ' + e.message); }
}
async function _syncGoldUnitAmountFromGAS() {
  if (!gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=goldUnitAmount', {redirect:'follow'});
    var data = await r.json();
    var n = Number(data && data.value);
    if (n > 0) { GOLD_UNIT_AMOUNT = n; saveLS('ome_gold_unit_amount', GOLD_UNIT_AMOUNT); }
  } catch(e) { /* giữ nguyên bản local nếu lỗi mạng/parse */ }
}
async function saveGoldUnitAmount(newVal){
  var n = Number(newVal);
  if (!(n > 0)) { toast('⚠️ Đơn giá vàng không hợp lệ.'); return; }
  GOLD_UNIT_AMOUNT = n;
  saveLS('ome_gold_unit_amount', GOLD_UNIT_AMOUNT);
  if (!gsUrl) { toast('✓ Đã lưu đơn giá vàng (local)'); return; }
  try {
    await fetch(gsUrl, { method:'POST', body: JSON.stringify({ action:'setSetting', key:'goldUnitAmount', value: String(n) }) });
    logAudit('setting','', '', 'Đổi đơn giá vàng (Pancake AI): ' + n.toLocaleString('vi-VN') + 'đ / đơn vị');
    toast('✓ Đã lưu và áp dụng đơn giá vàng cho cả team');
  } catch(e){ toast('✓ Đã lưu local — chưa đồng bộ GSheets: ' + e.message); }
}
function openGoldUnitModal(){
  var v = prompt('Đơn giá 1 đơn vị vàng (đ) — áp dụng cho ô "Thêm vàng" bên Pancake AI:', GOLD_UNIT_AMOUNT);
  if (v === null) return;
  saveGoldUnitAmount(v.replace(/[^\d]/g,''));
}

async function _syncFieldLabelsFromGAS() {
  if (!gsUrl) return;
  try {
    // 4 khóa gọi ĐỒNG THỜI (trước là 4 lần await nối đuôi ≈ 4×3 s trên Apps Script); js/59 gộp thành 1 getSettings.
    var _fq = await Promise.all(['fieldLabelCS', 'fieldLabelKH', 'fieldLabelZalo', 'zaloStatusOpts'].map(function (k) { return fetch(gsUrl + '?action=getSetting&key=' + k, {redirect:'follow'}).then(function (r) { return r.json(); }).catch(function () { return null; }); }));
    var d1 = _fq[0], d2 = _fq[1], d3 = _fq[2], d4 = _fq[3];
    if (d1 && d1.value) { FIELD_LABEL_CS = d1.value; saveLS('ome_field_label_cs', FIELD_LABEL_CS); }
    if (d2 && d2.value) { FIELD_LABEL_KH = d2.value; saveLS('ome_field_label_kh', FIELD_LABEL_KH); }
    if (d3 && d3.value) { FIELD_LABEL_ZALO = d3.value; saveLS('ome_field_label_zalo', FIELD_LABEL_ZALO); }
    if (d4 && d4.value) { var arr = JSON.parse(d4.value); if (Array.isArray(arr) && arr.length) { _zaloApplyOpts_(arr); saveLS('ome_zalo_status_opts', ZALO_STATUS.slice()); } }
  } catch(e) {}
  _applyFieldLabels();
}
async function renameBuiltinField(which) {
  var isAdmin = (_authAccount && _authAccount.role === 'admin') || _bootstrapAdmin;
  if (!isAdmin) { toast('Chỉ admin mới đổi tên trường.'); return; }
  var cur = which === 'kh' ? FIELD_LABEL_KH : FIELD_LABEL_CS;
  var name = prompt('Đổi tên hiển thị cho trường này (áp dụng toàn bộ hệ thống sau khi tải lại trang):', cur);
  if (name === null) return;
  name = name.trim();
  if (!name) { toast('Tên không được để trống.'); return; }
  if (which === 'kh') { FIELD_LABEL_KH = name; saveLS('ome_field_label_kh', name); }
  else { FIELD_LABEL_CS = name; saveLS('ome_field_label_cs', name); }
  _applyFieldLabels();
  if (gsUrl) {
    try {
      await fetch(gsUrl, { method:'POST', redirect:'follow',
        body: JSON.stringify({ action:'setSetting', key: which==='kh'?'fieldLabelKH':'fieldLabelCS', value: name }) });
      toast('✓ Đã đổi tên và đồng bộ. Tải lại trang để áp dụng đầy đủ ở mọi nơi.');
    } catch(e) { toast('✓ Đã lưu local — không đồng bộ được GSheets: ' + e.message); }
  } else {
    toast('✓ Đã đổi tên (local). Tải lại trang để áp dụng đầy đủ ở mọi nơi.');
  }
}
// Cập nhật các nhãn TĨNH (không nằm trong hàm render nào, chỉ set 1 lần lúc load trang) —
// những chỗ nằm trong template literal của các hàm render thì tự động đổi ở lần render sau
// (đã dùng biến FIELD_LABEL_CS/FIELD_LABEL_KH trực tiếp), không cần xử lý ở đây.
function _applyFieldLabels() {
  var map = {
    'lbl-fieldcs-adv': FIELD_LABEL_CS, 'lbl-fieldcs-coltoggle': FIELD_LABEL_CS, 'lbl-fieldcs-th': FIELD_LABEL_CS,
    'lbl-fieldcs-help': FIELD_LABEL_CS, 'lbl-fieldkh-help': FIELD_LABEL_KH
  };
  Object.keys(map).forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.textContent = map[id];
  });
}
async function _syncCustomFieldsFromGAS() {
  if (!gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=customFields', {redirect:'follow'});
    var data = await r.json();
    if (data && data.value) {
      var arr = JSON.parse(data.value);
      if (Array.isArray(arr)) {
        CUSTOM_FIELDS.length = 0;
        arr.forEach(function(f){ CUSTOM_FIELDS.push(f); });
        saveLS('ome_custom_fields', CUSTOM_FIELDS);
        // Nếu đang mở panel chi tiết 1 khách → vẽ lại để hiện trường mới admin vừa tạo
        if (typeof currentPhone !== 'undefined' && currentPhone && typeof renderDpTab === 'function'
            && typeof currentDpTab !== 'undefined' && currentDpTab === 'care') {
          try { renderDpTab('care'); } catch(e){}
        }
      }
    }
  } catch(e) { /* giữ nguyên bản local nếu lỗi mạng/parse */ }
}
async function _syncIndividualRatesFromGAS() {
  if (!gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=individualRates', {redirect:'follow'});
    var data = await r.json();
    if (data && data.value) {
      var obj = JSON.parse(data.value);
      if (obj && typeof obj === 'object') {
        INDIVIDUAL_RATES = obj;
        saveLS('ome_individual_rates', INDIVIDUAL_RATES);
        if (typeof _srState !== 'undefined' && _srState.sub === 'E') renderSalesReportTab();
      }
    }
  } catch(e) { /* giữ bản local nếu lỗi mạng/parse */ }
}
async function saveIndividualRates() {
  saveLS('ome_individual_rates', INDIVIDUAL_RATES);
  if (gsUrl) {
    try {
      var r = await fetch(gsUrl, { method:'POST', redirect:'follow',
        body: JSON.stringify({ action:'setSetting', key:'individualRates', value: JSON.stringify(INDIVIDUAL_RATES) }) });
      var d = await r.json().catch(function(){ return {}; });
      if (d && d.error) toast('Lưu local ✓ — GSheets: ' + d.error);
      else toast('✓ Đã lưu và đồng bộ % hoa hồng cá nhân lên Google Sheets');
    } catch(e) { toast('✓ Đã lưu local — chưa đồng bộ GSheets: ' + e.message); }
  } else {
    toast('✓ Đã lưu % hoa hồng cá nhân (local)');
  }
}

function saleGroupLabel(key){ var g = SALE_GROUPS.find(function(x){return x.key===key;}); return g ? g.label : key; }
async function _syncSaleGroupsFromGAS() {
  if (!gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=saleGroups', {redirect:'follow'});
    var data = await r.json();
    if (data && data.ok && Array.isArray(data.groups) && data.groups.length) {
      SALE_GROUPS = data.groups;
      saveLS('ome_sale_groups', SALE_GROUPS);
    }
  } catch(e) { /* giu ban local/mac dinh neu loi mang */ }
}
async function saveSaleGroups(list) {
  SALE_GROUPS = list;
  saveLS('ome_sale_groups', SALE_GROUPS);
  if (!gsUrl) { toast('✓ Đã lưu danh sách đội (local)'); return; }
  try {
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow',
      body: JSON.stringify({ action:'saveSaleGroups', groups: list }) });
    var d = await r.json().catch(function(){ return {}; });
    if (d && d.ok) toast('✓ Đã lưu danh sách đội lên Google Sheets');
    else toast('Lưu local ✓ — GSheets: ' + (d.error||'lỗi không rõ'));
  } catch(e) { toast('✓ Đã lưu local — chưa đồng bộ GSheets: ' + e.message); }
}

async function _syncSaleChannelsFromGAS() {
  if (!gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=saleChannels', {redirect:'follow'});
    var data = await r.json();
    if (data && data.value) {
      var obj = JSON.parse(data.value);
      if (obj && typeof obj === 'object') {
        SALE_CHANNELS = obj;
        saveLS('ome_sale_channels', SALE_CHANNELS);
        if (typeof _srState !== 'undefined' && _srState.sub === 'E') renderSalesReportTab();
      }
    }
  } catch(e) { /* giữ bản local nếu lỗi mạng/parse */ }
}
async function saveSaleChannels() {
  saveLS('ome_sale_channels', SALE_CHANNELS);
  if (gsUrl) {
    try {
      var r = await fetch(gsUrl, { method:'POST', redirect:'follow',
        body: JSON.stringify({ action:'setSetting', key:'saleChannels', value: JSON.stringify(SALE_CHANNELS) }) });
      var d = await r.json().catch(function(){ return {}; });
      if (d && d.error) toast('Lưu local ✓ — GSheets: ' + d.error);
      else toast('✓ Đã lưu và đồng bộ phân loại Online/Offline lên Google Sheets');
    } catch(e) { toast('✓ Đã lưu local — chưa đồng bộ GSheets: ' + e.message); }
  } else {
    toast('✓ Đã lưu phân loại Online/Offline (local)');
  }
}

async function _syncChannelCommissionRatesFromGAS() {
  if (!gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=channelCommissionRates', {redirect:'follow'});
    var data = await r.json();
    if (data && data.value) {
      var obj = JSON.parse(data.value);
      if (obj && typeof obj === 'object') {
        CHANNEL_COMMISSION_RATES = obj;
        saveLS('ome_channel_commission_rates', CHANNEL_COMMISSION_RATES);
        if (typeof _srState !== 'undefined' && _srState.sub === 'E') renderSalesReportTab();
      }
    }
  } catch(e) { /* giữ bản local nếu lỗi mạng/parse */ }
}
async function saveChannelCommissionRates() {
  saveLS('ome_channel_commission_rates', CHANNEL_COMMISSION_RATES);
  if (gsUrl) {
    try {
      var r = await fetch(gsUrl, { method:'POST', redirect:'follow',
        body: JSON.stringify({ action:'setSetting', key:'channelCommissionRates', value: JSON.stringify(CHANNEL_COMMISSION_RATES) }) });
      var d = await r.json().catch(function(){ return {}; });
      if (d && d.error) toast('Lưu local ✓ — GSheets: ' + d.error);
      else toast('✓ Đã lưu và đồng bộ % hoa hồng theo Kênh lên Google Sheets');
    } catch(e) { toast('✓ Đã lưu local — chưa đồng bộ GSheets: ' + e.message); }
  } else {
    toast('✓ Đã lưu % hoa hồng theo Kênh (local)');
  }
}

// ── LUAT HOA HONG KENH "NGUON" THEO CHAT LIEU VANG (Duyen yeu cau 2026-10) — PHAI khop _goldChannelRule_ o GAS (gas_v13.js) ──
// Don co nguon don la kenh Nguon: vang 10k = 1,5%, vang 14k = 1%, KHONG phu thuoc gia tri don (khong xet moc 15 trieu nhu cac kenh con lai).
// Don Nguon khong co 10k/14k -> tinh nhu cu. Don co CA 10k va 14k (khong tach duoc gia tri tung mon) -> lay muc THAP (1%), danh dau mixed.
var GOLD_RULE_CHANNELS = ['nguon'];   // ten kenh KHONG DAU, chu thuong; khop nguyen ten hoac bat dau bang 'nguon '
var GOLD_RULE_MATERIALS = [ { key: '14', rate: 1, label: 'vàng 14k' }, { key: '10', rate: 1.5, label: 'vàng 10k' } ];
function _goldFold_(v){ return String(v == null ? '' : v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim(); }
function _goldChannelRule_(nguonDon, sanPham){
  var ch = _goldFold_(nguonDon);
  if (!ch || !GOLD_RULE_CHANNELS.some(function(c){ return ch === c || ch.indexOf(c + ' ') === 0; })) return null;
  var txt = _goldFold_(sanPham), hits = GOLD_RULE_MATERIALS.filter(function(m){ return new RegExp('(^|[^0-9])' + m.key + ' ?k(?![a-z0-9])').test(txt); });   // "10k" / "10 k" / "vang10k"; khong nhan 110k, 10kg, 10kx
  if (!hits.length) return null;
  hits.sort(function(a, b){ return a.rate - b.rate; });
  return { rate: hits[0].rate, label: hits[0].label, mixed: hits.length > 1 };
}

function _channelCommissionRate_(kenh){
  if (!kenh) return null;
  var k = String(kenh).trim().toLowerCase();
  // QUY TAC KE TOAN (file check_doanh_thu, Buoc 3): nguon don CHI co chu "Facebook" = don duoc/my pham ->
  // MAC DINH chi tinh 1% hoa hong. Admin cai ro % cho "facebook" trong modal thi lay theo cai do.
  if (k === 'facebook' && !Object.prototype.hasOwnProperty.call(CHANNEL_COMMISSION_RATES, k)) return 1;
  if (!k || !Object.prototype.hasOwnProperty.call(CHANNEL_COMMISSION_RATES, k)) return null;
  var v = CHANNEL_COMMISSION_RATES[k];
  return (v === '' || v === null || v === undefined || isNaN(Number(v))) ? null : Number(v);
}

async function _syncBonusProgramsFromGAS() {
  if (!gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=bonusPrograms', {redirect:'follow'});
    var data = await r.json();
    if (data && data.value) {
      var arr = JSON.parse(data.value);
      if (Array.isArray(arr)) {
        BONUS_PROGRAMS = arr;
        var _upg = (typeof _bpUpgradeTyHuu_ === 'function') ? _bpUpgradeTyHuu_(BONUS_PROGRAMS) : 0;
        saveLS('ome_bonus_programs', BONUS_PROGRAMS);
        if (_upg) { try { saveBonusPrograms(); } catch(e) {} }   // ghi lại Settings để web + GAS cùng dùng từ khoá mới
        if (typeof _srState !== 'undefined' && _srState.sub === 'E') renderSalesReportTab();
      }
    }
  } catch(e) { /* giữ bản local nếu lỗi mạng/parse */ }
}
async function saveBonusPrograms() {
  saveLS('ome_bonus_programs', BONUS_PROGRAMS);
  if (gsUrl) {
    try {
      var r = await fetch(gsUrl, { method:'POST', redirect:'follow',
        body: JSON.stringify({ action:'setSetting', key:'bonusPrograms', value: JSON.stringify(BONUS_PROGRAMS) }) });
      var d = await r.json().catch(function(){ return {}; });
      if (d && d.error) toast('Lưu local ✓ — GSheets: ' + d.error);
      else toast('✓ Đã lưu và đồng bộ chương trình thưởng lên Google Sheets');
    } catch(e) { toast('✓ Đã lưu local — chưa đồng bộ GSheets: ' + e.message); }
  } else {
    toast('✓ Đã lưu chương trình thưởng (local)');
  }
  if (typeof _srState !== 'undefined' && _srState.sub === 'E') renderSalesReportTab();
}

// DANH TÍNH CHUẨN cho CẤU HÌNH theo tên (% hoa hồng cá nhân, kênh Online/Offline, ngày bắt đầu, team): báo cáo E/G đã quy mọi tên của 1 người về TÊN CHÍNH
// (backend: saleIdentity = tên chính -> mọi tên cùng người), còn cấu hình có thể đang lưu dưới tên KHÁC của người đó -> tra theo MỌI tên cùng người
// (tên chính trước, rồi tên backend trả về, rồi bí danh trong tài khoản/Thẻ). Ghi cấu hình vẫn ghi theo tên đang hiển thị.
var _SALE_ALIAS_MAP = {};
function _srRegisterIdentity_(d) {
  if (!d || !d.saleIdentity) return;
  Object.keys(d.saleIdentity).forEach(function(k){ _SALE_ALIAS_MAP[String(k).toLowerCase()] = d.saleIdentity[k]; });
}
function _cfgAliasesOf(name) {
  var out = [], seen = {};
  function add(n){ var k = String(n == null ? '' : n).toLowerCase(); if (k && !seen[k]) { seen[k] = 1; out.push(n); } }
  add(name);
  (_SALE_ALIAS_MAP[String(name == null ? '' : name).toLowerCase()] || []).forEach(add);
  ((typeof _personAliases === 'function') ? _personAliases(name) : []).forEach(add);
  return out;
}
function _cfgByAlias(map, name) {
  if (!map) return undefined;
  var al = _cfgAliasesOf(name);
  for (var i = 0; i < al.length; i++) { var v = map[al[i]]; if (v !== undefined && v !== null && v !== '') return v; }
  return undefined;
}
function _saleChannelOf_(name) { return _cfgByAlias(SALE_CHANNELS, name) || ''; }
// Team mà 1 sale thuộc về (leader hoặc thành viên) — dùng để fallback rate khi cá nhân chưa cài. Khớp theo MỌI tên cùng người.
function _teamRateForName_(name) {
  var al = _cfgAliasesOf(name);
  for (var i = 0; i < teams.length; i++) {
    var t = teams[i];
    for (var j = 0; j < al.length; j++) {
      if (t.leader === al[j] || (t.members||[]).indexOf(al[j]) !== -1) return { team: t, rate: t.ratePct || {above15:0, below15:0} };
    }
  }
  return { team: null, rate: {above15:0, below15:0} };
}

// % hoa hồng thực áp dụng cho 1 sale — ƯU TIÊN mức cá nhân (từng ô riêng: có thể chỉ set ≥15tr
// mà để trống <15tr, khi đó <15tr vẫn lấy theo team) — hết thì lấy theo team đang thuộc về —
// không thuộc team nào và chưa cài cá nhân thì 0%.
function _resolveCommissionRate_(name) {
  var indiv = _cfgByAlias(INDIVIDUAL_RATES, name) || {};
  var teamInfo = _teamRateForName_(name);
  var hasA = indiv.above15 !== undefined && indiv.above15 !== null && indiv.above15 !== '';
  var hasB = indiv.below15 !== undefined && indiv.below15 !== null && indiv.below15 !== '';
  // QUY TAC KE TOAN (file check_doanh_thu, Buoc 7): chua cai ca nhan/team thi MAC DINH theo phan loai
  // Online/Offline cua sale — Online: >=15tr 1,5% / <15tr 1%; Offline: >=15tr 1% / <15tr 0,8%.
  // Team chi tinh la "da cai" khi % > 0 (ratePct mac dinh 0/0 = chua cai).
  var tr = teamInfo.rate || {};
  var teamA = teamInfo.team && Number(tr.above15) > 0, teamB = teamInfo.team && Number(tr.below15) > 0;
  var chn = _saleChannelOf_(name);
  var def = chn === 'online' ? { above15: 1.5, below15: 1, label: 'Mặc định Online' }
          : chn === 'offline' ? { above15: 1, below15: 0.8, label: 'Mặc định Offline' } : null;
  function _src(has, teamHas){ return has ? 'Cá nhân' : (teamHas ? 'Team ' + teamInfo.team.name : (def ? def.label : 'Chưa cài')); }
  return {
    above15: hasA ? Number(indiv.above15) : (teamA ? Number(tr.above15) : (def ? def.above15 : 0)),
    below15: hasB ? Number(indiv.below15) : (teamB ? Number(tr.below15) : (def ? def.below15 : 0)),
    sourceAbove15: _src(hasA, teamA),
    sourceBelow15: _src(hasB, teamB)
  };
}

// Tính hoa hồng từng sale từ danh sách đơn hàng đã lọc (orders trả về từ action=salesReportA,
// mỗi đơn có saleBan + giaTriDon) — CHIA ĐỀU doanh thu cho N sale/đơn giống hệt quy ước
// "chia đều" đã dùng cho Báo cáo A, rồi phân loại theo ngưỡng COMMISSION_THRESHOLD và nhân
// đúng % của TỪNG người (cá nhân/team riêng) cho phần doanh thu của họ.
function _computeCommissionData_(orders) {
  var bySale = {};
  var totalOrdersAbove15 = 0, totalOrdersBelow15 = 0, totalRevenueAbove15 = 0, totalRevenueBelow15 = 0;
  var totalOrdersChannel = 0, totalRevenueChannel = 0; // don thuoc kenh co % rieng — van la doanh thu that, phai vao TONG
  (orders||[]).forEach(function(m){
    var giaTri = Number(m.giaTriDon) || 0;
    var isAbove = giaTri >= COMMISSION_THRESHOLD;
    // Nguồn đơn đã được admin cài % riêng (vd "facebook" = 1%) -> BỎ QUA hoàn toàn ngưỡng
    // 15tr + % cá nhân/team, tính thẳng theo đúng % kênh đó cho phần doanh thu chia của sale.
    // Kenh Nguon + vang 10k/14k: luat vang DUNG TRUOC % kenh admin cai va moc 15tr (khong phu thuoc gia tri don)
    var gold = _goldChannelRule_(m.nguonDon, m.sanPham);
    var chRate = gold ? gold.rate : _channelCommissionRate_(m.nguonDon);
    if (chRate === null) {
      if (isAbove) { totalOrdersAbove15++; totalRevenueAbove15 += giaTri; }
      else { totalOrdersBelow15++; totalRevenueBelow15 += giaTri; }
    } else { totalOrdersChannel++; totalRevenueChannel += giaTri; }
    // Don Pos GHEP voi Base (backend tra saleShares = [{name, frac}], tong frac = 1): chia doanh thu theo ty le
    // cua tung don goc ben Base, KHONG chia deu. Don thuong: chia deu cho N sale nhu cu.
    var shareMap = null, salesList;
    if (m.saleShares && m.saleShares.length) {
      shareMap = {};
      salesList = m.saleShares.map(function(x){ shareMap[x.name] = x.frac; return x.name; });
    } else {
      salesList = splitMulti_(m.saleBan, ',').filter(function(x){ return !isNumTagSale_(x); });   // loai STT Pancake (8, 13…): không có sale nào tên toàn số
      if (!salesList.length) salesList = ['(chưa gán sale)'];
    }
    var n = salesList.length;
    salesList.forEach(function(sName){
      // saleRatio 0.3 = don Quay Hao Nam gan the sale + note 30/70: chi 30% doanh thu chia cho sale (70% la cua quay)
      var share = (shareMap ? giaTri * shareMap[sName] : giaTri / n) * (Number(m.saleRatio) || 1);
      if (!bySale[sName]) bySale[sName] = { ordersAbove15:0, ordersBelow15:0, revenueAbove15:0, revenueBelow15:0, channelRevenue:0, channelCommission:0, channelBreakdown:{}, srcBreakdown:{} };
      if (chRate !== null) {
        var kenhKey = String(m.nguonDon||'').trim() + (gold ? ' · ' + gold.label + (gold.mixed ? ' (đơn có cả 10k & 14k → mức thấp)' : '') : '');
        bySale[sName].channelRevenue += share;
        bySale[sName].channelCommission += share * (chRate/100);
        if (!bySale[sName].channelBreakdown[kenhKey]) bySale[sName].channelBreakdown[kenhKey] = { revenue:0, rate:chRate };
        bySale[sName].channelBreakdown[kenhKey].revenue += share;
      } else {
        // Chi tiet THEO NGUON DON cho phan hoa hong theo muc don (>=15tr / <15tr): dung cho bang "Thu nhap tung Sale" (js/63) — chi THEM, khong doi cach tinh
        var srcK = String(m.nguonDon||'').trim() || '(không có nguồn)';
        var sb = bySale[sName].srcBreakdown[srcK] || (bySale[sName].srcBreakdown[srcK] = { revAbove:0, revBelow:0, nAbove:0, nBelow:0 });
        if (isAbove) { bySale[sName].ordersAbove15++; bySale[sName].revenueAbove15 += share; sb.nAbove++; sb.revAbove += share; }
        else { bySale[sName].ordersBelow15++; bySale[sName].revenueBelow15 += share; sb.nBelow++; sb.revBelow += share; }
      }
    });
  });
  // Giong Bao cao B (Theo Sale): KHONG liet ke "(chưa gán sale)" — khong co nguoi nao de tra hoa hong.
  // Doanh thu cua don do van nam trong cac the TONG o tren (khong mat).
  var rows = Object.keys(bySale).filter(function(name){ return name !== '(chưa gán sale)'; }).map(function(name){
    var s = bySale[name];
    var rate = _resolveCommissionRate_(name);
    var commission = s.revenueAbove15 * (rate.above15/100) + s.revenueBelow15 * (rate.below15/100) + s.channelCommission;
    return {
      name: name,
      ordersAbove15: s.ordersAbove15, ordersBelow15: s.ordersBelow15,
      revenueAbove15: s.revenueAbove15, revenueBelow15: s.revenueBelow15,
      rateAbove15: rate.above15, rateBelow15: rate.below15,
      sourceAbove15: rate.sourceAbove15, sourceBelow15: rate.sourceBelow15,
      channelRevenue: s.channelRevenue, channelCommission: s.channelCommission, channelBreakdown: s.channelBreakdown, sourceBreakdown: s.srcBreakdown,
      commission: commission
    };
  });
  rows.sort(function(a,b){ return b.commission - a.commission; });
  var totalCommission = rows.reduce(function(s,r){ return s + r.commission; }, 0);
  return {
    threshold: COMMISSION_THRESHOLD,
    totalOrdersAbove15: totalOrdersAbove15, totalOrdersBelow15: totalOrdersBelow15,
    totalRevenueAbove15: totalRevenueAbove15, totalRevenueBelow15: totalRevenueBelow15,
    totalOrdersChannel: totalOrdersChannel, totalRevenueChannel: totalRevenueChannel,
    bySale: rows, totalCommission: totalCommission
  };
}

// Build <option> cho 1 trường tự tạo — cùng cách hiển thị optgroup mẹ/con như _buildCustStatusOptions
function _buildCustomFieldOptions(field, selected) {
  var html = '<option value="">— Chọn —</option>';
  (field.tree || []).forEach(function(node) {
    if (node.children && node.children.length) {
      html += '<optgroup label="' + esc(node.label) + '">';
      node.children.forEach(function(ch) {
        var v = ch.value || ch.label;
        html += '<option value="' + esc(v) + '"' + (selected === v ? ' selected' : '') + '>'
             + esc(node.label + ' → ' + ch.label) + '</option>';
      });
      html += '</optgroup>';
    } else {
      var v2 = node.value || node.label;
      html += '<option value="' + esc(v2) + '"' + (selected === v2 ? ' selected' : '') + '>' + esc(node.label) + '</option>';
    }
  });
  return html;
}

// HTML các ô select của trường tự tạo, chèn vào form "Thông tin chăm sóc"
function _renderCustomFieldInputs(care) {
  if (!CUSTOM_FIELDS.length) return '';
  var vals = (care && care.custom) || {};
  var cells = CUSTOM_FIELDS.map(function(f){
    return '<div>'
      + '<div class="form-label fld-lbl" data-fld="cf:' + esc(f.id) + '">' + esc(f.label) + _fieldEditBtn('cf:' + f.id) + '</div>'
      + '<select class="form-select" id="cf-' + esc(f.id) + '" data-cfid="' + esc(f.id) + '">'
      + _buildCustomFieldOptions(f, vals[f.id] || '')
      + '</select></div>';
  });
  // Ghép 2 ô/hàng cho khớp lưới form-row-2 hiện có
  var html = '';
  for (var i = 0; i < cells.length; i += 2) {
    html += '<div class="form-row-2">' + cells[i] + (cells[i+1] || '<div></div>') + '</div>';
  }
  return html;
}

// Đọc giá trị CS đang chọn ở các trường tự tạo (dùng khi lưu)
function _collectCustomFieldValues(existingCustom) {
  var out = Object.assign({}, existingCustom || {});
  CUSTOM_FIELDS.forEach(function(f){
    var el = document.getElementById('cf-' + f.id);
    if (el) out[f.id] = el.value || '';
  });
  return out;
}


// Flatten để dùng trong filter/badge — chỉ lấy các value thực (lá hoặc không có con)
function _flatCustStatusValues() {
  var out = [];
  CUSTOMER_STATUS_TREE.forEach(function(node) {
    if (node.children) {
      node.children.forEach(function(child) { out.push(child.value); });
    } else {
      out.push(node.value);
    }
  });
  return out;
}

// Build <option> HTML cho select Trạng thái KH
function _buildCustStatusOptions(selected) {
  // Dang optgroup: nhom me lam tieu de, option con hien "Me - Con" (de khi chon xong o select hien du me-con)
  var html = '<option value="">— Chọn —</option>';
  CUSTOMER_STATUS_TREE.forEach(function(node) {
    if (node.children) {
      html += '<optgroup label="' + esc(node.label) + '">';
      node.children.forEach(function(child) {
        if (!child.value) return;
        html += '<option value="' + esc(child.value) + '"' + (selected === child.value ? ' selected' : '') + '>' + esc(node.label + ' - ' + (child.label || child.value)) + '</option>';
      });
      html += '</optgroup>';
    } else if (node.value) {
      html += '<option value="' + esc(node.value) + '"' + (selected === node.value ? ' selected' : '') + '>' + esc(node.label || node.value) + '</option>';
    }
  });
  return html;
}

// Build <option> cho select Tinh trang CS — CUNG dang optgroup + "Me - Con" nhu Trang thai KH
function _buildCareStatusOptions(selected) {
  var html = '<option value="">— Chọn —</option>';
  CARE_STATUS_TREE.forEach(function(node) {
    if (node.children) {
      html += '<optgroup label="' + esc(node.label) + '">';
      node.children.forEach(function(child) {
        if (!child.value) return;
        html += '<option value="' + esc(child.value) + '"' + (selected === child.value ? ' selected' : '') + '>' + esc(node.label + ' - ' + (child.label || child.value)) + '</option>';
      });
      html += '</optgroup>';
    } else if (node.value) {
      html += '<option value="' + esc(node.value) + '"' + (selected === node.value ? ' selected' : '') + '>' + esc(node.label || node.value) + '</option>';
    }
  });
  return html;
}

// Tra nhan day du "Me - Con" cho 1 value la (Tinh trang CS); la o goc (khong me) -> tra label
function careStatusFullLabel(val) {
  if (!val) return '';
  for (var i = 0; i < CARE_STATUS_TREE.length; i++) {
    var node = CARE_STATUS_TREE[i];
    if (node.children) {
      for (var j = 0; j < node.children.length; j++) {
        if (node.children[j].value === val) return node.label + ' - ' + (node.children[j].label || val);
      }
    } else if ((node.value || node.label) === val) {
      return node.label || val;
    }
  }
  return val;
}

// Tra nhan day du "Me - Con" cho 1 value la (Trang thai KH)
function custStatusFullLabel(val) {
  if (!val) return '';
  for (var i = 0; i < CUSTOMER_STATUS_TREE.length; i++) {
    var node = CUSTOMER_STATUS_TREE[i];
    if (node.children) {
      for (var j = 0; j < node.children.length; j++) {
        if (node.children[j].value === val) return node.label + ' - ' + (node.children[j].label || val);
      }
    } else if ((node.value || node.label) === val) {
      return node.label || val;
    }
  }
  return val;
}
// Danh sách lựa chọn "Kết bạn Zalo" admin sửa được ngay ở ô trường. Luôn giữ 'Đã kết bạn' vì hệ thống dựa vào giá trị này
// (tỷ lệ phản hồi Zalo / KH đã kết bạn, lọc...). Sửa tại chỗ (mutate) để mọi nơi dùng ZALO_STATUS thấy ngay.
function _zaloApplyOpts_(arr) {
  var clean = (arr || []).map(function(x){ return String(x).trim(); }).filter(Boolean);
  clean = clean.filter(function(x, i){ return clean.indexOf(x) === i; });
  if (clean.indexOf('Đã kết bạn') === -1) clean.unshift('Đã kết bạn');
  ZALO_STATUS.length = 0; clean.forEach(function(x){ ZALO_STATUS.push(x); });
}
// <option> cho ô Kết bạn Zalo — giữ cả giá trị khách đang có dù đã bị xoá khỏi danh sách (không thì lưu sẽ làm mất giá trị)
function _zaloOptionsHtml_(cur) {
  var list = ZALO_STATUS.slice();
  if (cur && list.indexOf(cur) === -1) list.push(cur);
  return '<option value="">— Chọn —</option>' + list.map(function(x){ return '<option value="' + esc(x) + '"' + (cur === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('');
}
// Khoa quan tri (adminKey) de lay/dong bo ma nguon GAS — hoi 1 lan, nho trong may nay. Tai khoan test khong bao gio duoc hoi.
function _adminKeyGet(){
  if (document.body && document.body.classList.contains('demo-mode')) return '';
  var k = '';
  try { k = localStorage.getItem('ome_admin_key') || ''; } catch(e){}
  if (!k){
    k = (prompt('Nhập khoá quản trị (adminKey trong sheet Settings) để lấy/đồng bộ mã GAS:') || '').trim();
    if (k) { try { localStorage.setItem('ome_admin_key', k); } catch(e){} }
  }
  return k;
}

function syncToast(msg){ if (SHOW_SYNC_TOASTS && typeof toast === 'function') toast(msg); }

// ── Thời gian tác động (theo thời gian thực) ──
// Ghi mốc thời gian thực mỗi khi CS thao tác lên 1 khách (lưu local + sẽ đồng bộ GSheets).
function _touchCare(phone){
  if (!phone || typeof careData === 'undefined') return;
  if (!careData[phone]) careData[phone] = {};
  careData[phone].updated = new Date().toISOString();
  if (typeof allCustomers !== 'undefined') {
    const _c = allCustomers.find(x => x.phone === phone);
    if (_c) _c._lastActionDate = Date.now();
  }
}
function _fmtActTime(ts){
  if (!ts) return null;
  const t = (typeof ts === 'number') ? ts : new Date(ts).getTime();
  if (isNaN(t) || t <= 1) return null;
  const d = new Date(t), p = n => String(n).padStart(2,'0');
  return { t, abs: `${p(d.getHours())}:${p(d.getMinutes())} ${p(d.getDate())}/${p(d.getMonth()+1)}`, full: d.toLocaleString('vi-VN') };
}
// So sánh ngày theo CALENDAR (không phải 24h rolling)
function _startOfDay(ts) {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
function _calendarDaysAgo(ts) {
  // Số ngày calendar giữa ts và hôm nay (0 = hôm nay, 1 = hôm qua, ...)
  const todayStart = _startOfDay(Date.now());
  const thatStart  = _startOfDay(ts);
  return Math.round((todayStart - thatStart) / 86400000);
}
function _isToday(ts) { return _calendarDaysAgo(ts) === 0; }

function _relTime(t){
  const diff = Date.now() - t;
  if (diff < 60000) return 'vừa xong';
  const m = Math.floor(diff/60000); if (m < 60) return m + ' phút trước';
  const h = Math.floor(diff/3600000); if (h < 24) return h + ' giờ trước';
  const dd = _calendarDaysAgo(t); if (dd < 30) return dd + ' ngày trước';
  return Math.floor(dd/30) + ' tháng trước';
}

function _csScope(){ const el = document.getElementById('cs-staff-filter'); return el ? (el.value || 'all') : 'all'; }
// Danh sách tên CS đang được chọn để lọc (multi) — đọc qua .selectedOptions thật của <select multiple>
// (KHÔNG dùng .value nối chuỗi bằng dấu phân cách: set .value = "A|B" trên 1 <select> thật sẽ bị
// trình duyệt reset về rỗng vì không khớp đúng 1 <option> nào — phải dùng option.selected từng cái).
// Mảng rỗng = "— Tất cả CS —" (không lọc).
function _csFilterList(){
  const sel = document.getElementById('cs-staff-filter');
  if (!sel) return [];
  return Array.from(sel.selectedOptions || []).map(o => o.value).filter(v => v && v !== 'all');
}
// KHỚP DANH TÍNH: danh sách CS dùng để SO KHỚP khách = các CS đã chọn + MỌI tên khác của cùng người (tài khoản Sale nhiều tên, Thẻ, "Khớp sale"),
// quy về đúng cách viết đang có trong dữ liệu (các <option> của ô lọc CS) để so khớp chính xác. Chọn tên A ra cả khách ghi dưới tên B của cùng người (và ngược lại).
// _csFilterList() vẫn là lựa chọn THÔ trên màn hình (dùng cho giao diện/lưu trạng thái) — chỉ chỗ SO KHỚP mới dùng hàm này. Có nhớ tạm theo lựa chọn + bộ khớp.
var _csMatchMemo = { key: '', list: null };
function _csFilterListMatch(){
  var raw = _csFilterList();
  if (!raw.length) return raw;
  var tagSig = (typeof SALE_PERSON_TAGS !== 'undefined' && SALE_PERSON_TAGS) ? JSON.stringify(SALE_PERSON_TAGS) : '';
  var accSig = (typeof accounts !== 'undefined' && accounts) ? accounts.map(function(a){ return (a && a.role === 'cs') ? (a.names || []).join(',') + '/' + (a.name || '') : ''; }).join(';') : '';
  var sel = document.getElementById('cs-staff-filter');
  var optSig = sel ? sel.options.length : 0;
  var key = raw.join('|') + '#' + tagSig.length + '#' + accSig.length + '#' + optSig + '#' + _hashStr_(tagSig + accSig);
  if (_csMatchMemo.key === key) return _csMatchMemo.list;
  var want = {};
  raw.forEach(function(n){
    want[String(n).toLowerCase()] = 1;
    ((typeof _personAliases === 'function') ? _personAliases(n) : [n]).forEach(function(a){ if (a) want[String(a).toLowerCase()] = 1; });
  });
  var out = raw.slice(), seen = {};
  raw.forEach(function(n){ seen[String(n).toLowerCase()] = 1; });
  if (sel) Array.from(sel.options).forEach(function(o){ var v = o.value, k = String(v).toLowerCase(); if (v && v !== 'all' && want[k] && !seen[k]) { seen[k] = 1; out.push(v); } });
  _csMatchMemo = { key: key, list: out };
  return out;
}
function _hashStr_(str){ var h = 0; for (var i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0; return h; }
// Đặt lại toàn bộ lựa chọn multi cho đúng danh sách tên truyền vào (thay hết, không cộng dồn)
function _csSetFilterSelection(names){
  const sel = document.getElementById('cs-staff-filter');
  if (!sel) return;
  const set = new Set(names || []);
  Array.from(sel.options).forEach(o => { o.selected = set.has(o.value); });
}
// name có khớp với BẤT KỲ CS nào đang chọn không (case-insensitive) — [] = không lọc = luôn khớp
function _csFilterHas(name){
  const list = _csFilterListMatch();
  if (!list.length) return true;
  const n = String(name||'').toLowerCase();
  return list.some(x => x.toLowerCase() === n);
}
// Khớp theo chế độ lọc CS đang chọn (phụ trách / chăm sóc / cả hai) — DÙNG CHUNG cho danh sách, thống kê, xuất CSV
function _csModeMatch(inSeller, inCare, inAssign){
  if (_csFilterMode === 'seller') return !!inSeller;          // chỉ CS phụ trách (người lên đơn)
  // CS được chia data cũng LÀ người chăm khách đó (data chia = giao khách để chăm) -> tính inAssign ở chế độ 'care',
  // nếu không khách chỉ có trong đợt chia (chưa có CS chăm sóc ghi tên mình) biến mất khỏi Danh sách KH khi bấm "Chăm sóc".
  if (_csFilterMode === 'care')   return !!(inCare || inAssign);   // chỉ CS chăm sóc (người đang chăm / được chia chăm)
  return !!(inSeller || inCare || inAssign);                  // 'both': phụ trách HOẶC chăm sóc HOẶC được chia
}
function _inCSScope(c, _preList){
  // _preList: danh sách CS đã đọc SẴN 1 lần bởi nơi gọi (vòng lặp 136k khách). TRƯỚC ĐÂY mỗi khách đều gọi lại
  // _csFilterList() = đọc DOM <select multiple>.selectedOptions -> nhân với 136k khách x 3-4 lần/lượt đổi CS = rất lag.
  const list = _preList || _csFilterListMatch();
  if (!list.length) return true;
  // Multi: khách khớp phạm vi nếu thuộc về BẤT KỲ CS nào trong danh sách đã chọn (OR)
  const allH = (typeof _assignAllIndex !== 'undefined') ? _assignAllIndex[c.phone] : null;
  return list.some(csF => {
    const inSeller = !!(c.csSet && c.csSet.has(csF));   // CS phụ trách = người lên đơn
    const inCare   = !!(c.careCSSet && c.careCSSet.has(csF));  // CS chăm sóc = người đang chăm (tách theo tên riêng lẻ)
    const inAssign = allH ? allH.has(csF) : false;      // KH được chia chiến dịch cho CS này
    return _csModeMatch(inSeller, inCare, inAssign);
  });
}
// Tập KH dùng để đếm cho sidebar/stats: theo vai trò + theo CS đang chọn ở dropdown
// Memo: updateStats + updateSidebarBadges + updateBrandList (+ openAdvModal) cùng gọi hàm này khi đổi CS -> trước đây
// quét lại 136k khách 3-4 lần. Nay tính 1 lần, dùng lại cho tới khi dữ liệu/phạm vi đổi (_dataVersion tăng qua
// _invalidateFilterCache), hoặc CS đã chọn / chế độ lọc / tài khoản / danh sách KH / chỉ mục chia data đổi.
var _scopedMemo = { key: null, list: null, arr: null, idx: null };
function scopedCustomers(){
  const all = (typeof allCustomers !== 'undefined' ? allCustomers : []);
  const csl = _csFilterListMatch();
  const u = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : {};
  const key = [(typeof _dataVersion !== 'undefined' ? _dataVersion : 0), all.length, _csFilterMode, csl.join('|'),
    u.role || '', u.name || '', u.team || '', (u.names || []).join(',')].join('#');
  const idx = (typeof _assignAllIndex !== 'undefined') ? _assignAllIndex : null;
  if (_scopedMemo.list && _scopedMemo.key === key && _scopedMemo.arr === all && _scopedMemo.idx === idx) return _scopedMemo.list;
  const hasScope = (typeof _inUserScope === 'function');
  const out = [];
  for (let i = 0; i < all.length; i++) {
    const c = all[i];
    if ((hasScope ? _inUserScope(c) : true) && _inCSScope(c, csl)) out.push(c);
  }
  _scopedMemo = { key: key, list: out, arr: all, idx: idx };
  return out;
}
// Tra khách theo SĐT O(1) (thay cho allCustomers.find(...) O(N) bị gọi cho TỪNG lịch hẹn ở tab Lịch/Quá hạn).
var _cbpArr = null, _cbpLen = -1, _cbpMap = null;
function _customerByPhone(phone){
  const all = (typeof allCustomers !== 'undefined' ? allCustomers : []);
  if (_cbpArr !== all || _cbpLen !== all.length || !_cbpMap) {
    _cbpMap = new Map();
    for (let i = 0; i < all.length; i++) { const p = all[i].phone; if (!_cbpMap.has(p)) _cbpMap.set(p, all[i]); }
    _cbpArr = all; _cbpLen = all.length;
  }
  return _cbpMap.get(phone);
}
// Bỏ dấu tiếng Việt để tìm theo tên gõ vào
function _foldVi(str){
  return String(str||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
}
// Gom toàn bộ nội dung "Sản phẩm order" (product + productDetail) của mọi đơn của 1 khách,
// dùng để tìm theo chuỗi con — vì 1 ô có thể chứa nhiều sản phẩm gộp chung, không chỉ 1 brand ngắn.
function _customerProductText(c){
  if (!c || !c.orders || !c.orders.length) return '';
  return _foldVi(c.orders.map(o=>(o.product||'')+' '+(o.productDetail||'')).join(' | '));
}

// ═══════════════════════════════════════════════════════
//  DATA PROCESSING
// ═══════════════════════════════════════════════════════
function mergeRows(rows) {
  for (const r of rows) {
    const ph = normPhone(r.phone);
    if (!ph) continue;
    if (!customerMap[ph]) {
      customerMap[ph] = {
        phone:ph, name:r.name||ph, orders:[],
        sources:new Set(), brands:new Set(), _keys:new Set(),
        _rawStatus:'', _rawZalo:'', _rawNote:''
      };
    }
    const c = customerMap[ph];
    if (r.name && r.name.length > c.name.length) c.name = r.name;
    if (r.source) c.sources.add(r.source);
    if (r.product) c.brands.add(r.product);
    if (r.status) c._rawStatus = r.status;
    if (r.zalo) c._rawZalo = r.zalo;
    if (r.note) c._rawNote = r.note;
    // Khoa dedup: dung ID don (cot ID cua DT TỔNG, on dinh qua cac lan dong bo) neu co. Khoa cu
    // (phone+nam+thang+so tien) XOA NHAM don thu 2 khi 1 khach co 2 don KHAC NHAU cung thang, cung
    // dung 1 so tien (hay gap voi san pham gia co dinh, vd 3.300.000) -> Dashboard thieu doanh thu
    // so voi cac Bao cao doc truc tiep tu Sheet. Khong co ID thi them ngay tao + san pham cho dac thu.
    const key = r.id ? `${ph}_id${r.id}` : `${ph}_${r.year}_${r.month}_${r.revenue}_${r.orderDate||''}_${r.product||''}`;
    if (!c._keys.has(key)) { c._keys.add(key); c.orders.push(r); }
  }
}

// ═══════════════════════════════════════════════════════
//  GS MODAL FUNCTIONS
// ═══════════════════════════════════════════════════════
function openGsModal() {
  if (document.body.classList.contains('demo-mode')) return;
  document.getElementById('gs-url-input').value = gsUrl || '';
  document.getElementById('gs-modal').classList.add('open');
}
function closeGsModal() { document.getElementById('gs-modal').classList.remove('open'); }
function openSettingsModal() { document.getElementById('settings-modal').classList.add('open'); var pb = document.getElementById('poskeybtn'); if (pb) pb.style.display = (typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'admin') ? '' : 'none'; }
function closeSettingsModal() { document.getElementById('settings-modal').classList.remove('open'); }
function toggleSidebar(force){
  var sb = document.querySelector('.sidebar');
  var bd = document.getElementById('sidebar-backdrop');
  if (!sb) return;
  var open = (typeof force === 'boolean') ? force : !sb.classList.contains('mobile-open');
  sb.classList.toggle('mobile-open', open);
  if (bd) bd.classList.toggle('show', open);
}
function _srToggleSidebar(){
  _srSidebarHidden = !_srSidebarHidden;
  var app = document.querySelector('.app');
  if (app) app.classList.toggle('sr-sidebar-hidden', _srSidebarHidden);
  renderSalesReportTab();
}
// Backend hợp lệ: Web App Apps Script trực tiếp, hoặc Cloudflare Worker đứng trước nó (cloudflare/README-vi.md).
function _isValidBackendUrl_(u) {
  return /^https:\/\/script\.google\.com\//.test(u) || /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.workers\.dev(\/|\?|$)/i.test(u);
}
function saveGsUrl() {
  const raw = document.getElementById('gs-url-input').value;
  const url = raw.replace(/[\s​ ﻿]+/g, '').trim();
  document.getElementById('gs-url-input').value = url;
  if (!url) { gsStatus('Vui lòng nhập URL Web App', 'err'); return; }
  if (!_isValidBackendUrl_(url)) {
    gsStatus('URL không hợp lệ — URL bạn nhập: ' + url.substring(0,80), 'err'); return;
  }
  gsUrl = url;
  saveLS('ome_gs_url', gsUrl);
  updateGsPill(true);
  closeGsModal();
  toast('✓ Đã lưu URL Google Sheets');
  show('syncbtn'); // Hiện nút Sync ngay
  if (allCustomers.length) { show('pushbtn'); show('fullsyncbtn'); show('dupbtn'); }
}
async function testGsConnection() {
  const raw = document.getElementById('gs-url-input').value;
  const url = raw.replace(/[\s\u200b\u00a0\ufeff]+/g, '').trim();
  document.getElementById('gs-url-input').value = url;
  if (!url) { gsStatus('Nhập URL trước', 'err'); return; }
  if (!_isValidBackendUrl_(url)) {
    gsStatus('❌ URL sai định dạng. Phải bắt đầu bằng https://script.google.com/macros/s/... hoặc https://<tên>.workers.dev', 'err'); return;
  }
  if (url.startsWith('https://script.google.com') && !url.includes('/exec')) {
    gsStatus('❌ URL thiếu /exec ở cuối. Hãy copy đúng "Web app URL" từ Apps Script.', 'err'); return;
  }
  gsStatus('⏳ Đang kiểm tra kết nối...', 'loading');
  try {
    const r = await fetch(url, { redirect: 'follow' });
    const text = await r.text();
    let d;
    try { d = JSON.parse(text); } catch(e) {
      gsStatus('❌ Apps Script trả về HTML thay vì JSON. Nguyên nhân phổ biến: (1) Who has access chưa chọn Anyone, (2) Chưa bấm Authorize khi deploy, (3) Cần deploy lại sau khi sửa code', 'err'); return;
    }
    if (d.rows !== undefined) {
      // Kiểm tra thêm AssignData bằng ?action=assign
      const sep = url.includes('?') ? '&' : '?';
      let assignOK = false;
      try {
        const ar = await fetch(url + sep + 'action=assign&noOrders=1', { redirect: 'follow' });
        const at = await ar.json();
        assignOK = at && typeof at.assignHistory !== 'undefined';
      } catch(e2) { assignOK = false; }

      if (assignOK) {
        _assignBackendOK = true;
        _assignWarnShown = false; // reset để không show lại
        const banner = document.getElementById('deploy-guide-banner');
        if (banner) banner.remove();
        gsStatus('✅ Kết nối OK (bản mới) — CareData: ' + d.rows.length + ' bản ghi, AssignData: ✓ đã hỗ trợ chiến dịch' + (d.orders ? ', OrderData: ' + d.orders.length + ' đơn' : ''), 'ok');
      } else {
        gsStatus('⚠️ Kết nối được NHƯNG Apps Script đang chạy bản cũ — chưa có sheet AssignData.\n\n→ Hãy copy code mới & Deploy lại (New deployment) để chiến dịch đồng bộ cho tất cả nhân viên.', 'err');
      }
    } else if (d.error) {
      gsStatus('❌ Apps Script báo lỗi: ' + d.error, 'err');
    } else {
      gsStatus('⚠ Kết nối được nhưng response không đúng cấu trúc. Kiểm tra lại code Apps Script.', 'err');
    }
  } catch(e) {
    const isCors = e.message.includes('fetch') || e.message.includes('Network') || e.message.includes('CORS') || e.message.includes('Failed');
    if (isCors) {
      gsStatus('❌ Failed to fetch — Apps Script chưa cho phép truy cập công khai.\n\nCách fix: Vào Apps Script → Deploy → Manage deployments → Edit (✏) → Who has access: Anyone → Save → Copy URL mới dán vào đây.', 'err');
    } else {
      gsStatus('❌ Lỗi: ' + e.message, 'err');
    }
  }
}
function gsStatus(msg, type) {
  const el = document.getElementById('gs-status');
  el.textContent = msg;
  el.className = 'gs-status ' + (type||'');
}
function updateGsPill(connected) {
  const pill = document.getElementById('gs-pill');
  const dot  = document.getElementById('gs-dot');
  const tx   = document.getElementById('gs-pill-txt');
  if (connected) {
    pill.className = 'gs-pill'; dot.className = 'gs-dot'; tx.textContent = 'GSheets ✓';
  } else {
    pill.className = 'gs-pill disconnected'; dot.className = 'gs-dot off'; tx.textContent = 'Google Sheets';
  }
}

// ═══════════════════════════════════════════════════════
//  GS SYNC
// ═══════════════════════════════════════════════════════
// ── BO NHO DEM CUA VONG DONG BO NEN (moi 3s) ────────────────────────────────────────────────────
// NGUYEN NHAN LAG (da sua): moi nhip 3s truoc day LUON parse lai toan bo CareData, duyet het, roi goi
// saveLS('ome_care'/'ome_sched'/'ome_schedules'). saveLS bi boc o cuoi file de goi _invalidateFilterCache()
// => MOI 3 GIAY cache bo loc bi xoa va applyFilters loc + sap xep lai ~136k KH, cong them
// rebuildCareOnCustomers + ~16 lan filter trong updateStats/updateSidebarBadges. Nay: neu text tra ve giong het
// nhip truoc (khong ai sua gi) thi KHONG parse/ghi/ve lai. Don hang / dữ liệu đơn / CSKH-Duyên cung chi xu ly lai khi
// noi dung doi; CSKH-Duyên (hang chuc MB) chi keo lai moi 10 phut hoac khi bam Sync thu cong.
function _isEmptyObj(o){ for (const k in o) return false; return true; }   // O(1) — Object.keys(customerMap) liet ke ~136k khoa moi 3s chi de kiem tra rong
function _persistCareSoon() {   // delta: khong stringify toan bo careData moi nhip; gom ghi sau 20s
  if (_careLSTimer) return;
  _careLSTimer = setTimeout(function(){ _careLSTimer = null; saveLS('ome_care', careData); }, 20000);
}
async function _pullAssignAndBroadcastThrottled(force) {
  // pullAssignHistory keo TOAN BO AssignData (kem mang SDT cua moi dot chia, co the hang MB) — khong keo moi 3s
  if (!force && (Date.now() - _assignPulledAt) < 15000) return;
  _assignPulledAt = Date.now();
  await pullAssignHistory();
  if (typeof pullBroadcastHistory === 'function') pullBroadcastHistory().catch(() => {});
}
function _idbOpen_() {
  if (_idbConn_) return _idbConn_;
  _idbConn_ = new Promise(function (res, rej) {
    try {
      const rq = indexedDB.open('ome_cache', 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('kv'); };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { _idbConn_ = null; rej(rq.error); };
    } catch (e) { _idbConn_ = null; rej(e); }
  });
  return _idbConn_;
}
async function _idbGet_(k) {
  const db = await _idbOpen_();
  return new Promise(function (res, rej) {
    const rq = db.transaction('kv', 'readonly').objectStore('kv').get(k);
    rq.onsuccess = function () { res(rq.result); };
    rq.onerror = function () { rej(rq.error); };
  });
}
async function _idbSet_(k, v) {
  const db = await _idbOpen_();
  return new Promise(function (res, rej) {
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put(v, k);
    tx.oncomplete = function () { res(true); };
    tx.onerror = function () { rej(tx.error); };
  });
}
// Tài khoản test: KHÔNG đọc/ghi cache máy (IndexedDB/localStorage) của CSKH-Duyên + đơn — cache có thể chứa DỮ LIỆU ĐẦY ĐỦ do admin/CS
// đã đăng nhập trước đó trên cùng trình duyệt (lộ hết khách dù server chỉ trả 5 dòng), và 5 dòng của test cũng không được ghi đè cache của họ.
function _isDemoSession_() { try { return !!(document.body && document.body.classList.contains('demo-mode')) || !!localStorage.getItem('ome_demo_token'); } catch (e) { return false; } }
async function _idbDel_(k) {
  const db = await _idbOpen_();
  return new Promise(function (res) {
    const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(k);
    tx.oncomplete = function () { res(true); }; tx.onerror = function () { res(false); };
  });
}
// rows = [[phone,name,tier?], ...] (đúng định dạng action=cskhDuyenLite) -> { phone: [{name,tier}] }
function _cskhMapFromRows_(rows) {
  const m = {};
  (rows || []).forEach(function (r) { // r = [phone, name, tier]
    const ph = (typeof normPhone === 'function' ? normPhone(r[0]) : null) || String(r[0] || '');
    if (!ph) return;
    (m[ph] = m[ph] || []).push({ name: r[1] || '', tier: r[2] || '' }); // MANG cac dong nhe {name,tier}: buildCustomers va _renderCskhBlock_ doc cskhData[ph] nhu MANG dong
  });
  return m;
}
async function _loadCskhFromIdb_() {
  _cskhIdbTried = true;
  if (_isDemoSession_()) return false;
  try {
    const rec = await _idbGet_('cskh_lite_v1');
    if (!rec || !rec.rows || !rec.rows.length) return false;
    if (!_isEmptyObj(cskhData)) return false;   // trong lúc chờ đã có dữ liệu mới từ mạng
    cskhData = _cskhMapFromRows_(rec.rows);
    cskhMeta = rec.meta || cskhMeta;
    _cskhFromCache = true;
    console.info('CSKH-Duyên: nạp ' + rec.rows.length + ' dòng từ cache máy (IndexedDB)');
    return true;
  } catch (e) { return false; }
}
function _cskhFail_(reason){
  _cskhFailCount++;
  console.warn('cskhDuyenLite:', reason);
  if (_cskhFailCount >= 2) {
    _cskhBannerOn = true;
    const _n = Object.keys(customerMap).length.toLocaleString('vi-VN');
    showSyncErrorBanner(_cskhFromCache
      ? 'Chưa làm mới được nguồn CSKH-Duyên (' + reason + ') — CRM đang dùng dữ liệu đã lưu ở máy từ lần trước (' + _n + ' khách, có thể cũ vài phút). Đang tự thử lại; có thể bấm "Sync thủ công".'
      : 'Không tải được nguồn CSKH-Duyên (' + reason + ') — CRM đang chỉ hiện ' + _n + ' khách. Đang tự thử lại; có thể bấm "Sync thủ công".');
  }
  return false;
}

async function _pullCskhLiteOnce_(isManual){
  // Lần đầu trong phiên mà chưa có dữ liệu: nạp NGAY từ cache máy (nếu có) để có đủ khách; kéo mới từ GAS ở các nhịp sau
  if (!_cskhIdbTried && _isEmptyObj(cskhData)) { if (await _loadCskhFromIdb_()) return true; }
  const now = Date.now();
  if (!isManual) {
    if (_cskhPulledAt && (now - _cskhPulledAt) <= 600000) return false;   // đã có và còn mới (kéo lại mỗi 10 phút)
    if (now - _cskhLastTry < 20000) return false;                         // vừa thử xong: giãn cách, không dội backend mỗi 3s
  }
  _cskhLastTry = now;
  try {
    const sepChar = gsUrl.includes('?') ? '&' : '?';
    const ckR = await _gsFetchTO_(gsUrl + sepChar + 'action=cskhDuyenLite', 60000);
    const ckText = await ckR.text();
    if (ckText === _lastCkText && !_isEmptyObj(cskhData)) { _cskhPulledAt = Date.now(); _cskhFailCount = 0; return false; }
    let ckJson;
    try { ckJson = JSON.parse(ckText); } catch (e) { return _cskhFail_('GAS trả về không phải JSON — có thể quá tải/hết thời gian'); }
    if (!ckJson || !ckJson.ok) return _cskhFail_((ckJson && ckJson.error) || 'GAS báo lỗi');
    const newCk = _cskhMapFromRows_(ckJson.rows);
    // Backend trả 0 dòng trong khi trước đó đã có dữ liệu -> coi là lỗi tạm, KHÔNG xóa danh sách đang có
    if (_isEmptyObj(newCk) && !_isEmptyObj(cskhData)) return _cskhFail_('nguồn trả về 0 dòng');
    _lastCkText = ckText; _cskhPulledAt = Date.now(); _cskhFailCount = 0; _cskhFromCache = false;
    cskhData = newCk;
    cskhMeta = { found: !!ckJson.found, total: ckJson.total || 0, noPhone: ckJson.noPhone || 0, noPhoneSample: ckJson.noPhoneSample || [] };
    // lưu bản mới nhất vào IndexedDB (nền, không chặn) để lần mở trang sau / lúc GAS lỗi vẫn có đủ khách
    if (!_isDemoSession_()) _idbSet_('cskh_lite_v1', { rows: ckJson.rows || [], meta: cskhMeta, at: Date.now() }).catch(function (e) { console.warn('IndexedDB lưu CSKH lỗi:', e && e.message); });
    // Kho ~134k SDT vuot han muc localStorage (~5MB) va stringify mat hang tram ms: chi luu cache neu nho; con lai se keo lai khi mo trang
    if (!_isDemoSession_()) {
      if (Object.keys(newCk).length <= 20000) saveLS('ome_cskh_duyen', cskhData); else { try { localStorage.removeItem('ome_cskh_duyen'); } catch(e){} }
      saveLS('ome_cskh_duyen_meta', cskhMeta);
    }
    if (_cskhBannerOn) { _cskhBannerOn = false; const b = document.getElementById('sync-err-banner'); if (b) b.remove(); }
    return true;
  } catch (ckErr) { return _cskhFail_(ckErr.message || 'lỗi mạng'); }
}
// fetch co GIOI HAN THOI GIAN cho cac lan keo du lieu cua syncFromGS (2026-10-26). NGUYEN NHAN: cac lan keo (customers/orders/donPhones/cskhDuyenLite/careLeads) chay NOI TIEP nhau
// va khong co timeout; 1 yeu cau treo (Worker/GAS cham, mang di dong chap chon) lam ca lan dong bo dau tien khong bao gio xong => khung 'Dang tai du lieu' dung mai, khong hien khach.
// Het gio -> fetch/text() nem loi -> roi vao khoi catch san co (tinh vao bo dem loi dong bo, nhip sau tu thu lai) thay vi treo.
// TU THU LAI nhanh (2026-10-26): loi THOANG QUA (Apps Script vua deploy phien ban moi => /exec tra 404 trang Google 'Rat tiec, khong the mo tep' vai chuc giay;
// Worker khong goi duoc GAS => 502; qua tai => 503/504; mat mang chop) truoc day lam ca lan keo that bai roi cho 'nhip sau' (banner loi cat phut).
// Nay thu lai toi da 2 lan (cach _GS_RETRY_DELAYS_ = 1.5s roi 4s). KHONG thu lai khi HET GIO (AbortError: da cho 30-75s) hay ma khac (400/401/403/200...).
// Ham TU DU (mac dinh nam trong ham) de test cu (tools/test-gs-fetch-timeout.js chi cat than ham nay) van chay; test/dev co the ghi de bang bien toan cuc _GS_RETRY_DELAYS_.
function _gsFetchTO_(url, ms) {
  var delays = (typeof _GS_RETRY_DELAYS_ !== 'undefined' && _GS_RETRY_DELAYS_) || [1500, 4000];
  var retryStatus = [404, 502, 503, 504];
  function once() {
    if (typeof AbortController === 'undefined') return fetch(url, { redirect: 'follow' });
    const ac = new AbortController(), t = setTimeout(function () { try { ac.abort(); } catch (e) {} }, ms);
    return fetch(url, { redirect: 'follow', signal: ac.signal }).then(function (r) {
      const ot = r.text.bind(r);
      r.text = function () { return ot().then(function (x) { clearTimeout(t); return x; }, function (e) { clearTimeout(t); throw e; }); };   // giu dong ho cho toi khi doc xong than phan hoi
      return r;
    }, function (e) { clearTimeout(t); throw e; });
  }
  function pause(i) { return new Promise(function (res) { setTimeout(res, delays[i]); }); }
  function attempt(i) {
    return once().then(function (r) {
      if (i < delays.length && retryStatus.indexOf(r.status) !== -1) {
        try { r.text().catch(function () {}); } catch (e) {}   // xa than phan hoi bi bo + tat dong ho cua lan nay
        return pause(i).then(function () { return attempt(i + 1); });
      }
      return r;
    }, function (e) {
      if (i < delays.length && !(e && e.name === 'AbortError')) return pause(i).then(function () { return attempt(i + 1); });
      throw e;
    });
  }
  return attempt(0);
}
// KHÓA CHỐNG ĐỒNG BỘ CHỒNG (29/11/2026). NGUYÊN NHÂN GỐC: dòng thời gian thật (Duyên gửi 29/11 22:06) cho thấy trong 46 s đầu `customers` FULL gọi 3 lần, `orders` 2, `donPhones` 2…
// vì lúc mở app có syncFromGS({pullOrders:true}) (js/06) và vòng autoSyncLoop 5 s thấy customerMap CÒN RỖNG (lần đầu chưa xong, Apps Script 6–13 s) nên gọi thêm 1 lần kéo FULL + đơn nữa — chồng nhau,
// mỗi lần 3–13 s trên Apps Script, làm cả server chậm thêm. Nay: đang có 1 lần đồng bộ chạy → lần gọi sau DÙNG CHUNG kết quả (nếu lần đang chạy đã kéo đơn hoặc lần này không cần đơn);
// nếu lần này cần kéo đơn mà lần đang chạy không kéo thì ĐỢI xong rồi chạy tiếp 1 lần (không bao giờ có 2 lần chạy cùng lúc). Bấm "Sync GS" thủ công (manual) vẫn chạy riêng như cũ.
async function syncFromGS(opts) {
  opts = opts || {};
  const want = opts.pullOrders !== undefined ? opts.pullOrders : _isEmptyObj(customerMap);
  while (_syncJob && !opts.manual) {
    if (_syncJob.pull || !want) return _syncJob.p;
    try { await _syncJob.p; } catch (e) {}
  }
  const job = { pull: !!want, p: null };
  job.p = _syncFromGSImpl(opts);
  if (!opts.manual) {
    _syncJob = job;
    const done = () => { if (_syncJob === job) _syncJob = null; };
    job.p.then(done, done);
  }
  return job.p;
}
var _syncJob = null;   // {pull, p}: lần đồng bộ tự động đang chạy
async function _syncFromGSImpl(opts) {
  opts = opts || {};
  const pullOrders = opts.pullOrders !== undefined ? opts.pullOrders : _isEmptyObj(customerMap);
  const isManual = !!opts.manual;
  const _failAtStart = _autoSyncFailCount || 0;   // de biet nhip nay co them loi nao khong (thanh cong that -> dat lai 0 o cuoi try)
  if (!gsUrl) { if (isManual) toast('Chưa kết nối Google Sheets'); return; }
  if (isManual) { txt('ltext', 'Đang tải từ Google Sheets...'); show('loverlay'); }
  try {
    // ── Gọi riêng CareData (nhanh) và Orders (chậm hơn) ──
    // Luôn gọi action=customers trước để đảm bảo có rows dù orders lỗi
    const sepChar = gsUrl.includes('?') ? '&' : '?';
    const _wantCareFull = !_careSince || isManual || (Date.now() - _careFullAt) > CARE_FULL_EVERY_MS;
    const careUrl = gsUrl + sepChar + 'action=customers' + (_wantCareFull ? '' : '&since=' + encodeURIComponent(_careSince));
    const careR = await _gsFetchTO_(careUrl, _wantCareFull ? 150000 : 60000);   // FULL doc ca CareData rat nang: huy o 60s thi Apps Script VAN chay tiep (bo phi) ma may lai xin FULL moi -> chong tai len server; cho toi 150s
    const careText = await careR.text();
    let _careSame = false, _isDelta = false;   // _careSame: khong ai sua CareData tu nhip truoc
    let d;
    _careMaxUpd = '';
    try {
      if (_wantCareFull) { _careSame = (careText === _lastCareText); d = _careSame ? {} : JSON.parse(careText); }
      else {
        d = JSON.parse(careText);
        if (d && d.delta) { _isDelta = true; _careSame = !(d.rows && d.rows.length); }
        else { _careSame = (careText === _lastCareText); if (_careSame) d = {}; }   // server cu tra FULL
      }
    } catch(e) {
      if (isManual) { hide('loverlay'); toast('GAS trả về không phải JSON — kiểm tra quyền triển khai: Anyone'); }
      else { console.warn('Auto-sync: GAS non-JSON'); _autoSyncFailCount = (_autoSyncFailCount||0)+1; if (_autoSyncFailCount>=3) showSyncErrorBanner(); }
      return;
    }
    if (d && d.error) {
      const errMsg = 'GAS lỗi: ' + d.error;
      if (isManual) { hide('loverlay'); toast('❌ ' + errMsg); }
      else { console.warn('Auto-sync GAS error:', d.error); _autoSyncFailCount = (_autoSyncFailCount||0)+1; if (_autoSyncFailCount>=3) showSyncErrorBanner(); }
      return;
    }
    d = d || {};
    if (!_isDelta) _careFullAt = Date.now();

    // ── Tải đơn hàng riêng nếu cần ──
    let orderCount = 0;
    // Ep buildCustomers() day du (thay vi chi rebuildCareOnCustomers() nhe) khi phat hien 1 SDT
    // MOI xuat hien o nguon "Cham soc" ma app chua tung biet toi — xem giai thich chi tiet ben
    // duoi cho tung truong hop.
    let _forceFullBuildFromCareLeads = false;
    if (pullOrders) {
      try {
        if (isManual) txt('ltext', 'Đang tải đơn hàng từ Google Sheets...');
        const ordR = await _gsFetchTO_(gsUrl + sepChar + 'action=orders', 75000);
        const ordText = await ordR.text();
        // Chi coi la "khong doi" khi da co khach trong customerMap (sau khi bam xoa du lieu phai nap lai that su)
        const _ordSame = (ordText === _lastOrdersText) && !_isEmptyObj(customerMap);
        let ordJson, _ordFromCache = false;
        if (_ordSame) ordJson = { _same: true };
        else {
          try { ordJson = JSON.parse(ordText); }
          catch (pe) {
            // GAS trả HTML lỗi (404/quá tải) → nếu phiên này CHƯA kéo được đơn nào từ mạng thì dùng bản đã lưu ở máy,
            // để CRM không tụt về vài chục khách (xem chú thích "CACHE BỀN" ở trên)
            const rec = (!_ordersLoadedNet && !_ordersCacheUsed && !_isDemoSession_()) ? await _idbGet_('orders_v1').catch(function () { return null; }) : null;
            if (rec && rec.json && rec.json.orders && rec.json.orders.length) { ordJson = rec.json; _ordFromCache = true; }
            else throw pe;
          }
        }
        if (ordJson && ordJson.errorCount) {
          // Backend doc duoc mot phan don (da bo qua cac dong loi de khong crash toan bo) —
          // PHAI canh bao ro, khong duoc coi so don/KH doc duoc la day du roi am tham rebuild
          // danh sach (bug da gap 20/09: 8 KH thay vi 2k2 vi ~2k dong bi loi va bi nuot am tham).
          console.warn('readAllOrders_ error rows:', ordJson.errorCount, ordJson.errorSample);
          showRowErrorBanner(ordJson.errorCount, ordJson.errorSample);
        }
        if (ordJson && ordJson.orders && ordJson.orders.length) {
          const rows = ordJson.orders.map(o => ({
            date: o.date ? parseVNDate_(o.date) : null,
            year: parseNum(o.year), month: parseNum(o.month),
            cs: o.cs||'', name: o.name||'', phone: o.phone||'',
            source: o.source||'', revenue: _normRev(o.revenue),
            product: o.product||'', productDetail: o.productDetail||'',
            status: o.status||'', zalo: o.zalo||'', note: o.note||''
          }));
          if (rows.length) {
            // Không thêm chip "Google Sheets (đồng bộ)" vào files-bar nữa — sync chạy nền
            // (mỗi 3s / mỗi lần mở app) nên trước đây chip này bị lặp lại nhiều lần trên thanh file.
            mergeRows(rows);
            orderCount = rows.length;
            if (_ordFromCache) {
              _ordersCacheUsed = true;
              console.warn('Orders: GAS lỗi — dùng ' + rows.length + ' đơn đã lưu ở máy (IndexedDB)');
              _autoSyncFailCount = (_autoSyncFailCount || 0) + 1;
              if (_autoSyncFailCount >= 3) showSyncErrorBanner('Chưa làm mới được đơn hàng từ Google Sheets — CRM đang dùng dữ liệu đã lưu ở máy từ lần trước. Đang tự thử lại; có thể bấm "Sync thủ công".');
            } else {
              _lastOrdersText = ordText; _ordersLoadedNet = true; _ordersCacheUsed = false;
              if (!_isDemoSession_()) _idbSet_('orders_v1', { json: ordJson, at: Date.now() }).catch(function (e) { console.warn('IndexedDB lưu đơn lỗi:', e && e.message); });
            }
          }
        } else if (ordJson && ordJson.error) {
          console.warn('Orders sync error from GAS:', ordJson.error);
          if (isManual) {
            toast('⚠ Lỗi tải đơn hàng: ' + ordJson.error);
          } else {
            // TRUOC DAY: auto-sync loi rieng phan don hang chi console.warn, KHONG hien gi ca
            // cho nguoi dung thay — neu loi nay lap lai (vd sheet "DT TỔNG " bi doi ten/xoa,
            // xem readAllOrders_ trong gas_v13.js) thi danh sach KH se mai mai chi con vai KH
            // tu luu tay (careLeads) ma KHONG CO CANH BAO NAO, giong dung trieu chung "CRM bi
            // crash chi hien vai KH moi tu luu, khong dong bo tu Sheet ve" da gap. Dung chung
            // 1 bo dem loi voi nhanh CareData ben tren de sau 3 lan loi lien tiep thi bao ro.
            _autoSyncFailCount = (_autoSyncFailCount || 0) + 1;
            if (_autoSyncFailCount >= 3) showSyncErrorBanner('Lỗi tải đơn hàng: ' + ordJson.error);
          }
        }
      } catch(orderErr) {
        console.warn('Orders fetch error:', orderErr.message);
        if (isManual) {
          toast('⚠ Không tải được đơn hàng: ' + orderErr.message);
        } else {
          _autoSyncFailCount = (_autoSyncFailCount || 0) + 1;
          if (_autoSyncFailCount >= 3) showSyncErrorBanner('Không tải được đơn hàng: ' + orderErr.message);
        }
      }
      // ── Tập SĐT có trong "dữ liệu đơn" (chỉ để lọc nguồn, không kéo chi tiết) ──
      try {
        const dpR = await _gsFetchTO_(gsUrl + sepChar + 'action=donPhones', 40000);
        const dpText = await dpR.text();
        // NGUYÊN NHÂN GỐC lag định kỳ: trước đây khối này JSON.parse + dựng lại Set + saveLS (JSON.stringify ghi
        // localStorage, đồng bộ trên luồng chính) 5 map lớn theo SĐT MỖI lần kéo, kể cả khi server trả y hệt lần trước.
        // Nay chỉ xử lý khi nội dung thật sự đổi (giống cách _lastCareText/_lastOrdersText đã làm).
        if (dpText !== _lastDonText) {
          const dpJson = JSON.parse(dpText);   // lỗi parse -> nhảy xuống catch, _lastDonText chưa đổi nên nhịp sau thử lại
          _lastDonText = dpText; _forceFullBuildFromCareLeads = true;   // dữ liệu đơn doi -> phai build lai (nguon/hang KH)
          if (dpJson && dpJson.phones) { donPhoneSet = new Set(dpJson.phones); saveLS('ome_don_phones', dpJson.phones); }
          if (dpJson && dpJson.saleByPhone) { donSaleByPhone = dpJson.saleByPhone; saveLS('ome_don_sale_by_phone', dpJson.saleByPhone); }
          if (dpJson && dpJson.lastDateByPhone) { donLastDateByPhone = dpJson.lastDateByPhone; saveLS('ome_don_last_date', dpJson.lastDateByPhone); }
          if (dpJson && dpJson.statsByPhone) { donStatsByPhone = dpJson.statsByPhone; _posStatsOn = Object.keys(donStatsByPhone).length > 0; saveLS('ome_don_stats', dpJson.statsByPhone); }
          if (dpJson && dpJson.orderCountByPhone) { donOrderCountByPhone = dpJson.orderCountByPhone; saveLS('ome_don_order_count', dpJson.orderCountByPhone); }
        }
      } catch(dpErr) { console.warn('donPhones fetch error:', dpErr.message); }
      // ── Nguồn "CSKH-Duyên" (sheet thứ 3, có thể tới hàng trăm nghìn dòng) — CHỈ kéo bản "nhẹ"
      // [phone,name,tier] mỗi dòng (action=cskhDuyenLite), KHÔNG kéo đủ 17 trường (địa chỉ/công
      // ty/nợ/email/ghi chú...) mỗi vòng poll nữa — kéo full từng dòng làm CRM lag nặng khi data
      // lên tới ~134k dòng (payload nhiều chục MB + localStorage + duyệt lại mỗi 30s). Chi tiết
      // đầy đủ 1 khách chỉ kéo riêng, LƯỜI (lazy) khi CS thực sự mở hồ sơ khách đó — xem
      // _loadCskhDetailForPhone_ ở renderInfoTab.
      // CSKH-Duyên gần như khong doi: chi keo lai o lan dau, moi 10 phut, hoac khi bam Sync thu cong
      if (await _pullCskhLiteOnce_(isManual)) _forceFullBuildFromCareLeads = true;
    } else if (!_cskhPulledAt) {
      // Lần kéo CSKH-Duyên trước lỗi/chưa xong -> tự thử lại (có giãn cách), KHÔNG chờ tới nhịp kéo đơn tiếp theo
      if (await _pullCskhLiteOnce_(isManual)) _forceFullBuildFromCareLeads = true;
    }

    // ── Nguồn "Chăm sóc" (sheet riêng, KH thêm nhanh qua Pancake AI/Zalo AI/nút "+Thêm KH
    // mới") — CHẠY MỖI TICK (3s), KHÔNG còn phụ thuộc nhịp kéo đơn hàng nặng (~30s, xem
    // pullOrders ở trên). Sheet này nhỏ (chỉ các KH được thêm tay), nên kéo thường xuyên không
    // tốn kém, và khách mới cần hiện NGAY để CS lọc theo "nguồn dữ liệu: Chăm sóc" thấy đúng.
    //
    // BUG (đã sửa): trước đây khối này nằm TRONG if(pullOrders) — nghĩa là ở đa số các tick 3s
    // (khi pullOrders=false), careLeads không được kéo lại; đồng thời nhánh rebuildCareOnCustomers()
    // (chạy khi orderCount=0, tức đa số các tick) CHỈ cập nhật field cho khách ĐÃ CÓ SẴN trong
    // allCustomers, KHÔNG BAO GIỜ tự thêm khách mới — nên CS thêm khách mới nguồn "Chăm sóc" phải
    // đợi tới đúng tick kéo đầy đủ tiếp theo (~30s) mới hiện, và nếu tick đó lỗi/trả về 0 đơn thì
    // không hiện luôn cho tới khi F5. Giờ kéo độc lập mỗi 3s + phát hiện SĐT mới để ép
    // buildCustomers() đầy đủ ngay khi cần, không phụ thuộc orderCount.
    try {
      const clR = await _gsFetchTO_(gsUrl + sepChar + 'action=careLeads', 30000);
      const clText = await clR.text();
      // NGUYÊN NHÂN GỐC lag nền mỗi tick: trước đây mỗi tick đều parse + dựng lại careLeads + saveLS (ghi localStorage đồng bộ)
      // + quét _assignCustMap() dù sheet "KH Chăm sóc mới" không đổi. Nay so chuỗi trả về, y hệt lần trước thì bỏ qua.
      if (clText !== _lastCareLeadsText) {
        const clJson = JSON.parse(clText);   // lỗi parse -> catch bên dưới (như clR.json() trước đây)
        if (clJson && clJson.rows) {
          const newLeads = {};
          clJson.rows.forEach(function(r){ if (r.phone) newLeads[r.phone] = { name: r.name||'', note: r.note||'', cs: r.cs||'', createdAt: r.createdAt||'', page: r.page||'', source: r.source||'', nhuCau: r.nhuCau||'', viTriDeo: r.viTriDeo||'', vatPham: r.vatPham||'' }; });
          const knownPhones = _assignCustMap();   // Map cache, khong dung lai Set 136k phan tu moi tick
          for (const ph in newLeads) {
            if (!knownPhones.has(ph)) { _forceFullBuildFromCareLeads = true; break; }
          }
          careLeads = newLeads;
          saveLS('ome_care_leads', careLeads);
        }
        _lastCareLeadsText = clText;   // chỉ đánh dấu "đã xử lý" SAU khi xử lý xong, lỗi giữa chừng thì nhịp sau tự thử lại
      }
    } catch(clErr) { console.warn('careLeads fetch error:', clErr.message); }

    // Khong co gi moi o CareData / don hang / nguon khac -> bo qua toan bo phan parse + ghi localStorage + ve lai ben duoi
    if (_careSame && !pullOrders && !isManual && !_forceFullBuildFromCareLeads) {
      await _pullAssignAndBroadcastThrottled(false);
      return;
    }
    let count = 0;
    let _dpPhoneChanged = false; // true nếu KH đang mở trong panel chi tiết vừa có dữ liệu mới (vd: từ Zalo AI extension)
    // Lich hen: gom 1 lan roi loc/them 1 lan (truoc day schedules.filter(...) cho TUNG dong CareData => O(dong x lich))
    const _schedDrop = new Set(), _schedNew = new Map();
    for (const row of (d.rows || [])) {
      if (row.updated && String(row.updated) > _careMaxUpd) _careMaxUpd = String(row.updated);
      if (!row.phone) continue;
      // Normalize phone từ GS (tránh mất số 0 đầu do Excel/GSheets lưu kiểu số)
      const _normPh = (typeof normPhone === 'function') ? (normPhone(row.phone) || String(row.phone)) : String(row.phone);
      // Không ghi đè khách đang chỉnh sửa/đang ghi lên GS chưa xong (tránh mất dữ liệu & nhấp nháy về dữ liệu cũ)
      var _ph2 = String(row.phone);
      if ((typeof _careQueue !== 'undefined' && (_careQueue.has(_normPh) || _careQueue.has(_ph2))) ||
          (typeof _careWriting !== 'undefined' && (_careWriting.has(_normPh) || _careWriting.has(_ph2)))) { count++; continue; }
      const _oldUpdated = (careData[_normPh] || {}).updated || '';
      careData[_normPh] = {
        status: row.status||'', zalo: row.zalo||'', cs: row.cs||'', note: row.note||'',
        schedGoi: row.schedGoi||'', schedGoiNote: row.schedGoiNote||'',
        schedSP: row.schedSP||'', schedSPNote: row.schedSPNote||'',
        schedCS: row.schedCS||'', schedCSNote: row.schedCSNote||'',
        schedHen: row.schedHen||'', schedHenNote: row.schedHenNote||'',
        updated: row.updated||'',
        khStatus: row.khStatus||'', nickZalos: row.nickZalos||[], zaloPhones: row.zaloPhones||[], birthday: row.birthday||'', tag: row.tag||'',
        custom: (row.custom && typeof row.custom === 'object') ? row.custom : {}
      };
      // KH này đang được xem trong panel chi tiết (openDp) và vừa có bản ghi mới hơn (vd: CS vừa lưu từ Zalo AI extension)
      if (typeof currentPhone !== 'undefined' && currentPhone &&
          (_normPh === currentPhone || _ph2 === currentPhone) &&
          row.updated && _oldUpdated && row.updated !== _oldUpdated) {
        _dpPhoneChanged = true;
      }
      if (row.schedules !== undefined) {
        try {
          const sc = row.schedules ? JSON.parse(row.schedules) : [];
          // Thay vì chỉ cộng dồn (khiến lịch đã xoá trên Sheet không bao giờ mất khỏi app),
          // xoá hết lịch cũ của khách này rồi nạp đúng danh sách hiện có từ Sheet (dong cuoi cung cua cung SDT thang).
          _schedDrop.add(_normPh); _schedDrop.add(_ph2);
          _schedNew.set(_normPh, sc);
        } catch(e){}
      }
      count++;
    }
    if (_schedDrop.size) {
      schedules = schedules.filter(s => !_schedDrop.has(s.phone));
      _schedNew.forEach(sc => { for (const it of sc) schedules.push(it); });
    }
    if (_isDelta) { if (!_careSame) { _invalidateFilterCache(); _persistCareSoon(); } }
    else if (!_careSame) saveLS('ome_care', careData);
    if (_careMaxUpd && (!_isDelta || _careMaxUpd > _careSince)) _careSince = _careMaxUpd;
    if (_schedDrop.size) { saveLS('ome_sched', schedules); saveLS('ome_schedules', schedules); }
    // Pull cấu hình tình trạng CS (nếu admin đã đồng bộ lên GSheets)
    if (d.careStatus && Array.isArray(d.careStatus) && d.careStatus.length) {
      _applyCareStatusFromGS(d.careStatus);
    }
    if (orderCount > 0 || _forceFullBuildFromCareLeads) {
      buildCustomers();
      show('syncbtn');
      show('pushbtn'); show('fullsyncbtn'); show('dupbtn');
    } else {
      rebuildCareOnCustomers();
    }

    // Pull chiến dịch (sheet AssignData) — robust, tách riêng để luôn chạy dù order lớn
    await _pullAssignAndBroadcastThrottled(isManual || pullOrders);

    applyFilters();
    updateStats();
    updateSidebarBadges();
    updateSchedBadges();
    if (!_isDelta) _lastCareText = careText;   // da xu ly xong ban FULL nay — nhip sau neu giong het thi bo qua (xem dau ham)
    if (_dpPhoneChanged) _maybeRefreshOpenDp();
    if (isManual) {
      hide('loverlay');
      if (orderCount > 0) {
        syncToast(`✓ Xong — đã tải ${orderCount} đơn hàng + ${count} bản ghi CS`);
      } else {
        syncToast(`✓ Xong — đã đồng bộ ${count} bản ghi CS`);
      }
    }
    // NGUYEN NHAN GOC (2026-11-04): _autoSyncFailCount CHI TANG, khong bao gio ve 0 -> "so lan loi LIEN TIEP" thuc ra la tong loi tu luc mo trang;
    // gap 3 loi roi rac la banner "Auto-sync that bai" hien mai va (nay co lui nhip) may se bi cham mai. Nhip nay khong them loi nao -> dat lai 0.
    if ((_autoSyncFailCount || 0) === _failAtStart) _autoSyncFailCount = 0;
  } catch(e) {
    if (isManual) { hide('loverlay'); toast('❌ Lỗi sync: ' + e.message + ' — Kiểm tra quyền deploy Apps Script'); }
    else {
      console.warn('Auto-sync error:', e.message);
      _autoSyncFailCount = (_autoSyncFailCount || 0) + 1;
      if (_autoSyncFailCount >= 3) { showSyncErrorBanner(); }
    }
  }
}

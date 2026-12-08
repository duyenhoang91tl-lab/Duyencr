// XUẤT HÓA ĐƠN AMIS — GIAO DIỆN (nút "📤 Xuất HĐ AMIS" ở tab Đơn hàng → Đơn CRM). Lõi + test: js/106-amis-core.js, tools/test-amis-export.js.
// Xuất đúng các đơn đang hiện (theo khoảng ngày + ô tìm), bỏ Hủy/Hoàn. Chỉ admin / kế toán. Cấu hình lưu localStorage 'ome_amis_cfg' (từng máy).
var _amis = { catalog: null, catErr: '', cfg: null, res: null, orders: [], fmt: 'xls', busy: false };
function _amisEsc(s) { return (typeof esc === 'function') ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function amisCan_() { try { var r = String((typeof currentUser !== 'undefined' && currentUser && currentUser.role) || '').toLowerCase(); return r === 'admin' || r.indexOf('ketoan') > -1 || r.indexOf('kế toán') > -1; } catch (e) { return false; } }
function _amisCfgLoad() { var o = {}; try { o = JSON.parse(localStorage.getItem('ome_amis_cfg') || '{}') || {}; } catch (e) {} return o; }
function _amisCfgSave(o) { try { localStorage.setItem('ome_amis_cfg', JSON.stringify(o)); } catch (e) {} }
// Cấu hình DÙNG CHUNG trên server (Settings 'amisCfg'; chỉ admin ghi — GAS chặn người khác). Có bản chung → mọi máy dùng bản đó; chưa có → dùng bản lưu từng máy.
function amisIsAdmin_() { try { return String((typeof currentUser !== 'undefined' && currentUser && currentUser.role) || '').toLowerCase() === 'admin'; } catch (e) { return false; } }
async function _amisSharedLoad() {
  try {
    if (typeof gsUrl === 'undefined' || !gsUrl) return null;
    var r = await fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=getSetting&key=amisCfg&_=' + Date.now(), { redirect: 'follow' }), d = await r.json();
    var o = d && d.value ? JSON.parse(d.value) : null; return o && typeof o === 'object' ? o : null;
  } catch (e) { return null; }
}
async function _amisSharedSave(cfg) {
  try {
    var r = await fetch(gsUrl, { method: 'POST', body: JSON.stringify({ action: 'setSetting', key: 'amisCfg', value: JSON.stringify(cfg) }) }), d = await r.json();
    if (d && d.error) throw new Error(d.error); _amis.note = '✓ Đã lưu cấu hình dùng chung cho mọi máy.';
  } catch (e) { _amis.note = '⚠ Chưa lưu được cấu hình dùng chung: ' + (e && e.message || e); }
  _amisPaint();
}
// "Tên sale=NV-01" mỗi dòng ⇄ {tên: mã}
function _amisMapParse(txt) { var m = {}; String(txt || '').split(/\r?\n/).forEach(function (l) { var i = l.lastIndexOf('='); if (i < 1) return; var k = l.slice(0, i).trim(), v = l.slice(i + 1).trim(); if (k && v) m[k] = v; }); return m; }
function _amisMapText(m) { return Object.keys(m || {}).map(function (k) { return k + '=' + m[k]; }).join('\n'); }
async function _amisLoadCatalog() {
  if (_amis.catalog) return _amis.catalog;
  try { var r = await fetch('data/amis-catalog.json?v=20261204a'); if (!r.ok) throw new Error('HTTP ' + r.status); _amis.catalog = await r.json(); _amis.catErr = ''; }
  catch (e) { _amis.catErr = 'Không tải được danh mục vật tư (data/amis-catalog.json): ' + (e && e.message || e); _amis.catalog = null; }
  return _amis.catalog;
}
function _amisRecalc() {
  var cfg = _amis.cfg || {};
  _amis.res = amisBuildRows_(_amis.orders, cfg, _amis.catalog);
}
function _amisWarnHtml(res) {
  var w = res.warnings || [], sk = res.skipped || [], out = '';
  var by = {}; w.forEach(function (x) { (by[x.code] = by[x.code] || []).push(x); });
  var LBL = { NOT_IN_CATALOG: 'Mã không có trong danh mục vật tư', NO_TK_DT: 'Mã thiếu TK doanh thu', NO_TK_GV: 'Mã thiếu TK giá vốn', NO_CODE: 'Dòng thiếu mã hàng', NO_PHONE: 'Đơn thiếu SĐT',
    NO_ADDR: 'Đơn online thiếu địa chỉ', NV_DEFAULT: 'Sale chưa có mã NV (dùng mặc định)', NO_EXTRA_CODE: 'Phí chưa có mã hàng (bỏ qua)' };
  Object.keys(by).forEach(function (k) {
    var seen = {}, lines = by[k].filter(function (x) { var key = x.msg; if (seen[key]) return false; seen[key] = 1; return true; });
    out += '<details style="margin:4px 0"><summary style="cursor:pointer;color:#b45309;font-weight:600">⚠ ' + _amisEsc(LBL[k] || k) + ' (' + by[k].length + ')</summary><div style="font-size:12px;padding:4px 0 0 14px;max-height:140px;overflow:auto">' +
      lines.slice(0, 60).map(function (x) { return _amisEsc(x.orderId) + ': ' + _amisEsc(x.msg); }).join('<br>') + (lines.length > 60 ? '<br>… và ' + (lines.length - 60) + ' dòng nữa' : '') + '</div></details>';
  });
  if (sk.length) out += '<details style="margin:4px 0"><summary style="cursor:pointer;color:var(--muted);font-weight:600">⏭ Bỏ qua ' + sk.length + ' đơn</summary><div style="font-size:12px;padding:4px 0 0 14px;max-height:120px;overflow:auto">' +
    sk.slice(0, 60).map(function (x) { return _amisEsc(x.orderId) + ': ' + _amisEsc(x.why); }).join('<br>') + '</div></details>';
  return out || '<div style="color:#15803d">✓ Không có cảnh báo.</div>';
}
function _amisField(label, id, val, w) { return '<label style="display:flex;flex-direction:column;font-size:12px;gap:2px;flex:1 1 ' + (w || 140) + 'px"><span style="color:var(--muted)">' + label + '</span><input id="' + id + '" class="ml-q" style="flex:none" value="' + _amisEsc(val) + '" onchange="_amisCfgChange()"></label>'; }
function _amisModalHtml() {
  var cfg = amisCfg_(_amis.cfg), res = _amis.res || { rows: [], warnings: [], skipped: [], vouchers: 0 };
  var sumTt = 0, sumCk = 0; res.rows.forEach(function (r) { sumTt += Number(r[28]) || 0; sumCk += Number(r[30]) || 0; });
  var vnd = function (n) { return (typeof _croVnd === 'function') ? _croVnd(n) : String(Math.round(n)); };
  return '<div style="background:var(--card,#fff);color:var(--text,#111);border-radius:12px;max-width:760px;width:94vw;max-height:calc(var(--vh,1vh)*90);overflow:auto;padding:16px 18px;box-shadow:0 10px 40px rgba(0,0,0,.3)">' +
    '<div style="display:flex;align-items:center;gap:8px"><div style="font-size:16px;font-weight:700;flex:1">📤 Xuất hóa đơn AMIS (mẫu kế toán)</div><button class="btn sm" onclick="amisExportClose()">✕</button></div>' +
    (_amis.catErr ? '<div style="color:#b91c1c;font-size:13px;margin:8px 0">' + _amisEsc(_amis.catErr) + ' — vẫn xuất được nhưng mọi mã sẽ bị cảnh báo.</div>' : '') +
    '<div style="font-size:13px;margin:8px 0"><b>' + res.vouchers + '</b> chứng từ · <b>' + res.rows.length + '</b> dòng hàng · thành tiền <b>' + vnd(sumTt) + '</b> · chiết khấu <b>' + vnd(sumCk) + '</b> · thực thu <b>' + vnd(sumTt - sumCk) +
    '</b></div>' +
    '<div style="border:1px solid var(--border,#ddd);border-radius:8px;padding:8px 10px;margin-bottom:10px">' + _amisWarnHtml(res) + '</div>' +
    '<details style="margin-bottom:10px"><summary style="cursor:pointer;font-weight:600">⚙ Cấu hình xuất</summary><div style="font-size:12px;color:var(--muted);margin-top:6px">' + _amisEsc(_amis.note || (_amis.shared ? 'Đang dùng cấu hình chung (admin đặt).' : (amisIsAdmin_() ? 'Chưa có cấu hình chung — bạn là admin: chỉnh và thay đổi sẽ lưu cho mọi máy.' : 'Chưa có cấu hình chung — thay đổi chỉ lưu trên máy này.'))) + '</div><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">' +
    '<label style="display:flex;flex-direction:column;font-size:12px;gap:2px;flex:1 1 160px"><span style="color:var(--muted)">Số chứng từ</span><select id="amis-vm" class="ml-q" style="flex:none" onchange="_amisCfgChange()"><option value="orderId"' + (cfg.voucherMode === 'orderId' ? ' selected' : '') + '>Lấy mã đơn CRM</option><option value="seq"' + (cfg.voucherMode === 'seq' ? ' selected' : '') + '>Số tăng dần (M + số)</option></select></label>' +
    _amisField('Tiền tố (nếu tăng dần)', 'amis-vp', cfg.voucherPrefix, 100) + _amisField('Số bắt đầu − 1 (vd 49810 → M49811)', 'amis-vs', cfg.voucherStart, 140) +
    _amisField('Mã NV mặc định', 'amis-nv', cfg.nvDefault, 100) + _amisField('Mã hàng cước vận chuyển', 'amis-ship', cfg.shipCode, 120) + _amisField('Mã hàng phụ thu (trống = bỏ qua)', 'amis-sur', cfg.surchargeCode, 140) +
    _amisField('Kho Quầy', 'amis-kq', cfg.khoQuay, 90) + _amisField('Kho Online', 'amis-ko', cfg.khoOnline, 90) +
    '<label style="display:flex;flex-direction:column;font-size:12px;gap:2px;flex:1 1 100%"><span style="color:var(--muted)">Mã NV theo tên sale (mỗi dòng: Tên sale=NV-01)</span><textarea id="amis-map" class="ml-q" rows="3" style="flex:none" onchange="_amisCfgChange()">' + _amisEsc(_amisMapText(cfg.nvMap)) + '</textarea></label>' +
    '</div></details>' +
    '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><label style="font-size:12px">Định dạng: <select id="amis-fmt" class="ml-q" style="flex:none;max-width:200px" onchange="_amis.fmt=this.value"><option value="xls"' + (_amis.fmt === 'xls' ? ' selected' : '') + '>.xls (giống file mẫu)</option><option value="xlsx"' + (_amis.fmt === 'xlsx' ? ' selected' : '') + '>.xlsx</option></select></label>' +
    '<button class="btn primary" ' + (res.rows.length ? '' : 'disabled ') + 'onclick="amisExportDownload()">⬇ Tải file xuất</button><span style="font-size:12px;color:var(--muted)">Trước khi up: xem cảnh báo, và kiểm tra Misa có báo lỗi cột/dòng không.</span></div></div>';
}
function _amisPaint() { var m = document.getElementById('amis-modal'); if (m) m.firstChild.outerHTML = _amisModalHtml(); }
function _amisCfgChange() {
  var g = function (id) { var e = document.getElementById(id); return e ? e.value : ''; };
  _amis.cfg = { voucherMode: g('amis-vm') === 'seq' ? 'seq' : 'orderId', voucherPrefix: g('amis-vp'), voucherStart: Number(g('amis-vs')) || 0, nvDefault: g('amis-nv').trim() || 'NV-01', shipCode: g('amis-ship').trim(),
    surchargeCode: g('amis-sur').trim(), khoQuay: g('amis-kq').trim() || 'KH.QUAY', khoOnline: g('amis-ko').trim() || 'KH.TP', nvMap: _amisMapParse(g('amis-map')) };
  if (amisIsAdmin_()) { _amisCfgSave(_amis.cfg); _amis.shared = true; _amis.note = 'Đang lưu cấu hình dùng chung…'; _amisSharedSave(_amis.cfg); }
  else if (!_amis.shared) _amisCfgSave(_amis.cfg);
  else _amis.note = 'Cấu hình chung do admin đặt — thay đổi của bạn chỉ áp dụng cho lần xuất này.';
  _amisRecalc(); _amisPaint();
}
async function amisExportOpen() {
  if (!amisCan_()) { alert('Chỉ admin / kế toán được xuất hóa đơn AMIS.'); return; }
  if (typeof _cro === 'undefined' || _cro.mode !== 'crm' || !_cro.data) { alert('Mở tab Đơn hàng → Đơn CRM và chọn khoảng ngày trước.'); return; }
  _amis.orders = (typeof _croFiltered === 'function') ? _croFiltered(_cro.data.orders || [], _cro.q) : (_cro.data.orders || []);
  _amis.orders = _amis.orders.slice().sort(function (a, b) { return (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0); });   // chứng từ theo thứ tự thời gian
  if (!_amis.orders.length) { alert('Không có đơn nào trong danh sách đang xem.'); return; }
  await _amisLoadCatalog();
  var sh = await _amisSharedLoad(); _amis.shared = !!sh; _amis.note = '';
  _amis.cfg = sh || _amisCfgLoad(); _amisRecalc();
  var old = document.getElementById('amis-modal'); if (old) old.remove();
  var d = document.createElement('div'); d.id = 'amis-modal'; d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:99999;display:flex;align-items:center;justify-content:center';
  d.innerHTML = _amisModalHtml(); document.body.appendChild(d);
}
function amisExportClose() { var m = document.getElementById('amis-modal'); if (m) m.remove(); }
function amisExportDownload() {
  if (typeof XLSX === 'undefined') { alert('Thư viện Excel chưa tải xong (cần mạng). Thử lại sau vài giây.'); return; }
  var res = _amis.res; if (!res || !res.rows.length) return;
  var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, amisBuildSheet_(res.rows), 'Ban hang');
  var xls = _amis.fmt !== 'xlsx', a = (_cro.from || 'tatca'), b = (_cro.to || _cro.from || 'tatca');
  try { XLSX.writeFile(wb, 'HD_AMIS_' + a + '_' + b + (xls ? '.xls' : '.xlsx'), { bookType: xls ? 'biff8' : 'xlsx' }); }
  catch (e) { alert('Lỗi tạo file: ' + (e && e.message || e)); }
}

// ── LÊN ĐƠN: nhãn kiểm tra mã SP với danh mục kế toán (dưới ô "Mã SP" của form đơn, js/99-d-crm-order.js) ──
// Mã có trong danh mục + đủ TK → ✓ kèm "Tên xuất hóa đơn"; mã lạ / thiếu TK → ⚠ để người lên đơn biết TRƯỚC khi kế toán xuất HĐ. Không chặn lưu đơn.
function amisCodeBadge_(code) {
  code = String(code || '').trim(); if (!code) return '';
  if (!_amis.catalog) {
    if (!_amis.loading && !_amis.catErr) { _amis.loading = true; _amisLoadCatalog().then(function () { _amis.loading = false; try { (_co.items || []).forEach(function (x, i) { _coCodeRender(i); }); } catch (e) {} }); }
    return '';
  }
  if (!_amis.byCode) { _amis.byCode = {}; (_amis.catalog.items || []).forEach(function (it) { _amis.byCode[String(it.code).toUpperCase()] = it; }); }
  var c = _amis.byCode[code.toUpperCase()];
  if (!c) return ' <span style="color:#b45309" title="Kế toán chưa có mã này → xuất hóa đơn AMIS sẽ bị cảnh báo">⚠ Mã chưa có trong danh mục kế toán</span>';
  if (!c.tkDoanhThu || !c.tkGiaVon) return ' <span style="color:#b45309" title="Danh mục kế toán thiếu tài khoản cho mã này">⚠ Danh mục kế toán thiếu TK: ' + _amisEsc(c.name) + '</span>';
  return ' <span style="color:var(--muted)">✓ Kế toán: ' + _amisEsc(c.name) + '</span>';
}

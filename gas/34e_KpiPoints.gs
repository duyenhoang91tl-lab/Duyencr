// ════════════════════════════════════════════════════════════════════════════════════════
//  ĐIỂM KPI NHIỀU CHỈ TIÊU (mục 8, docs/CRM-11-HANG-MUC-TRANG-THAI.md) — bước B1: HÀM THUẦN + action lưu/đọc cấu hình (chưa có giao diện).
//  Duyên chốt (5/12): chỉ tiêu do ADMIN HOẶC TRƯỞNG BỘ PHẬN TỰ CÀI. Admin sửa mọi bộ phận; trưởng bộ phận (vai trò leader) CHỈ sửa bộ phận (cột 'team' của tài khoản) của mình.
//  Công thức (docx): điểm = Σ [ trọng số × min( đạt ÷ định mức , trần ) ]; trọng số các chỉ tiêu của 1 bộ phận PHẢI cộng đúng 100 → đạt đủ mọi định mức = 100 điểm, vượt tối đa bằng trần.
//  Cấu hình ở Settings 'kpiPointsConfig' = { departments: { "<bộ phận>": { metrics: [ {key, label, weight, target, cap} ] } } } — khoá này CHỈ ghi qua action kpiPointsSave (có kiểm quyền).
// ════════════════════════════════════════════════════════════════════════════════════════
var KPIPTS_SECTION_ = 1;
var KPIPTS_DEFAULT_CAP_ = 1.2, KPIPTS_MAX_METRICS_ = 12;
// Kiểm tra + chuẩn hoá danh sách chỉ tiêu 1 bộ phận. Trả { metrics } hoặc { error }.
function _kpiPtsNormMetrics_(list) {
  if (!Array.isArray(list) || !list.length) return { error: 'Can it nhat 1 chi tieu.' };
  if (list.length > KPIPTS_MAX_METRICS_) return { error: 'Toi da ' + KPIPTS_MAX_METRICS_ + ' chi tieu.' };
  var out = [], seen = {}, sum = 0;
  for (var i = 0; i < list.length; i++) {
    var m = list[i] || {}, key = String(m.key || '').trim().toLowerCase(), label = String(m.label || '').trim(), w = Number(m.weight), t = Number(m.target), c = (m.cap === undefined || m.cap === null || m.cap === '') ? KPIPTS_DEFAULT_CAP_ : Number(m.cap);
    if (!/^[a-z0-9_]{1,30}$/.test(key)) return { error: 'Ma chi tieu #' + (i + 1) + ' khong hop le (chi a-z, 0-9, _ , toi da 30 ky tu).' };
    if (seen[key]) return { error: 'Trung ma chi tieu: ' + key };
    if (!label || label.length > 60) return { error: 'Ten chi tieu "' + key + '" khong hop le (1-60 ky tu).' };
    if (!isFinite(w) || w < 0 || w > 100) return { error: 'Trong so "' + key + '" phai tu 0 den 100.' };
    if (!isFinite(t) || t <= 0) return { error: 'Dinh muc "' + key + '" phai lon hon 0.' };
    if (!isFinite(c) || c < 1 || c > 3) return { error: 'Tran "' + key + '" phai tu 1 den 3 (1 = khong thuong them khi vuot).' };
    seen[key] = 1; sum += w; out.push({ key: key, label: label, weight: w, target: t, cap: c });
  }
  if (Math.abs(sum - 100) > 0.01) return { error: 'Tong trong so phai bang 100 (hien ' + Math.round(sum * 100) / 100 + ').', weightSum: sum };
  return { metrics: out, weightSum: 100 };
}
// Ai được sửa bộ phận nào: admin → mọi bộ phận; leader → CHỈ bộ phận trùng cột 'team' của mình (bỏ dấu, không phân biệt hoa thường; team rỗng → không được).
function _kpiPtsCanEdit_(user, dept) {
  var role = String((user && user.role) || '').toLowerCase(); if (role === 'admin') return true;
  var tm = _kpiFold_((user && user.team) || ''); return role === 'leader' && !!tm && tm === _kpiFold_(dept);
}
function _kpiPtsCfgParse_(raw) {
  var o = raw; if (typeof raw === 'string') { try { o = JSON.parse(raw); } catch (e) { o = null; } }
  o = (o && typeof o === 'object') ? o : {}; var deps = (o.departments && typeof o.departments === 'object') ? o.departments : {}, out = { departments: {} };
  Object.keys(deps).forEach(function (d) { var n = _kpiPtsNormMetrics_((deps[d] || {}).metrics); if (n.metrics) out.departments[d] = { metrics: n.metrics }; });
  return out;
}
// Áp 1 lần sửa vào cấu hình hiện có. Trả { cfg } (bản mới, KHÔNG sửa bản cũ) hoặc { error, code }. Bộ phận khác không bị đụng tới.
function _kpiPtsApplyEdit_(curCfg, dept, metrics, user) {
  dept = String(dept || '').trim(); if (!dept || dept.length > 60) return { error: 'Thieu ten bo phan.' };
  if (!_kpiPtsCanEdit_(user, dept)) return { error: 'Chi admin hoac truong bo phan cua "' + dept + '" moi duoc sua chi tieu.', code: 'FORBIDDEN' };
  var n = _kpiPtsNormMetrics_(metrics); if (n.error) return { error: n.error };
  var cfg = _kpiPtsCfgParse_(JSON.parse(JSON.stringify(curCfg || {}))), exist = null;
  Object.keys(cfg.departments).forEach(function (d) { if (_kpiFold_(d) === _kpiFold_(dept)) exist = d; });
  cfg.departments[exist || dept] = { metrics: n.metrics };
  return { cfg: cfg, dept: exist || dept };
}
// Tính điểm. actuals = { keyChiTieu: số đạt }. Chỉ tiêu thiếu số liệu tính 0 điểm (ghi missing). Trả { points, items, weightSum }.
function _kpiPtsScore_(metrics, actuals) {
  var items = [], pts = 0, ws = 0; actuals = actuals || {};
  (metrics || []).forEach(function (m) {
    var has = actuals[m.key] !== undefined && actuals[m.key] !== null && actuals[m.key] !== '' && isFinite(Number(actuals[m.key])), a = has ? Math.max(0, Number(actuals[m.key])) : 0;
    var cap = (m.cap >= 1 && m.cap <= 3) ? m.cap : KPIPTS_DEFAULT_CAP_, ratio = m.target > 0 ? a / m.target : 0, capped = Math.min(ratio, cap), contrib = (Number(m.weight) || 0) * capped; pts += contrib; ws += m.weight;
    items.push({ key: m.key, label: m.label, weight: m.weight, target: m.target, actual: a, ratio: Math.round(ratio * 1000) / 1000, capped: Math.round(capped * 1000) / 1000, points: Math.round(contrib * 100) / 100, missing: !has });
  });
  return { points: Math.round(pts * 100) / 100, items: items, weightSum: ws };
}
var KPIPTS_GET_ACTIONS_ = { kpiPointsGet: 1, kpiPointsReport: 1 };
var KPIPTS_POST_ACTIONS_ = { kpiPointsSave: 1 };
function kpiPointsDoGet_(action, p) {
  try {
    var a = _khoAuth_(p); if (a.err) return a.err;
    if (action === 'kpiPointsReport') return jsonOut_(kpiPointsReport_(a.user, p && p.period, p && p.dept));
    var cfg = _kpiPtsCfgParse_(getSetting_('kpiPointsConfig')), role = String(a.user.role || '').toLowerCase(), mine = _kpiFold_(a.user.team || '');
    var deps = {}; Object.keys(cfg.departments).forEach(function (d) { deps[d] = { metrics: cfg.departments[d].metrics, canEdit: _kpiPtsCanEdit_(a.user, d) }; });
    return jsonOut_({ ok: true, departments: deps, myTeam: String(a.user.team || ''), canCreate: role === 'admin' || (role === 'leader' && !!mine), sources: Object.keys(KPIPTS_SOURCES_).map(function (k) { return { key: k, label: KPIPTS_SOURCES_[k].label }; }) });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi doc chi tieu KPI: ' + (err && err.message || err) }); }
}
function kpiPointsDoPost_(action, d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    return _khoWithLock_(function () {
      var cur = null; try { cur = getSetting_('kpiPointsConfig'); } catch (e) {}
      var r = _kpiPtsApplyEdit_(_kpiPtsCfgParse_(cur), d && d.dept, d && d.metrics, a.user);
      if (!r.cfg) return jsonOut_({ ok: false, error: r.error, code: r.code || '' });
      var res = setSetting_('kpiPointsConfig', JSON.stringify(r.cfg));   // setSetting_ tu ghi AuditLog (cu → moi) theo nguoi dung token
      return jsonOut_({ ok: true, dept: r.dept, metrics: r.cfg.departments[r.dept].metrics });
    });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi luu chi tieu KPI: ' + (err && err.message || err) }); }
}

// ── Bước B2a: GHÉP CHỈ TIÊU → SỐ LIỆU THẬT + BÁO CÁO ĐIỂM THEO BỘ PHẬN (GET kpiPointsReport) ──
// Số liệu từng người lấy từ buildTeamMetrics_ (cùng nguồn Tổng quan/Báo cáo G). Chỉ tiêu có `key` ngoài danh mục dưới đây → 0 điểm + báo `unknownKeys` (không đoán nguồn).
// "Càng thấp càng tốt" (đơn thất bại…) CHƯA hỗ trợ vì công thức min(đạt ÷ định mức, trần) chỉ đúng cho chỉ tiêu càng cao càng tốt → không đưa vào danh mục.
// tylechot cùng đơn vị với báo cáo (số %, vd 2,5 = 2,5%) → định mức nhập cùng đơn vị. "Tỷ lệ bán lại" chưa có số liệu theo từng sale → chưa có trong danh mục.
var KPIPTS_SOURCES_ = {
  doanhthu: { field: 'revenue', label: 'Doanh thu (đ)' }, sodon: { field: 'orders', label: 'Số đơn' }, pctkpi: { field: 'pct', label: '% đạt KPI bậc' },
  tylechot: { field: 'tyLeChot', label: 'Tỷ lệ chốt (%)' }, tuongtac: { field: 'tongTT', label: 'Số tương tác' }, sdtmangve: { field: 'sdtMangVe', label: 'SĐT mang về' }, khachmoi: { field: 'careLeads', label: 'Khách CS thêm mới' }
};
function _kpiPtsActualsOf_(person) {
  var a = {}; Object.keys(KPIPTS_SOURCES_).forEach(function (k) { var v = person ? person[KPIPTS_SOURCES_[k].field] : null; if (v !== null && v !== undefined && v !== '' && isFinite(Number(v))) a[k] = Number(v); });
  return a;
}
function kpiPointsReport_(user, period, dept) {
  var ym = /^\d{4}-\d{2}$/.test(String(period || '')) ? String(period) : _kpiPeriodOf_(_vnYmd_(new Date()));
  var cfg = _kpiPtsCfgParse_(getSetting_('kpiPointsConfig')), dn = null;
  Object.keys(cfg.departments).forEach(function (d) { if (dn === null && _kpiFold_(d) === _kpiFold_(dept)) dn = d; });
  if (dn === null) return { ok: false, error: 'Bo phan chua co chi tieu KPI.' };
  var metrics = cfg.departments[dn].metrics, unknown = metrics.filter(function (m) { return !KPIPTS_SOURCES_[m.key]; }).map(function (m) { return m.key; });
  var tm = buildTeamMetrics_(_ymFirstDay_(ym), _ymLastDay_(ym), null), seeAll = _kpiPtsCanEdit_(user, dn), mine = _kpiMyNames_(user).map(_kpiFold_), f = _kpiFold_(dn);
  var rows = (tm.list || []).filter(function (p) {
    if (_kpiFold_(p.dept) !== f && _kpiFold_(p.deptKey) !== f) return false;
    return seeAll || mine.indexOf(_kpiFold_(p.name)) >= 0;
  }).map(function (p) { var sc = _kpiPtsScore_(metrics, _kpiPtsActualsOf_(p)); return { name: p.name, points: sc.points, items: sc.items }; })
    .sort(function (x, y) { return y.points - x.points; });
  return { ok: true, period: ym, dept: dn, metrics: metrics, unknownKeys: unknown, canSeeAll: seeAll, rows: rows, warnings: tm.warnings || [] };
}


// ═══════════════════════════════════════════════════════════════════════════
//  BÁO CÁO B — MỤC 8–15 (Duyên 18/12/2026): tổng kết + danh sách TỪNG SALE theo Quầy / CSKH / Boss / toàn công ty.
//   8 Quầy · 9 CSKH · 10 Boss  = bảng TỔNG KẾT cả nhóm (số đơn, doanh thu, COD…)
//   11 Quầy · 12 CSKH · 13 Quầy+CSKH · 14 Boss = DANH SÁCH TỪNG SALE trong nhóm
//   15 Danh sách TOÀN CÔNG TY (mọi người phát sinh đơn) + ô lọc: Toàn công ty · Phòng KD chung/1/2 · Quầy · CSKH · Quầy+CSKH · từng Boss.
//  Nguồn: dòng bySale TOÀN CÔNG TY (bSaleMergedAll_) + d.orders (đếm đơn KHÔNG trùng) — KHÔNG bị bộ lọc Sale giới hạn, như mục 1. Chỉ admin thấy (như mục 4–7).
//  Quầy = người trong nhóm Sale "Quầy" (saleChannels) · CSKH = người trong phòng CSKH (saleDepts) — máy chủ trả d.groups {quay,cskh} (ngoài cache); chưa có thì Quầy lấy từ SALE_CHANNELS ở trình duyệt.
//  BOSS = LEADER của team trong Quản lý Team (Tâm, Hưng, Huy, Xoan): khớp theo TỪ trong tên leader (bỏ dấu) → "Huy" KHÔNG khớp "Huyền"; "Hưng"/"Hùng" cùng "hung" nên có thể nhầm 2 người.
//  Hàm thuần dựa vào các hàm có sẵn của js/11: _srTeamFold_, _srTeamFind_, _srTeamNameSet_, _srTeamPick_, _srDistinctOrdersOf_, _srSecBanner_, _srMoney, _srTotalRowHtml_, fmt, esc. Test: tools/test-b-groups.js
// ═══════════════════════════════════════════════════════════════════════════
var _BG_BOSSES_ = [{ key: 'tam', label: 'Tâm' }, { key: 'hung', label: 'Hưng' }, { key: 'huy', label: 'Huy' }, { key: 'xoan', label: 'Xoan' }];
var _BG_COLOR_ = { quay: '#b45309', cskh: '#0e7490', boss: '#6d28d9', all: '#047857' };
var _bgCtx_ = null;   // { rows, d, sets, labels } của lần vẽ gần nhất — để đổi ô lọc mục 15 không phải tải lại báo cáo
function _bgNum_(v) { return Number(v) || 0; }
// Các tên (mảng) → tập tên đã bỏ dấu, kèm bí danh cùng người (như _srTeamNameSet_)
function _bgNameSet_(names) { return _srTeamNameSet_({ leader: '', members: (names || []).slice() }); }
// Quầy lấy từ cấu hình trình duyệt khi máy chủ chưa trả groups (SALE_CHANNELS: tên→key nhóm; SALE_GROUPS: [{key,label}])
function _bgQuayFromClient_() {
  var out = [];
  try {
    var keys = {}; (typeof SALE_GROUPS !== 'undefined' ? SALE_GROUPS : []).forEach(function (g) { var kk = _srTeamFold_(g.key).replace(/\s+/g, ''), kl = _srTeamFold_(g.label).replace(/\s+/g, ''); if (/^(kenh)?quay/.test(kk) || /^(kenh)?quay/.test(kl)) keys[String(g.key)] = 1; });
    var ch = (typeof SALE_CHANNELS !== 'undefined' && SALE_CHANNELS) || {};
    Object.keys(ch).forEach(function (n) { if (keys[String(ch[n])]) out.push(n); });
  } catch (e) {}
  return out;
}
// Team do boss làm leader: tên leader (bỏ dấu) có ĐÚNG TỪ boss.key
function _bgBossTeams_(teamsArr, boss) {
  return (teamsArr || []).filter(function (t) {
    if (!t || !t.leader) return false;
    return _srTeamFold_(t.leader).split(/[^a-z0-9]+/).indexOf(boss.key) !== -1;
  });
}
// Gom toàn bộ tập tên: { quay, cskh, quayCskh, kd1, kd2, kdAll, boss:{key:{set,teams}} , note }
function _bgGroupSets_(groups, teamsArr) {
  var hasSrv = !!(groups && (Array.isArray(groups.quay) || Array.isArray(groups.cskh)));
  var quayNames = hasSrv && Array.isArray(groups.quay) ? groups.quay : _bgQuayFromClient_();
  var cskhNames = hasSrv && Array.isArray(groups.cskh) ? groups.cskh : [];
  var quay = _bgNameSet_(quayNames), cskh = _bgNameSet_(cskhNames), both = {}, k;
  for (k in quay) both[k] = 1; for (k in cskh) both[k] = 1;
  var defs = (typeof _SR_TEAMVIEW_DEFS_ !== 'undefined') ? _SR_TEAMVIEW_DEFS_ : [];
  var t1 = defs[0] ? _srTeamFind_(teamsArr, defs[0]) : null, t2 = defs[1] ? _srTeamFind_(teamsArr, defs[1]) : null;
  var kd1 = _srTeamNameSet_(t1), kd2 = _srTeamNameSet_(t2), kdAll = {};
  for (k in kd1) kdAll[k] = 1; for (k in kd2) kdAll[k] = 1;
  var boss = {};
  _BG_BOSSES_.forEach(function (b) {
    var ts = _bgBossTeams_(teamsArr, b), set = {};
    ts.forEach(function (t) { var s = _srTeamNameSet_(t); for (var x in s) set[x] = 1; });
    boss[b.key] = { set: set, teams: ts };
  });
  return { quay: quay, cskh: cskh, quayCskh: both, kd1: kd1, kd2: kd2, kdAll: kdAll, boss: boss,
    note: hasSrv ? '' : 'Chưa nhận danh sách Quầy/CSKH từ máy chủ (chờ deploy-gas xong rồi bấm 🔄 Tải lại): hiện Quầy lấy theo cài đặt trên máy này, CSKH chưa có.' };
}
function _bgPick_(rows, set) { return _srTeamPick_(rows, set || {}); }
function _bgSummary_(d, rows) {
  rows = rows || [];
  var gt = 0, cod = 0, sum = 0;
  rows.forEach(function (r) { gt += _bgNum_(r.giaTri); cod += _bgNum_(r.cod); sum += _bgNum_(r.orders); });
  var dist = rows.length ? _srDistinctOrdersOf_(d, rows) : 0, orders = dist == null ? sum : dist;
  return { sales: rows.length, orders: orders, giaTri: gt, cod: cod, tb: orders ? Math.round(gt / orders) : 0, sumOrders: sum };
}
// Chỉ lấy người CÓ phát sinh đơn / doanh thu, xếp doanh thu giảm dần
function _bgActive_(rows) {
  return (rows || []).filter(function (r) { return r && (_bgNum_(r.orders) > 0 || _bgNum_(r.giaTri) > 0); }).slice().sort(function (a, b) { return _bgNum_(b.giaTri) - _bgNum_(a.giaTri); });
}
function _bgShort_(n) { return (typeof _staffShort_ === 'function') ? _staffShort_(n) : n; }
function _bgKpiHtml_(s, color, label) {
  var c = color || '#6d28d9';
  return '<div class="kpi-grid" style="margin-bottom:12px">' +
    '<div class="kpi-card" style="border:1.5px solid ' + c + '"><div class="kpi-val" style="color:' + c + '">' + fmt(s.orders) + '</div><div class="kpi-label"><b>Số đơn ' + esc(label) + '</b></div></div>' +
    '<div class="kpi-card" style="border:1.5px solid ' + c + '"><div class="kpi-val" style="color:' + c + '">' + _srMoney(s.giaTri) + '</div><div class="kpi-label"><b>Doanh thu ' + esc(label) + '</b></div></div>' +
    '<div class="kpi-card"><div class="kpi-val">' + _srMoney(s.tb) + '</div><div class="kpi-label">Trung bình đơn</div></div>' +
    '<div class="kpi-card"><div class="kpi-val">' + _srMoney(s.cod) + '</div><div class="kpi-label">COD ' + esc(label) + '</div></div>' +
    '<div class="kpi-card"><div class="kpi-val">' + fmt(s.sales) + '</div><div class="kpi-label">Số sale trong nhóm</div></div></div>';
}
// Bảng danh sách từng sale. opts.badges = map(tênĐãFold → [nhãn nhóm]) → thêm cột "Thuộc"
function _bgTableHtml_(rows, opts) {
  opts = opts || {};
  var list = _bgActive_(rows), tot = 0, ordSum = 0, codSum = 0;
  list.forEach(function (r) { tot += _bgNum_(r.giaTri); ordSum += _bgNum_(r.orders); codSum += _bgNum_(r.cod); });
  var h = '<table class="dash-table"><thead><tr><th>#</th><th>Sale</th>' + (opts.badges ? '<th>Thuộc</th>' : '') + '<th class="r">Số đơn</th><th class="r">Giá trị sau giảm giá</th><th class="r">% nhóm</th><th class="r">TB đơn</th><th class="r">COD</th></tr></thead><tbody>';
  list.forEach(function (r, i) {
    var gt = _bgNum_(r.giaTri), o = _bgNum_(r.orders), bd = opts.badges ? (opts.badges[_srTeamFold_(r.name)] || []) : null;
    h += '<tr><td>' + (i + 1) + '</td><td>' + esc(_bgShort_(r.name)) + '</td>' + (bd ? '<td style="font-size:11.5px;color:var(--muted)">' + esc(bd.join(' · ')) + '</td>' : '') +
      '<td class="r">' + fmt(o) + '</td><td class="r">' + _srMoney(gt) + '</td><td class="r">' + (tot ? (Math.round(gt / tot * 1000) / 10) + '%' : '—') + '</td><td class="r">' + _srMoney(o ? Math.round(gt / o) : 0) + '</td><td class="r">' + _srMoney(_bgNum_(r.cod)) + '</td></tr>';
  });
  if (!list.length) return h + '<tr><td colspan="' + (opts.badges ? 8 : 7) + '" class="sr-empty">' + esc(opts.empty || 'Chưa có ai phát sinh đơn trong bộ lọc này') + '</td></tr></tbody></table>';
  var cells = ['', 'Tổng (' + list.length + ' người)']; if (opts.badges) cells.push('');
  cells.push(fmt(ordSum), _srMoney(tot), '100%', _srMoney(ordSum ? Math.round(tot / ordSum) : 0), _srMoney(codSum));
  return h + _srTotalRowHtml_(cells) + '</tbody></table>';
}
// Nhãn nhóm của từng người (cho cột "Thuộc" mục 15)
function _bgBadges_(rows, sets) {
  var map = {}, add = function (set, label) { (rows || []).forEach(function (r) { var f = _srTeamFold_(r.name); if (set && set[f]) (map[f] = map[f] || []).push(label); }); };
  add(sets.kd1, 'KD 1'); add(sets.kd2, 'KD 2'); add(sets.quay, 'Quầy'); add(sets.cskh, 'CSKH');
  _BG_BOSSES_.forEach(function (b) { add(sets.boss[b.key].set, 'Boss ' + b.label); });
  return map;
}
var _BG_FILTERS_ = [['all', 'Toàn công ty'], ['kdAll', 'Phòng KD chung'], ['kd1', 'Phòng KD 1'], ['kd2', 'Phòng KD 2'], ['quay', 'Quầy'], ['cskh', 'CSKH'], ['quayCskh', 'Quầy + CSKH'],
  ['boss:tam', 'Boss Tâm'], ['boss:hung', 'Boss Hưng'], ['boss:huy', 'Boss Huy'], ['boss:xoan', 'Boss Xoan']];
function _bgFilterRows_(key, rows, sets) {
  if (!key || key === 'all') return rows || [];
  if (key.indexOf('boss:') === 0) { var b = sets.boss[key.slice(5)]; return b ? _bgPick_(rows, b.set) : []; }
  return _bgPick_(rows, sets[key]);
}
function _bgList15Html_(key) {
  var c = _bgCtx_; if (!c) return '';
  var rows = _bgFilterRows_(key, c.rows, c.sets), act = _bgActive_(rows), s = _bgSummary_(c.d, act);
  var lbl = (_BG_FILTERS_.filter(function (x) { return x[0] === key; })[0] || ['', 'Toàn công ty'])[1];
  var emptyMsg = (key === 'cskh' || key === 'quayCskh') && c.sets.note ? c.sets.note : (key.indexOf('boss:') === 0 && !c.sets.boss[key.slice(5)].teams.length ? 'Chưa có team nào trong Quản lý Team có leader tên "' + lbl.replace('Boss ', '') + '".' : 'Chưa có ai phát sinh đơn trong bộ lọc này');
  return '<div style="margin:6px 0;color:var(--muted);font-size:12px">' + esc(lbl) + ': <b>' + fmt(act.length) + '</b> người có đơn · Số đơn (không trùng) <b>' + fmt(s.orders) + '</b> · Doanh thu <b>' + _srMoney(s.giaTri) + '</b></div>' +
    _bgTableHtml_(rows, { badges: c.badges, empty: emptyMsg });
}
function _bgSetFilter_(v) {
  if (typeof _srState !== 'undefined') _srState.bgFilter = v;
  var el = document.getElementById('bg-list15'); if (el) el.innerHTML = _bgList15Html_(v);
}
function _bgBossLabel_(b, tm) {
  var leaders = tm.map(function (t) { return _bgShort_(t.leader); }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(', ');
  return 'Boss ' + b.label + (tm.length ? ' <span style="font-weight:400;font-size:11.5px;color:var(--muted)">· ' + esc(tm.map(function (t) { return t.name; }).join(', ')) + (leaders ? ' · Lead ' + esc(leaders) : '') + '</span>' : '');
}
var _BG_NO_BOSS_ = function (b) { return 'Chưa có team nào trong Quản lý Team có leader tên "' + b.label + '" (đặt leader cho team rồi tải lại báo cáo).'; };
// ── Hàm chính: HTML mục 8–15. d = dữ liệu toàn công ty (dAll_), rows = bSaleMergedAll_.rows, groups = d.groups, teamsArr = teams (Quản lý Team) ──
function _bgSectionsHtml_(d, rows, groups, teamsArr) {
  rows = rows || [];
  var sets = _bgGroupSets_(groups, teamsArr);
  _bgCtx_ = { rows: rows, d: d, sets: sets, badges: _bgBadges_(rows, sets) };
  var noteHtml = sets.note ? '<div class="sr-empty" style="margin:0 0 8px;text-align:left">⚠ ' + esc(sets.note) + '</div>' : '';
  var pickAct = function (set) { return _bgActive_(_bgPick_(rows, set)); };
  var h = '';
  // 8–10: TỔNG KẾT
  var quayRows = pickAct(sets.quay), cskhRows = pickAct(sets.cskh);
  h += _srSecBanner_('8', '🏪 Tổng kết nhóm Quầy', 'người thuộc nhóm Sale "Quầy" (Cài đặt → Phân loại đội Sale)') + noteHtml + _bgKpiHtml_(_bgSummary_(d, quayRows), _BG_COLOR_.quay, 'Quầy');
  h += _srSecBanner_('9', '🎧 Tổng kết phòng CSKH', 'người thuộc phòng CSKH (Cài đặt → Phòng ban)') + _bgKpiHtml_(_bgSummary_(d, cskhRows), _BG_COLOR_.cskh, 'CSKH');
  h += _srSecBanner_('10', '👔 Tổng kết theo Boss', 'Boss = leader của team trong Quản lý Team; gồm leader + mọi thành viên các team đó · đơn bán chung 2 người cùng boss chỉ tính 1');
  h += '<table class="dash-table"><thead><tr><th>Boss</th><th>Team (leader)</th><th class="r">Số sale</th><th class="r">Số đơn</th><th class="r">Giá trị sau giảm giá</th><th class="r">TB đơn</th><th class="r">COD</th></tr></thead><tbody>';
  _BG_BOSSES_.forEach(function (b) {
    var bi = sets.boss[b.key], act = pickAct(bi.set), s = _bgSummary_(d, act);
    h += '<tr><td><b>' + esc(b.label) + '</b></td><td style="font-size:12px;color:var(--muted)">' + (bi.teams.length ? esc(bi.teams.map(function (t) { return t.name + (t.leader ? ' (' + _bgShort_(t.leader) + ')' : ''); }).join(', ')) : 'chưa có team nào có leader tên ' + esc(b.label)) + '</td>' +
      '<td class="r">' + fmt(s.sales) + '</td><td class="r">' + fmt(s.orders) + '</td><td class="r">' + _srMoney(s.giaTri) + '</td><td class="r">' + _srMoney(s.tb) + '</td><td class="r">' + _srMoney(s.cod) + '</td></tr>';
  });
  h += '</tbody></table>';
  // 11–14: DANH SÁCH TỪNG SALE
  h += _srSecBanner_('11', '🏪 Danh sách sale — Quầy', 'từng người trong nhóm Quầy có phát sinh đơn') + _bgTableHtml_(quayRows, { empty: 'Chưa có ai thuộc nhóm Quầy phát sinh đơn' });
  h += _srSecBanner_('12', '🎧 Danh sách sale — CSKH', 'từng người trong phòng CSKH có phát sinh đơn') + _bgTableHtml_(cskhRows, { empty: sets.note || 'Chưa có ai thuộc phòng CSKH phát sinh đơn' });
  h += _srSecBanner_('13', '🏪🎧 Danh sách sale — Quầy + CSKH', 'gộp 2 nhóm (1 người ở cả 2 nhóm chỉ tính 1 lần)') + _bgTableHtml_(pickAct(sets.quayCskh), { empty: sets.note || 'Chưa có ai thuộc Quầy / CSKH phát sinh đơn' });
  h += _srSecBanner_('14', '👔 Danh sách sale — theo Boss', 'mỗi Boss một bảng: leader + thành viên các team do boss đó làm leader');
  _BG_BOSSES_.forEach(function (b) {
    var bi = sets.boss[b.key];
    h += '<div style="font-weight:700;font-size:14px;color:' + _BG_COLOR_.boss + ';margin:14px 0 6px">' + _bgBossLabel_(b, bi.teams) + '</div>' + _bgTableHtml_(pickAct(bi.set), { empty: bi.teams.length ? 'Chưa có ai trong team của boss ' + b.label + ' phát sinh đơn' : _BG_NO_BOSS_(b) });
  });
  // 15: TOÀN CÔNG TY + lọc
  var cur = (typeof _srState !== 'undefined' && _srState.bgFilter) || 'all';
  h += _srSecBanner_('15', '🌐 Danh sách toàn công ty', 'tất cả ai có phát sinh đơn · lọc theo nhóm ở ô bên dưới');
  h += '<div style="margin:0 0 6px">Lọc: <select class="sr-input" onchange="_bgSetFilter_(this.value)">' + _BG_FILTERS_.map(function (f) { return '<option value="' + f[0] + '"' + (f[0] === cur ? ' selected' : '') + '>' + esc(f[1]) + '</option>'; }).join('') + '</select></div>';
  h += '<div id="bg-list15">' + _bgList15Html_(cur) + '</div>';
  return h;
}

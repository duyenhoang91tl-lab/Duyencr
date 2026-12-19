// ═══════════════════════════════════════════════════════════════════════════
//  BÁO CÁO B — MỤC 8–14 (Duyên yêu cầu 2026-12-19): xem doanh thu theo Quầy / CSKH / Boss / toàn công ty.
//   8  Tổng kết nhóm Quầy            11 Danh sách sale Quầy
//   9  Tổng kết phòng CSKH           12 Danh sách sale CSKH
//   10 Tổng kết theo 4 Boss          13 Danh sách Quầy + CSKH (gộp, mỗi người 1 dòng)
//        (Tâm, Hưng, Huy, Xoan)      14 Danh sách TOÀN CÔNG TY (mọi người có đơn) + ô lọc theo các nhóm của mục 1–13
//  Nguồn: dòng "Theo Sale" của B (đã gồm chia quầy), d.groups = {quay, cskh} do máy chủ trả (gas_v13.js _bGroupNames_, ngoài cache báo cáo).
//  "Boss" = người xây kênh/page riêng (Duyên chốt 2026-12-19): nhân viên của Boss = team mà Boss làm leader (khớp theo TỪ: "Huyền" ≠ "Huy") + nhân viên kênh Boss cài ở mục 10 (js/99-q-b-boss.js, cùng nơi tính doanh thu theo page).
//  Số đơn của 1 nhóm = đơn THỰC không trùng (đơn bán chung nhiều người chỉ đếm 1 lần) khi có d.orders; không có thì cộng từng người.
//  Thuần tính toán + dựng HTML (test: tools/test-b-groups.js). Được gọi từ _srRenderB (js/11) trong khối chỉ admin.
// ═══════════════════════════════════════════════════════════════════════════
var _BG_BOSSES_ = [{ key: 'tam', label: 'Tâm' }, { key: 'hung', label: 'Hưng' }, { key: 'huy', label: 'Huy' }, { key: 'xoan', label: 'Xoan' }];
var _BG_ROWS_CACHE_ = null;   // { d, rows, groups, teams } của lần vẽ gần nhất — để ô lọc mục 15 vẽ lại không cần tải lại báo cáo

function _bgNameSet_(names){
  var o = {};
  (names || []).forEach(function(n){
    if (!n) return;
    o[_srTeamFold_(n)] = 1;
    ((typeof _personAliases === 'function' ? _personAliases(n) : []) || []).forEach(function(a){ o[_srTeamFold_(a)] = 1; });
  });
  return o;
}
function _bgUnion_(){
  var o = {}; for (var i = 0; i < arguments.length; i++){ var s = arguments[i] || {}; for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) o[k] = 1; }
  return o;
}
// Leader có chứa TỪ (đã bỏ dấu) = key không? "tran huyen" không chứa từ "huy".
function _bgLeaderIs_(leader, key){
  return (' ' + _srTeamFold_(leader).replace(/[^a-z0-9]+/g, ' ') + ' ').indexOf(' ' + key + ' ') >= 0;
}
// Quầy khi máy chủ chưa trả groups: lấy từ nhóm sale tên "Quầy" ở trình duyệt (SALE_GROUPS + SALE_CHANNELS).
function _bgQuayFromChannels_(){
  var names = [];
  try {
    var gs = (typeof SALE_GROUPS !== 'undefined' && SALE_GROUPS) || [], ch = (typeof SALE_CHANNELS !== 'undefined' && SALE_CHANNELS) || {};
    var keys = {}; gs.forEach(function(g){ if (g && /quay/.test(_srTeamFold_(g.label) + ' ' + _srTeamFold_(g.key))) keys[g.key] = 1; });
    Object.keys(ch).forEach(function(n){ if (keys[ch[n]]) names.push(n); });
  } catch (e) {}
  return names;
}
function _bgGroupSets_(groups, teams){
  var g = groups || null, quayNames = g ? (g.quay || []) : _bgQuayFromChannels_(), cskhNames = g ? (g.cskh || []) : [];
  var quay = _bgNameSet_(quayNames), cskh = _bgNameSet_(cskhNames);
  var kd = {}, kdAll = {};
  (typeof _SR_TEAMVIEW_DEFS_ !== 'undefined' ? _SR_TEAMVIEW_DEFS_ : []).forEach(function(def, i){
    var t = _srTeamFind_(teams, def), set = _srTeamNameSet_(t);
    kd[i] = set; kdAll = _bgUnion_(kdAll, set);
  });
  var boss = {};
  _BG_BOSSES_.forEach(function(b){
    var ts = (teams || []).filter(function(t){ return t && _bgLeaderIs_(t.leader, b.key); }), teamSet = {};
    ts.forEach(function(t){ teamSet = _bgUnion_(teamSet, _srTeamNameSet_(t)); });
    // Nhân viên kênh Boss (cài ở mục 10, js/99-q-b-boss.js) cũng thuộc Boss — chưa có module đó thì chỉ lấy team.
    var chan = (typeof _bbCfg_ === 'function' && typeof _bbSet_ === 'function') ? _bbSet_((_bbCfg_().staff || {})[b.key]) : {};
    boss[b.key] = { label: b.label, teams: ts, teamSet: teamSet, set: _bgUnion_(teamSet, chan) };
  });
  return { quay: quay, cskh: cskh, quayCskh: _bgUnion_(quay, cskh), kd1: kd[0] || {}, kd2: kd[1] || {}, kdAll: kdAll, boss: boss, haveGroups: !!g };
}
function _bgPick_(rows, set){ return _srTeamPick_(rows, set); }
// Chỉ người CÓ đơn/doanh thu, doanh thu giảm dần; mỗi người 1 dòng.
function _bgActive_(rows){
  var seen = {};
  return (rows || []).filter(function(r){
    if (!r) return false; var k = _srTeamFold_(r.name);
    if (seen[k] || !((Number(r.orders) || 0) > 0 || (Number(r.giaTri) || 0) > 0)) return false;
    seen[k] = 1; return true;
  }).sort(function(a, b){ return (Number(b.giaTri) || 0) - (Number(a.giaTri) || 0); });
}
function _bgSummary_(d, rows){
  rows = rows || [];
  var sum = function(k){ return rows.reduce(function(a, r){ return a + (Number(r[k]) || 0); }, 0); };
  var sumOrders = sum('orders'), giaTri = sum('giaTri'), orders = sumOrders;
  var dist = _srDistinctOrdersOf_(d, rows); if (dist != null) orders = dist;
  return { sales: rows.length, orders: orders, sumOrders: sumOrders, giaTri: giaTri, cod: sum('cod'), tb: orders ? Math.round(giaTri / orders) : 0 };
}
function _bgKpiHtml_(title, s, color){
  var c = color || '#6d28d9', card = function(v, l){ return '<div class="kpi-card" style="border:1.5px solid ' + c + '"><div class="kpi-val" style="color:' + c + '">' + v + '</div><div class="kpi-label"><b>' + l + '</b></div></div>'; };
  return '<div class="dash-section-title">' + esc(title) + '</div><div class="kpi-grid" style="margin-bottom:16px">' +
    card(fmt(s.sales), 'Số sale có đơn') + card(fmt(s.orders), 'Số đơn') + card(_srMoney(s.giaTri), 'Doanh thu') + card(_srMoney(s.tb), 'Trung bình/đơn') + card(_srMoney(s.cod), 'COD') + '</div>';
}
function _bgEmpty_(msg){ return '<div class="sr-empty sr-empty-lg">' + msg + '</div>'; }
// Bảng danh sách: Sale | (Thuộc) | Số đơn | Doanh thu | TB đơn | COD + dòng Tổng (đơn thực không trùng).
function _bgListHtml_(d, rows, sets, withBelong){
  var act = _bgActive_(rows);
  if (!act.length) return _bgEmpty_('Chưa có ai có đơn trong bộ lọc này.');
  var s = _bgSummary_(d, act), h = '<table class="dash-table"><thead><tr><th>Sale</th>' + (withBelong ? '<th>Thuộc</th>' : '') + '<th class="r">Số đơn</th><th class="r">Doanh thu</th><th class="r">TB đơn</th><th class="r">COD</th></tr></thead><tbody>';
  act.forEach(function(r){
    var o = Number(r.orders) || 0, g = Number(r.giaTri) || 0, k = _srTeamFold_(r.name), bl = '';
    if (withBelong && sets){
      var p = []; if (sets.kd1[k]) p.push('KD 1'); if (sets.kd2[k]) p.push('KD 2'); if (sets.quay[k]) p.push('Quầy'); if (sets.cskh[k]) p.push('CSKH');
      _BG_BOSSES_.forEach(function(b){ if (sets.boss[b.key].set[k]) p.push('Boss ' + b.label); });
      bl = '<td>' + (p.length ? esc(p.join(' · ')) : '<span class="sr-sub">—</span>') + '</td>';
    }
    h += '<tr' + _srDrillAttr_('bSale', r.name) + '><td>' + esc(typeof _staffShort_ === 'function' ? _staffShort_(r.name) : r.name) + '</td>' + bl + '<td class="r">' + fmt(o) + '</td><td class="r">' + _srMoney(g) + '</td><td class="r">' + _srMoney(o ? Math.round(g / o) : 0) + '</td><td class="r">' + _srMoney(r.cod) + '</td></tr>';
  });
  var tot = ['Tổng (' + act.length + ' người)']; if (withBelong) tot.push(''); tot.push(fmt(s.orders), _srMoney(s.giaTri), _srMoney(s.tb), _srMoney(s.cod));
  return h + _srTotalRowHtml_(tot) + '</tbody></table>';
}
// Mục 10: có module Boss (js/99-q-b-boss.js) → báo cáo theo nhân viên + theo kênh/page; chưa nạp được → bảng cũ theo team.
function _bgBossSectionHtml_(d, rows, sets){
  if (typeof _bbSectionBodyHtml_ !== 'function') return _bgBossTableHtml_(d, rows, sets);
  var ts = {}, tn = {};
  _BG_BOSSES_.forEach(function(b){ ts[b.key] = sets.boss[b.key].teamSet; tn[b.key] = sets.boss[b.key].teams.map(function(t){ return t.name; }); });
  return _bbSectionBodyHtml_(d, ts, tn);
}
function _bgBossNote_(b){ return 'Chưa có team nào trong Quản lý Team có leader tên "' + esc(b.label) + '" và chưa cài nhân viên kênh Boss ' + esc(b.label) + ' — đặt leader cho team hoặc nhập nhân viên ở ⚙ Cài đặt Boss (mục 10).'; }
// Bảng tổng kết 4 Boss (mục 10)
function _bgBossTableHtml_(d, rows, sets){
  var h = '<table class="dash-table"><thead><tr><th>Boss</th><th>Team</th><th class="r">Số sale có đơn</th><th class="r">Số đơn</th><th class="r">Doanh thu</th><th class="r">TB đơn</th><th class="r">COD</th></tr></thead><tbody>';
  var sumG = 0, sumC = 0;
  _BG_BOSSES_.forEach(function(b){
    var B = sets.boss[b.key];
    if (!Object.keys(B.set).length){ h += '<tr><td><b>' + esc(b.label) + '</b></td><td colspan="6" class="sr-sub">' + _bgBossNote_(b) + '</td></tr>'; return; }
    var act = _bgActive_(_bgPick_(rows, B.set)), s = _bgSummary_(d, act); sumG += s.giaTri; sumC += s.cod;
    h += '<tr><td><b>' + esc(b.label) + '</b></td><td>' + esc(B.teams.map(function(t){ return t.name; }).join(', ')) + '</td><td class="r">' + fmt(s.sales) + '</td><td class="r">' + fmt(s.orders) + '</td><td class="r">' + _srMoney(s.giaTri) + '</td><td class="r">' + _srMoney(s.tb) + '</td><td class="r">' + _srMoney(s.cod) + '</td></tr>';
  });
  return h + '</tbody></table><div class="sr-sub" style="margin-top:6px">Một người ở 2 team của 2 Boss khác nhau sẽ có mặt ở cả 2 dòng, nên không cộng dòng Boss lại thành tổng công ty.</div>';
}
// Ô lọc mục 15 — các nhóm của mục 1–14
function _bgFilterDefs_(sets){
  var f = [['all', 'Toàn công ty'], ['kdAll', 'Phòng KD (KD 1 + KD 2)'], ['kd1', 'Phòng KD 1'], ['kd2', 'Phòng KD 2'], ['quay', 'Quầy'], ['cskh', 'CSKH'], ['quayCskh', 'Quầy + CSKH']];
  _BG_BOSSES_.forEach(function(b){ f.push(['boss:' + b.key, 'Boss ' + b.label]); });
  return f;
}
function _bgFilterRows_(rows, sets, key){
  if (!key || key === 'all') return rows || [];
  if (key.indexOf('boss:') === 0){ var B = sets.boss[key.slice(5)]; return B ? _bgPick_(rows, B.set) : []; }
  return sets[key] ? _bgPick_(rows, sets[key]) : [];
}
function _bgListAllHtml_(d, rows, sets, key){
  var m = key && key.indexOf('boss:') === 0 ? sets.boss[key.slice(5)] : null;
  if (m && !Object.keys(m.set).length) return _bgEmpty_(_bgBossNote_(m));
  var sub = _bgFilterRows_(rows, sets, key);
  return _bgListHtml_(d, sub, sets, true);
}
function _bgSetFilter_(key){
  if (typeof _srState !== 'undefined') _srState.bgFilter = key;
  var el = document.getElementById('bg-list15'), c = _BG_ROWS_CACHE_;
  if (el && c) el.innerHTML = _bgListAllHtml_(c.d, c.rows, _bgGroupSets_(c.groups, c.teams), key);
}
function _bgSectionsHtml_(d, rows, groups, teams){
  rows = rows || []; d = d || {}; teams = teams || [];
  _BG_ROWS_CACHE_ = { d: d, rows: rows, groups: groups, teams: teams };
  var sets = _bgGroupSets_(groups, teams), cur = (typeof _srState !== 'undefined' && _srState.bgFilter) || 'all', h = '';
  var wait = sets.haveGroups ? '' : '<div class="sr-sub" style="margin-bottom:8px">Chưa nhận danh sách Quầy/CSKH từ máy chủ (chờ deploy-gas xanh, rồi tải lại báo cáo). Quầy tạm lấy theo nhóm "Quầy" ở Phân loại Sale; CSKH để trống.</div>';
  var quayRows = _bgPick_(rows, sets.quay), cskhRows = _bgPick_(rows, sets.cskh), qcRows = _bgPick_(rows, sets.quayCskh);
  h += _srSecBanner_('8', '🏪 Tổng kết nhóm Quầy', 'doanh thu + đơn của các sale thuộc nhóm Quầy') + wait + _bgKpiHtml_('Tổng kết nhóm Quầy', _bgSummary_(d, _bgActive_(quayRows)), '#0e7490');
  h += _srSecBanner_('9', '🎧 Tổng kết phòng CSKH', 'doanh thu + đơn của các sale thuộc phòng CSKH') + _bgKpiHtml_('Tổng kết phòng CSKH', _bgSummary_(d, _bgActive_(cskhRows)), '#9333ea');
  h += _srSecBanner_('10', '👤 Tổng kết theo Boss', 'Tâm · Hưng · Huy · Xoan — nhân viên Boss quản lý + doanh thu theo kênh (page) của Boss') + _bgBossSectionHtml_(d, rows, sets);
  h += _srSecBanner_('11', '🏪 Danh sách sale — Quầy', '') + _bgListHtml_(d, quayRows, null, false);
  h += _srSecBanner_('12', '🎧 Danh sách sale — CSKH', '') + (sets.haveGroups ? '' : wait) + _bgListHtml_(d, cskhRows, null, false);
  h += _srSecBanner_('13', '🏪🎧 Danh sách sale — Quầy + CSKH', 'gộp 2 nhóm, mỗi người 1 dòng') + _bgListHtml_(d, qcRows, null, false);
  var opts = _bgFilterDefs_(sets).map(function(f){ return '<option value="' + f[0] + '"' + (f[0] === cur ? ' selected' : '') + '>' + esc(f[1]) + '</option>'; }).join('');
  // Mục 14 (Duyên chốt 21/12/2026): danh sách sale CỦA TỪNG BOSS — mỗi Boss 1 bảng (nhân viên Boss quản lý ở mục 10 + thành viên team do Boss làm leader). Toàn công ty dời xuống mục 15.
  h += _srSecBanner_('14', '👤 Danh sách sale — theo Boss', 'mỗi Boss một bảng · nhân viên kênh Boss (cài ở mục 10) + team do Boss làm leader');
  _BG_BOSSES_.forEach(function(b){ h += '<div style="font-weight:700;margin:12px 0 6px">Boss ' + esc(b.label) + '</div>' + _bgListAllHtml_(d, rows, sets, 'boss:' + b.key); });
  h += _srSecBanner_('15', '🏢 Danh sách sale toàn công ty', 'tất cả người có đơn · lọc theo các nhóm ở mục 1–14') +
    '<div style="margin-bottom:8px"><label class="sr-sub">Lọc: <select class="sr-input" onchange="_bgSetFilter_(this.value)">' + opts + '</select></label></div>' +
    '<div id="bg-list15">' + _bgListAllHtml_(d, rows, sets, cur) + '</div>';
  // Mục 16 (Duyên chốt 2026-12-20 là "mục 15"; 21/12 thêm mục 14 riêng = DS sale theo Boss, toàn công ty thành 15 nên mục này dời thành 16): Phòng KD 1 / KD 2 theo kênh — doanh thu thuộc chủ page bán (js/99-r-b-kd-channel.js, cần cài đặt page ở mục 10).
  if (typeof _bkSectionHtml_ === 'function') h += _srSecBanner_('16', '🛒 Phòng KD 1 / KD 2 theo kênh', 'sale công ty chạy page Boss → tính Boss · sale kênh Boss bán page công ty → tính công ty · cột Tổng hiện hết') + _bkSectionHtml_(d, [{ key: 'kd1', label: 'Phòng KD 1', set: sets.kd1 }, { key: 'kd2', label: 'Phòng KD 2', set: sets.kd2 }]);
  return h;
}

// ═══════════════════════════════════════════════════════════════════════════
//  BÁO CÁO B — MỤC 10 "THEO BOSS" (Duyên chốt 2026-12-19). Dùng chung cách khớp Page của mục 3.2 (js/99-n-b-src32.js: _bs32Keys_/_bs32Fold_).
//  Boss = người tự xây KÊNH riêng để chạy (1–2 page Facebook); có thể có nhân viên kênh riêng hoặc không.
//  Mỗi Boss có 2 báo cáo:
//   (a) DOANH THU NHÂN VIÊN: tổng doanh thu (mọi page) của nhân viên do Boss quản lý = thành viên các team mà Boss làm leader (Quản lý Team) + nhân viên kênh Boss.
//       Cột phụ tách doanh thu theo page: trên page công ty / trên page của Boss / page khác.
//   (b) DOANH THU THEO KÊNH BOSS: CHỈ đơn trên page của Boss — MỌI sale bán trên page đó đều tính (kể cả sale công ty hay team khác vào bán).
//  Quy tắc tính theo page (để xem kênh nào chạy ra sao): sale kênh Boss bán page công ty → doanh thu thuộc page công ty (không tính vào kênh Boss);
//   sale công ty (KD 1/KD 2) chạy page Boss → doanh thu chỉ thuộc Boss. Mục 3.1/3.2 của quản lý giữ nguyên, không đụng ở đây.
//  Cấu hình (CHỈ admin sửa, lưu setting 'bBossCfg'): page → Công ty / Boss nào; danh sách nhân viên kênh của từng Boss. Chưa lưu → mặc định BBOSS_DEFAULT_*.
//  Hàm tính THUẦN (không đụng DOM) để test: tools/test-b-boss.js. Cần js/99-n-b-src32.js + js/11 (_srOrderShares_, _srTeamFold_).
// ═══════════════════════════════════════════════════════════════════════════
var BBOSS_KEY = 'bBossCfg';
var _BB_BOSSES_ = [{ key: 'tam', label: 'Tâm' }, { key: 'hung', label: 'Hưng' }, { key: 'huy', label: 'Huy' }, { key: 'xoan', label: 'Xoan' }];
// Mặc định Duyên chốt: page công ty (khớp theo TÊN page, không dấu) + nhân viên kênh Boss Tâm. Page của từng Boss: admin gán trong bảng cài đặt.
var BBOSS_DEFAULT_COMPANY_PAGES = ['ht 3', 'hien pham tourmaline', 'hien tour shop', 'facebook chinh'];
var BBOSS_DEFAULT_STAFF = { tam: ['ChamTN2001', 'anhNN1994', 'GiangPH1998', 'LinhTT1997', 'KieuHT1997', 'thuyNTT1991', 'DuongBT1994', 'QuyenLH2005'], hung: [], huy: [], xoan: [] };
var BBOSS_CFG = null;      // null = chưa tải/chưa lưu → dùng mặc định
var _bbLoaded = false;

function _bbFold_(x){ return typeof _srTeamFold_ === 'function' ? _srTeamFold_(x) : String(x == null ? '' : x).toLowerCase().trim(); }
function _bbNames_(arr){   // bỏ rỗng/trùng (so khớp không dấu, hoa thường)
  var seen = {}, out = [];
  (Array.isArray(arr) ? arr : []).forEach(function(x){ var t = String(x == null ? '' : x).trim(), k = _bbFold_(t); if (t && !seen[k]){ seen[k] = 1; out.push(t); } });
  return out;
}
function _bbOwners_(){ return ['company'].concat(_BB_BOSSES_.map(function(b){ return b.key; })); }
function _bbDefault_(){
  var pages = {}; BBOSS_DEFAULT_COMPANY_PAGES.forEach(function(p){ pages[_bbFold_(p)] = 'company'; });
  var staff = {}; _BB_BOSSES_.forEach(function(b){ staff[b.key] = _bbNames_(BBOSS_DEFAULT_STAFF[b.key]); });
  return { pages: pages, staff: staff };
}
// Chuẩn hoá cấu hình đọc từ server (hoặc người dùng nhập): chỉ giữ owner hợp lệ, danh sách staff sạch. Sai kiểu → mặc định.
function _bbNorm_(c){
  if (!c || typeof c !== 'object' || Array.isArray(c)) return _bbDefault_();
  var ok = {}; _bbOwners_().forEach(function(o){ ok[o] = 1; });
  var pages = {}; if (c.pages && typeof c.pages === 'object') Object.keys(c.pages).forEach(function(k){ var v = String(c.pages[k] || ''); if (k && ok[v]) pages[String(k)] = v; });
  var staff = {}; _BB_BOSSES_.forEach(function(b){ staff[b.key] = _bbNames_(c.staff && c.staff[b.key]); });
  return { pages: pages, staff: staff };
}
function _bbCfg_(){ return BBOSS_CFG || _bbDefault_(); }
// Khoá lưu của 1 "Nguồn đơn": ID page nếu có (bền nhất), không thì tên đã bỏ dấu.
function _bbPageKey_(nguon){
  var ks = (typeof _bs32Keys_ === 'function') ? _bs32Keys_(nguon) : [], id = ks.filter(function(k){ return /^\d+$/.test(k); })[0];
  return id || ks[ks.length - 1] || '';
}
// Chủ của page: 'company' | key Boss | '' (chưa gán). Thử lần lượt chuỗi đầy đủ → ID → tên page.
function _bbOwnerOfPage_(nguon, cfg){
  var ks = (typeof _bs32Keys_ === 'function') ? _bs32Keys_(nguon) : [], pg = (cfg || _bbCfg_()).pages || {};
  for (var i = 0; i < ks.length; i++) if (pg[ks[i]]) return pg[ks[i]];
  return '';
}
function _bbSet_(names){
  var o = {};
  (names || []).forEach(function(n){
    if (!n) return; o[_bbFold_(n)] = 1;
    ((typeof _personAliases === 'function' ? _personAliases(n) : []) || []).forEach(function(a){ o[_bbFold_(a)] = 1; });
  });
  return o;
}
function _bbUnion_(a, b){ var o = {}, k; for (k in (a || {})) o[k] = 1; for (k in (b || {})) o[k] = 1; return o; }
// teamSet: tập tên (đã bỏ dấu) các thành viên team do Boss làm leader. Trả { staffRows, staffTotals, chanRows, chanTotals }.
function _bbCalc_(d, cfg, bossKey, teamSet){
  cfg = cfg || _bbCfg_(); teamSet = teamSet || {};
  var bossStaff = _bbSet_((cfg.staff || {})[bossKey]), staffSet = _bbUnion_(teamSet, bossStaff);
  var staff = {}, chan = {}, sOrd = 0, cOrd = 0, cGt = 0, cCod = 0;
  ((d && d.orders) || []).forEach(function(o){
    var owner = _bbOwnerOfPage_(o && o.nguonDon, cfg), sh = _srOrderShares_(o, 'adj'), inStaff = false, any = false;
    sh.forEach(function(x){
      var k = _bbFold_(x.name), g = Number(x.giaTri) || 0, c = Number(x.cod) || 0; any = true;
      if (staffSet[k]){
        inStaff = true;
        var r = staff[k] || (staff[k] = { name: x.name, kind: bossStaff[k] ? 'Nhân viên kênh Boss' : 'Team Boss quản lý', orders: 0, giaTri: 0, cod: 0, company: 0, boss: 0, other: 0 });
        r.orders++; r.giaTri += g; r.cod += c; r[owner === 'company' ? 'company' : (owner === bossKey ? 'boss' : 'other')] += g;
      }
      if (owner === bossKey){
        var q = chan[k] || (chan[k] = { name: x.name, kind: bossStaff[k] ? 'Nhân viên kênh Boss' : (teamSet[k] ? 'Team Boss quản lý' : 'Sale nơi khác vào bán'), orders: 0, giaTri: 0, cod: 0 });
        q.orders++; q.giaTri += g; q.cod += c; cGt += g; cCod += c;
      }
    });
    if (inStaff) sOrd++;
    if (owner === bossKey && any) cOrd++;
  });
  var arr = function(m){ return Object.keys(m).map(function(k){ return m[k]; }).sort(function(a, b){ return b.giaTri - a.giaTri; }); };
  var sr = arr(staff), cr = arr(chan), sum = function(a, f){ return a.reduce(function(t, r){ return t + (r[f] || 0); }, 0); };
  var sGt = sum(sr, 'giaTri');
  return { staffRows: sr, staffTotals: { people: sr.length, orders: sOrd, giaTri: sGt, cod: sum(sr, 'cod'), company: sum(sr, 'company'), boss: sum(sr, 'boss'), other: sum(sr, 'other'), tb: sOrd ? Math.round(sGt / sOrd) : 0 },
    chanRows: cr, chanTotals: { people: cr.length, orders: cOrd, giaTri: cGt, cod: cCod, tb: cOrd ? Math.round(cGt / cOrd) : 0 } };
}

function _bbRerender_(){ try { if (typeof renderSalesReportTab === 'function' && typeof _activeV9Tab !== 'undefined' && _activeV9Tab === 'salesreport') renderSalesReportTab(); } catch (e) {} }
async function _bbLoad_(){
  if (_bbLoaded || typeof gsUrl === 'undefined' || !gsUrl) return;
  _bbLoaded = true;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=' + BBOSS_KEY, { redirect: 'follow' }), j = await r.json();
    if (j && j.value){ BBOSS_CFG = _bbNorm_(JSON.parse(j.value)); _bbRerender_(); }
  } catch (e) { _bbLoaded = false; /* lỗi mạng: dùng mặc định, lần vẽ sau thử lại */ }
}
async function _bbSave_(cfg){
  BBOSS_CFG = _bbNorm_(cfg); _bbRerender_();
  if (typeof gsUrl === 'undefined' || !gsUrl) return;
  try {
    var tok = ''; try { tok = localStorage.getItem('ome_sess_token') || ''; } catch (e) {}
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'setSetting', key: BBOSS_KEY, value: JSON.stringify(BBOSS_CFG), token: tok }) }), j = await r.json();
    if (j && j.error){ if (typeof toast === 'function') toast('❌ ' + j.error); return; }
    if (typeof toast === 'function') toast('✓ Đã lưu cài đặt Boss');
    if (typeof logAudit === 'function') logAudit('setting', '', '', 'Cài đặt Boss (Báo cáo B mục 10): page + nhân viên kênh');
  } catch (e) { if (typeof toast === 'function') toast('❌ Lưu cài đặt Boss lỗi: ' + e.message); }
}
// Đọc bảng cài đặt trên màn hình → lưu. Ô chọn: class bb-pg (data-key = khoá page), ô nhân viên: id bb-staff-<boss>.
function _bbSaveFromPanel_(){
  var pages = {}; Array.prototype.forEach.call(document.querySelectorAll('.bb-pg'), function(s){ if (s.value) pages[s.getAttribute('data-key')] = s.value; });
  var staff = {}; _BB_BOSSES_.forEach(function(b){ var el = document.getElementById('bb-staff-' + b.key); staff[b.key] = _bbNames_(String(el ? el.value : '').split(/[\n,;]+/)); });
  return _bbSave_({ pages: pages, staff: staff });
}
function _bbResetCfg_(){ if (typeof confirm === 'function' && !confirm('Về cài đặt mặc định (page công ty + nhân viên kênh Boss Tâm)?')) return; return _bbSave_(null); }

function _bbMoney_(n){ return typeof _srMoney === 'function' ? _srMoney(n) : String(Math.round(n || 0)); }
function _bbFmt_(n){ return typeof fmt === 'function' ? fmt(n) : String(n || 0); }
function _bbEsc_(s){ return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function _bbLabelOf_(k){ var b = _BB_BOSSES_.filter(function(x){ return x.key === k; })[0]; return k === 'company' ? 'Công ty' : (b ? 'Boss ' + b.label : ''); }
// Tên các page đã gán cho 1 Boss (hiển thị): lấy chuỗi nguồn thật trong dữ liệu, không có thì khoá đã lưu.
function _bbPagesOfBoss_(d, cfg, bossKey){
  var seen = {}, out = [];
  ((d && d.orders) || []).forEach(function(o){ var n = String((o && o.nguonDon) || '').trim(); if (!n) return; var k = _bbPageKey_(n); if (!seen[k] && _bbOwnerOfPage_(n, cfg) === bossKey){ seen[k] = 1; out.push(n); } });
  Object.keys(cfg.pages || {}).forEach(function(k){ if (cfg.pages[k] === bossKey && !seen[k]){ seen[k] = 1; out.push(k); } });
  return out;
}
function _bbCard_(v, l, c){ return '<div class="kpi-card" style="border:1.5px solid ' + c + '"><div class="kpi-val" style="color:' + c + '">' + v + '</div><div class="kpi-label"><b>' + l + '</b></div></div>'; }
function _bbBossBlockHtml_(d, cfg, b, teamSet, teamNames){
  var R = _bbCalc_(d, cfg, b.key, teamSet), pages = _bbPagesOfBoss_(d, cfg, b.key), S = R.staffTotals, C = R.chanTotals;
  var head = '<div style="font-weight:700;font-size:14px;color:#6d28d9;margin:14px 0 6px">👤 Boss ' + _bbEsc_(b.label) + ' <span class="sr-sub" style="font-weight:400">· ' + (teamNames.length ? 'team: ' + _bbEsc_(teamNames.join(', ')) : 'chưa có team nào có leader tên ' + _bbEsc_(b.label)) + '</span></div>';
  var kpi = '<div class="kpi-grid" style="margin-bottom:10px">' + _bbCard_(_bbFmt_(S.people), 'Nhân viên có đơn', '#9333ea') + _bbCard_(_bbMoney_(S.giaTri), 'DT nhân viên (mọi page)', '#9333ea') +
    _bbCard_(_bbFmt_(C.orders), 'Đơn trên kênh Boss', '#0e7490') + _bbCard_(_bbMoney_(C.giaTri), 'DT kênh Boss', '#0e7490') + '</div>';
  var h = head + kpi;
  h += '<div class="dash-section-title">(a) Doanh thu nhân viên Boss ' + _bbEsc_(b.label) + ' quản lý <span class="sr-sub">(mọi page · cột phải tách theo page bán)</span></div>';
  if (!R.staffRows.length) h += '<div class="sr-empty sr-empty-lg">Chưa có nhân viên nào có đơn — Boss này chưa có team/nhân viên kênh được cài (⚙ Cài đặt Boss bên dưới).</div>';
  else {
    h += '<table class="dash-table"><thead><tr><th>Sale</th><th>Nhóm</th><th class="r">Số đơn</th><th class="r">Doanh thu</th><th class="r">Trên page công ty</th><th class="r">Trên page Boss</th><th class="r">Page khác</th></tr></thead><tbody>';
    R.staffRows.forEach(function(r){ h += '<tr' + (typeof _srDrillAttr_ === 'function' ? _srDrillAttr_('bSale', r.name) : '') + '><td>' + _bbEsc_(typeof _staffShort_ === 'function' ? _staffShort_(r.name) : r.name) + '</td><td>' + _bbEsc_(r.kind) + '</td><td class="r">' + _bbFmt_(r.orders) + '</td><td class="r">' + _bbMoney_(r.giaTri) + '</td><td class="r">' + _bbMoney_(r.company) + '</td><td class="r">' + _bbMoney_(r.boss) + '</td><td class="r">' + _bbMoney_(r.other) + '</td></tr>'; });
    h += (typeof _srTotalRowHtml_ === 'function' ? _srTotalRowHtml_(['Tổng (' + S.people + ' người)', '', _bbFmt_(S.orders), _bbMoney_(S.giaTri), _bbMoney_(S.company), _bbMoney_(S.boss), _bbMoney_(S.other)]) : '') + '</tbody></table>';
  }
  h += '<div class="dash-section-title" style="margin-top:12px">(b) Doanh thu theo kênh Boss ' + _bbEsc_(b.label) + ' <span class="sr-sub">(chỉ đơn trên page của Boss · mọi sale bán trên page đều tính)</span></div>';
  if (!pages.length) h += '<div class="sr-empty sr-empty-lg">Chưa gán page nào cho Boss ' + _bbEsc_(b.label) + ' — chọn page ở bảng ⚙ Cài đặt Boss bên dưới.</div>';
  else {
    h += '<div class="sr-sub" style="margin-bottom:6px">Page: ' + _bbEsc_(pages.join(' · ')) + '</div>';
    if (!R.chanRows.length) h += '<div class="sr-empty sr-empty-lg">Chưa có đơn nào trên page của Boss trong bộ lọc này.</div>';
    else {
      h += '<table class="dash-table"><thead><tr><th>Sale</th><th>Nhóm</th><th class="r">Số đơn</th><th class="r">Doanh thu</th><th class="r">COD</th></tr></thead><tbody>';
      R.chanRows.forEach(function(r){ h += '<tr><td>' + _bbEsc_(typeof _staffShort_ === 'function' ? _staffShort_(r.name) : r.name) + '</td><td>' + _bbEsc_(r.kind) + '</td><td class="r">' + _bbFmt_(r.orders) + '</td><td class="r">' + _bbMoney_(r.giaTri) + '</td><td class="r">' + _bbMoney_(r.cod) + '</td></tr>'; });
      h += (typeof _srTotalRowHtml_ === 'function' ? _srTotalRowHtml_(['Tổng kênh Boss', '', _bbFmt_(C.orders), _bbMoney_(C.giaTri), _bbMoney_(C.cod)]) : '') + '</tbody></table>';
    }
  }
  return h;
}
// Bảng cài đặt (CHỈ admin): mỗi page trong dữ liệu → chọn Công ty / Boss; ô nhập nhân viên kênh từng Boss (mỗi dòng 1 tên đăng nhập).
function _bbPanelHtml_(d, cfg){
  var admin = (typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'admin');
  if (!admin) return '';
  var seen = {}, items = [];
  ((d && d.orders) || []).forEach(function(o){ var n = String((o && o.nguonDon) || '').trim(); if (!n) return; var k = _bbPageKey_(n); if (!k || seen[k]) return; seen[k] = { key: k, label: n, cnt: 0 }; items.push(seen[k]); });
  ((d && d.orders) || []).forEach(function(o){ var n = String((o && o.nguonDon) || '').trim(), it = n && seen[_bbPageKey_(n)]; if (it) it.cnt++; });
  Object.keys(cfg.pages || {}).forEach(function(k){ if (!seen[k]){ seen[k] = { key: k, label: k + ' (không có đơn kỳ này)', cnt: 0 }; items.push(seen[k]); } });
  items.sort(function(a, b){ return b.cnt - a.cnt; });
  var opts = function(sel){ return '<option value=""' + (!sel ? ' selected' : '') + '>— chưa gán —</option>' + _bbOwners_().map(function(o){ return '<option value="' + o + '"' + (o === sel ? ' selected' : '') + '>' + _bbEsc_(_bbLabelOf_(o)) + '</option>'; }).join(''); };
  var h = '<details style="margin-top:14px"><summary style="cursor:pointer;font-weight:700">⚙ Cài đặt Boss (chỉ admin): page nào của ai · nhân viên kênh Boss</summary><div style="margin-top:8px">';
  h += '<div class="sr-sub" style="margin-bottom:6px">Chọn chủ của từng page (Công ty hoặc Boss). Page chưa gán thì không tính vào kênh nào. Nhân viên kênh Boss: mỗi dòng 1 tên đăng nhập.</div>';
  h += '<div style="max-height:320px;overflow:auto"><table class="dash-table"><thead><tr><th>Page / Nguồn đơn</th><th class="r">Số đơn</th><th>Thuộc</th></tr></thead><tbody>';
  items.forEach(function(it){ h += '<tr><td>' + _bbEsc_(it.label) + '</td><td class="r">' + _bbFmt_(it.cnt) + '</td><td><select class="sr-input bb-pg" data-key="' + _bbEsc_(it.key) + '">' + opts(cfg.pages[it.key] || '') + '</select></td></tr>'; });
  if (!items.length) h += '<tr><td colspan="3" class="sr-empty">Chưa có đơn nào trong bộ lọc để chọn page.</td></tr>';
  h += '</tbody></table></div>';
  _BB_BOSSES_.forEach(function(b){ h += '<div style="margin-top:8px"><b>Nhân viên kênh Boss ' + _bbEsc_(b.label) + '</b><br><textarea id="bb-staff-' + b.key + '" class="sr-input" rows="3" style="width:100%;max-width:420px">' + _bbEsc_(((cfg.staff || {})[b.key] || []).join('\n')) + '</textarea></div>'; });
  h += '<div style="margin-top:10px"><button class="btn" onclick="_bbSaveFromPanel_()">💾 Lưu cài đặt Boss</button> <button class="btn" onclick="_bbResetCfg_()">↺ Về mặc định</button></div></div></details>';
  return h;
}
// Mục 10 đầy đủ. teamSets: { tam:{...tên đã bỏ dấu}, ...}, teamNames: { tam:[tên team], ... } (do js/99-p-b-groups.js gom từ Quản lý Team).
function _bbSectionBodyHtml_(d, teamSets, teamNames){
  if (typeof _bbLoad_ === 'function') _bbLoad_();
  var cfg = _bbCfg_(), h = '<table class="dash-table"><thead><tr><th>Boss</th><th class="r">Nhân viên có đơn</th><th class="r">DT nhân viên (mọi page)</th><th class="r">Đơn kênh Boss</th><th class="r">DT kênh Boss</th></tr></thead><tbody>';
  var blocks = '';
  _BB_BOSSES_.forEach(function(b){
    var ts = (teamSets || {})[b.key] || {}, tn = (teamNames || {})[b.key] || [], R = _bbCalc_(d, cfg, b.key, ts);
    h += '<tr><td><b>' + _bbEsc_(b.label) + '</b></td><td class="r">' + _bbFmt_(R.staffTotals.people) + '</td><td class="r">' + _bbMoney_(R.staffTotals.giaTri) + '</td><td class="r">' + _bbFmt_(R.chanTotals.orders) + '</td><td class="r">' + _bbMoney_(R.chanTotals.giaTri) + '</td></tr>';
    blocks += '<details><summary style="cursor:pointer;font-weight:700;margin-top:8px">Chi tiết Boss ' + _bbEsc_(b.label) + '</summary>' + _bbBossBlockHtml_(d, cfg, b, ts, tn) + '</details>';
  });
  return h + '</tbody></table><div class="sr-sub" style="margin:6px 0 8px">Mỗi Boss tính riêng; một sale có thể có mặt ở nhiều Boss nên không cộng các dòng thành tổng công ty.</div>' + blocks + _bbPanelHtml_(d, cfg);
}

// ── BÁO CÁO B — MỤC 3.2: "Báo cáo tổng hợp team Duyên, Tâm" nhưng LOẠI doanh thu của một số NGUỒN ĐƠN — Duyên yêu cầu 2026-12-14 ──
// Mục 3.1 (cũ là mục 3) giữ nguyên. Mục 3.2 hiển thị Y HỆT 3.1 (dùng lại _srTeamViewHtml_) nhưng trước đó TRỪ khỏi từng Sale phần doanh thu / số đơn / COD của các đơn có
// "Nguồn đơn" nằm trong danh sách loại. Admin tích/bỏ tích nguồn ở ô "⚙ Cài đặt nguồn thi đua" ngay dưới mục 3.2 (lưu server, key setting 'bSrcExclude32', CHỈ admin ghi được).
// Hàm tính THUẦN (không đụng DOM) để test: tools/test-b-src32.js. Chưa lưu gì → dùng danh sách mặc định Duyên chốt (BSRC32_DEFAULT).
var BSRC32_KEY = 'bSrcExclude32';
var BSRC32_DEFAULT = ['222991174701465', 'Cửa hàng Hiền Tour', '1298757823330255', '503073659823687', '308016153', '107712617321796'];
var BSRC32_EXCLUDED = null;      // null = chưa tải/chưa lưu → dùng BSRC32_DEFAULT
var _bs32Loaded = false;

function _bs32Fold_(x){ return String(x == null ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/\s+/g, ' ').trim().toLowerCase(); }
// Chuẩn hoá danh sách: bỏ rỗng, bỏ trùng (so khớp không dấu/hoa thường), giữ chữ gốc của lần xuất hiện đầu.
function _bs32Norm_(arr){
  var seen = {}, out = [];
  (Array.isArray(arr) ? arr : []).forEach(function(x){ var t = String(x == null ? '' : x).trim(), k = _bs32Fold_(t); if (t && !seen[k]){ seen[k] = 1; out.push(t); } });
  return out;
}
function _bs32List_(){ return Array.isArray(BSRC32_EXCLUDED) ? BSRC32_EXCLUDED : _bs32Norm_(BSRC32_DEFAULT); }

// Trừ khỏi saleRows (hàng Theo Sale của B) + d.saleCloseRate phần của các đơn thuộc nguồn bị loại.
// Doanh thu đơn chia cho từng sale theo ĐÚNG cách báo cáo đang chia (_srOrderShares_(o,'adj')); phần Chia quầy (không phải đơn Pos) không bị đụng.
// Trả { rows, d, exOrders, exGiaTri, exBySrc }: d = bản sao d với orders đã lọc + saleCloseRate đã trừ số đơn (Số đơn team = Σ closedReal nên cũng phải trừ).
// Các khoá để so 1 "Nguồn đơn" với danh sách loại. NGUYÊN NHÂN GỐC lỗi "page đã loại vẫn bị tính" (Duyên 2026-12-15, vd Nguyễn Thủy 200tr trong khi page HT3 chỉ 20-30tr):
// trước đây chỉ so NGUYÊN CHUỖI, mà cột "Nguồn đơn" của đa số đơn có dạng "Facebook / Tên Page (ID)" còn danh sách loại lưu riêng ID (vd 107712617321796) → không khớp → đơn không bị trừ.
// Nay khớp theo: chuỗi đầy đủ · ID Page cuối chuỗi "(…)" hoặc cả chuỗi là số · tên Page (bỏ tiền tố "Nền tảng /" và hậu tố "(ID)") — cùng cách GAS tách (_extractPageIdFromNguonDon_ / _extractPageNameFromNguonDon_).
function _bs32Keys_(nguon){
  var t = String(nguon == null ? '' : nguon).trim(), out = [];
  if (!t) return out;
  out.push(_bs32Fold_(t));
  var m = t.match(/\((\d+)\)\s*$/); if (m) out.push(m[1]);
  var nm = t.replace(/\(\d+\)\s*$/, '').trim(), sl = nm.indexOf('/'); if (sl !== -1) nm = nm.slice(sl + 1).trim();
  if (nm) out.push(_bs32Fold_(nm));
  return out;
}
function _bs32IsExcluded_(nguon, set){ var ks = _bs32Keys_(nguon); for (var i = 0; i < ks.length; i++) if (set[ks[i]]) return true; return false; }
function _bs32Adjust_(d, saleRows, excluded){
  var set = {}; _bs32Norm_(excluded).forEach(function(s){ set[_bs32Fold_(s)] = 1; });
  var orders = (d && d.orders) || [], kept = [], by = {}, exOrders = 0, exGiaTri = 0, exBySrc = {};
  orders.forEach(function(o){
    if (!_bs32IsExcluded_(o && o.nguonDon, set)){ kept.push(o); return; }
    exOrders++; exGiaTri += Number(o.giaTriSauGiam) || 0;
    var sk = String(o.nguonDon).trim(); exBySrc[sk] = (exBySrc[sk] || 0) + 1;
    _srOrderShares_(o, 'adj').forEach(function(x){
      var k = _bs32Fold_(x.name), dl = by[k] || (by[k] = { orders: 0, giaTri: 0, cod: 0 });
      dl.orders += 1; dl.giaTri += Number(x.giaTri) || 0; dl.cod += Number(x.cod) || 0;
    });
  });
  var rows = (saleRows || []).map(function(r){
    var dl = by[_bs32Fold_(r.name)]; if (!dl) return r;
    var c = Object.assign({}, r);
    c.giaTri = Math.max(0, Math.round((Number(r.giaTri) || 0) - dl.giaTri));
    c.orders = Math.max(0, (Number(r.orders) || 0) - dl.orders);
    c.cod = Math.max(0, Math.round((Number(r.cod) || 0) - dl.cod));
    if (r.trungBinhDon !== undefined) c.trungBinhDon = c.orders ? Math.round(c.giaTri / c.orders) : 0;
    c.exSrcGiaTri = Math.round(dl.giaTri);
    return c;
  });
  var close = ((d && d.saleCloseRate) || []).map(function(r){
    var dl = by[_bs32Fold_(r && r.name)]; if (!dl) return r;
    var c = Object.assign({}, r);
    if (typeof r.closed === 'number') c.closed = Math.max(0, r.closed - dl.orders);
    if (typeof r.closedReal === 'number') c.closedReal = Math.max(0, r.closedReal - dl.orders);
    if (r.rate !== undefined && typeof r.held === 'number') c.rate = r.held ? Math.round(c.closed / r.held * 1000) / 10 : 0;
    return c;
  });
  return { rows: rows, d: Object.assign({}, d, { orders: kept, saleCloseRate: close }), exOrders: exOrders, exGiaTri: exGiaTri, exBySrc: exBySrc };
}

// ── Lưu / tải danh sách (server) ──
function _bs32Rerender_(){ try { if (typeof renderSalesReportTab === 'function' && typeof _activeV9Tab !== 'undefined' && _activeV9Tab === 'salesreport') renderSalesReportTab(); } catch (e) {} }
async function _bs32Load_(){
  if (_bs32Loaded || typeof gsUrl === 'undefined' || !gsUrl) return;
  _bs32Loaded = true;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=' + BSRC32_KEY, { redirect: 'follow' }), j = await r.json();
    if (j && j.value){ var a = JSON.parse(j.value); if (Array.isArray(a)){ BSRC32_EXCLUDED = _bs32Norm_(a); _bs32Rerender_(); } }
  } catch (e) { _bs32Loaded = false; /* lỗi mạng: dùng mặc định, lần vẽ sau thử lại */ }
}
async function _bs32Save_(list){
  BSRC32_EXCLUDED = _bs32Norm_(list); _bs32Rerender_();
  if (typeof gsUrl === 'undefined' || !gsUrl) return;
  try {
    var tok = ''; try { tok = localStorage.getItem('ome_sess_token') || ''; } catch (e) {}
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'setSetting', key: BSRC32_KEY, value: JSON.stringify(BSRC32_EXCLUDED), token: tok }) }), j = await r.json();
    if (j && j.error){ if (typeof toast === 'function') toast('❌ ' + j.error); return; }
    if (typeof toast === 'function') toast('✓ Đã lưu nguồn loại khỏi mục 3.2');
    if (typeof logAudit === 'function') logAudit('setting', '', '', 'Nguồn loại khỏi Báo cáo B mục 3.2: ' + (BSRC32_EXCLUDED.join(', ') || '(không)'));
  } catch (e) { if (typeof toast === 'function') toast('❌ Lưu cài đặt nguồn lỗi: ' + e.message); }
}
function _bs32Toggle_(enc, on){
  var name = decodeURIComponent(enc), k = _bs32Fold_(name), ks = _bs32Keys_(name);
  var cur = _bs32List_().filter(function(s){ if (_bs32Fold_(s) === k) return false; var o = _bs32Keys_(s); for (var i = 0; i < o.length; i++) if (ks.indexOf(o[i]) !== -1) return false; return true; });
  if (on) cur.push(name);
  _bs32Save_(cur);
}
function _bs32Reset_(){ _bs32Save_(_bs32Norm_(BSRC32_DEFAULT)); }
function _bs32Add_(){
  var el = document.getElementById('bs32-add'), v = el ? String(el.value || '').trim() : '';
  if (!v){ if (typeof toast === 'function') toast('Nhập tên/mã nguồn cần loại'); return; }
  _bs32Save_(_bs32List_().concat([v]));
}

// Tên hiển thị cho 1 nguồn: nguồn là mã số (ID Page Pancake) thì tra tên Page trong danh sách Page đã nạp (_pkState.serverPages) và trong d.saleCloseByPage.pages;
// nguồn đã là chữ (vd "Cửa hàng Hiền Tour") thì không cần tên phụ. Không tìm ra → '' (chỉ hiện mã như cũ). Duyên yêu cầu 2026-12-14: chỉ có mã thì không biết bấm loại nguồn nào.
function _bs32PageNameOf_(src, d){
  var t = String(src == null ? '' : src).trim(); if (!t) return '';
  var m = t.match(/^\d+$/) ? t : ((t.match(/\((\d+)\)\s*$/) || [])[1] || ''); if (!m) return '';
  try {
    var sp = (typeof _pkState !== 'undefined' && _pkState && _pkState.serverPages) || [];
    for (var i = 0; i < sp.length; i++) if (String(sp[i].pageId) === m && sp[i].pageName) return String(sp[i].pageName);
    var pg = (d && d.saleCloseByPage && d.saleCloseByPage.pages) || [];
    for (var j = 0; j < pg.length; j++) if (String(pg[j].pageId) === m && pg[j].pageName) return String(pg[j].pageName);
  } catch (e) {}
  return '';
}
// Tên + ID hiển thị cho ô cài đặt (Duyên 2026-12-15: "hiện cả ID, tên kênh để tìm cho dễ"). Tên lấy từ chính chuỗi nguồn ("Nền tảng / Tên (ID)"), không thì tra Page, không thì tìm đơn khác có cùng ID.
function _bs32Parts_(src, d){
  var t = String(src == null ? '' : src).trim(), id = '', name = '';
  var m = t.match(/\((\d+)\)\s*$/);
  if (/^\d+$/.test(t)) id = t; else if (m) id = m[1];
  if (!/^\d+$/.test(t)){ name = t.replace(/\(\d+\)\s*$/, '').trim(); var sl = name.indexOf('/'); if (sl !== -1) name = name.slice(sl + 1).trim(); }
  if (!name && id){
    name = _bs32PageNameOf_(t, d);
    if (!name){ var os = (d && d.orders) || []; for (var i = 0; i < os.length && !name; i++){ var g = String((os[i] && os[i].nguonDon) || ''), mm = g.match(/\((\d+)\)\s*$/); if (mm && mm[1] === id){ var nn = g.replace(/\(\d+\)\s*$/, '').trim(), s2 = nn.indexOf('/'); if (s2 !== -1) nn = nn.slice(s2 + 1).trim(); name = nn; } } }
  }
  return { name: name, id: id };
}
function _bs32Label_(src, d){ var p = _bs32Parts_(src, d); return p.name && p.id ? p.name + ' (' + p.id + ')' : (p.name || p.id || String(src)); }
var _bs32PagesAsked = false;
function _bs32LoadPageNames_(){   // tải danh sách Page 1 lần rồi vẽ lại để tên hiện ra
  if (_bs32PagesAsked || typeof _pkLoadPageMap !== 'function') return;
  if (typeof _pkState !== 'undefined' && _pkState && _pkState.pageMapLoaded) return;
  _bs32PagesAsked = true;
  Promise.resolve(_pkLoadPageMap()).then(_bs32Rerender_).catch(function(){ _bs32PagesAsked = false; });
}

// Ô cài đặt (CHỈ admin): mọi nguồn có trong dữ liệu đang xem + các nguồn đang loại (kể cả khi kỳ này không có đơn) — tích = LOẠI khỏi mục 3.2.
function _bs32PanelHtml_(d){
  var admin = (typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'admin');
  if (!admin) return '';
  var list = _bs32List_(), setEx = {}; list.forEach(function(s){ setEx[_bs32Fold_(s)] = 1; });
  var cnt = {}, name = {};
  ((d && d.orders) || []).forEach(function(o){ var t = String((o && o.nguonDon) || '').trim(); if (!t) return; var k = _bs32Fold_(t); cnt[k] = (cnt[k] || 0) + 1; if (!name[k]) name[k] = t; });
  list.forEach(function(s){ var k = _bs32Fold_(s); if (!name[k]) name[k] = s; });
  // Gộp các dòng cùng 1 nguồn (vd mục "107712617321796" trong danh sách loại và đơn "Facebook / Tên (107712617321796)") thành 1 dòng: nhóm theo ID, không có ID thì theo tên; giữ chuỗi có đủ tên + ID làm đại diện.
  var grp = {};
  Object.keys(name).forEach(function(k){
    var pp0 = _bs32Parts_(name[k], d), gk = pp0.id ? 'id:' + pp0.id : 'nm:' + _bs32Fold_(pp0.name || name[k]), g = grp[gk];
    var hasName = /[^\d\s]/.test(String(name[k]).replace(/\(\d+\)\s*$/, ''));
    if (!g) grp[gk] = { k: k, hasName: hasName, cnt: cnt[k] || 0 };
    else { g.cnt += cnt[k] || 0; if (hasName && !g.hasName){ g.k = k; g.hasName = true; } }
  });
  var cnt2 = {}, name2 = {};
  Object.keys(grp).forEach(function(gk){ var g = grp[gk]; cnt2[g.k] = g.cnt; name2[g.k] = name[g.k]; });
  cnt = cnt2; name = name2;
  var keys = Object.keys(name).sort(function(a, b){ return (_bs32IsExcluded_(name[b], setEx) ? 1 : 0) - (_bs32IsExcluded_(name[a], setEx) ? 1 : 0) || (cnt[b] || 0) - (cnt[a] || 0) || (name[a] < name[b] ? -1 : 1); });
  var esc_ = (typeof esc === 'function') ? esc : function(x){ return String(x); };
  _bs32LoadPageNames_();
  var rows = keys.map(function(k){
    var pp = _bs32Parts_(name[k], d), pn = pp.name, isEx = _bs32IsExcluded_(name[k], setEx);
    return '<label style="display:flex;align-items:center;gap:8px;padding:4px 6px;border-bottom:1px solid var(--border);cursor:pointer;font-size:12.5px">' +
      '<input type="checkbox"' + (isEx ? ' checked' : '') + ' onchange="_bs32Toggle_(\'' + encodeURIComponent(name[k]).replace(/'/g, '%27') + '\',this.checked)">' +
      '<span style="flex:1;word-break:break-all">' + (pn ? '<b>' + esc_(pn) + '</b>' + (pp.id ? ' <span class="sr-sub">· ID: ' + esc_(pp.id) + '</span>' : '') : (pp.id ? '<span class="sr-sub">ID: </span><b>' + esc_(pp.id) + '</b> <span class="sr-sub">(chưa biết tên kênh)</span>' : esc_(name[k]))) + '</span><span class="sr-sub">' + (cnt[k] ? cnt[k] + ' đơn kỳ này' : 'không có đơn kỳ này') + '</span></label>';
  }).join('');
  return '<details style="margin:10px 0 18px;border:1px solid var(--border);border-radius:8px;padding:8px 12px;background:var(--surface)">' +
    '<summary style="cursor:pointer;font-weight:700">⚙ Cài đặt nguồn thi đua — nguồn bị LOẠI khỏi doanh thu mục 3.2 (' + list.length + ' nguồn)</summary>' +
    '<div class="sr-sub" style="margin:6px 0">Tích = loại doanh thu của nguồn đó khỏi mục 3.2 (mục 3.1 không đổi). Lưu ngay khi tích; chỉ admin chỉnh được.</div>' +
    '<div style="max-height:260px;overflow:auto">' + (rows || '<div class="sr-empty">Chưa có nguồn nào.</div>') + '</div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center"><input id="bs32-add" class="sr-input" placeholder="Thêm nguồn (tên hoặc mã) để loại..." style="min-width:240px">' +
    '<button class="btn" onclick="_bs32Add_()">+ Thêm</button><button class="btn" onclick="_bs32Reset_()">↺ Về mặc định</button></div></details>';
}

// Toàn bộ mục 3.2 (dưới banner): ghi chú số đã loại + bản xem theo phòng KD đã trừ + ô cài đặt. `saleRows` = đúng hàng Theo Sale mà mục 3.1 đang dùng.
function _bs32SectionHtml_(d, saleRows){
  _bs32Load_();
  var list = _bs32List_();
  if (!list.length) return '<div class="sr-empty sr-empty-lg">Chưa chọn nguồn nào để loại — mục 3.2 đang bằng mục 3.1. ' + (typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'admin' ? 'Tích nguồn ở ô cài đặt bên dưới.' : 'Liên hệ admin.') + '</div>' + _bs32PanelHtml_(d);
  var a = _bs32Adjust_(d, saleRows, list);
  var money = (typeof _srMoney === 'function') ? _srMoney : function(n){ return String(n); };
  var note = '<div class="sr-sub guide-text" style="margin-bottom:6px">Đã loại <b>' + a.exOrders + '</b> đơn (giá trị sau giảm ' + money(a.exGiaTri) + ') thuộc nguồn: ' + list.map(function(x){ return _bs32Label_(x, d); }).join(', ') + '. Doanh thu, số đơn, COD và tỷ lệ chốt của từng Sale ở dưới đã trừ phần này (phần Chia quầy giữ nguyên).</div>';
  var view = _srTeamViewHtml_(a.d, a.rows).replace('id="sr-teamview"', 'id="sr-teamview-32"').replace('id="sr-b-teamquick"', 'id="sr-b-teamquick-32"');   // tránh trùng id với mục 3.1
  return note + view + _bs32PanelHtml_(d);
}
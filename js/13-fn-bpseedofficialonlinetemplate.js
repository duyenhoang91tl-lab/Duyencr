// Theo bảng "Thưởng online" (quy tắc thưởng CHÍNH THỨC) Duyên gửi 2026-10. Dù tên file/cột ghi
// "Sale online", Duyên xác nhận 2026-10: bảng này áp dụng cho MỌI Sale CHÍNH THỨC (cả online lẫn
// offline) — "online" chỉ nói đến kênh bán, không phải loại nhân viên — nên audience mặc định
// {online:true, offline:true}. Sale đang ở trạng thái "Thử việc (TV)" KHÔNG được tính các CT này
// (xem fix _bonusProgramApplies_ ở trên) — Sale thử việc dùng mẫu "Thưởng Sale thử việc" riêng.
// Vài dòng trong bảng gốc có NHÃN và ĐIỀU KIỆN lệch nhau (vd nhãn "25tr" nhưng điều kiện ghi "từ
// 20tr") — đã lấy theo cột "Điều kiện áp dụng" (cột chấm tự động), kèm extraNote nhắc kiểm tra
// lại. Các CT gắn với 1 dòng sản phẩm cụ thể (Tỳ Hưu Thiên Lộc, Tourmaline cao cấp) mà hệ thống
// không tách được theo CHẤT LIỆU/sản phẩm CHÍNH XÁC (chỉ khớp theo giá trị đơn hoặc từ khoá tên
// sản phẩm) đều có ghi chú nhắc kế toán đối chiếu tay trước khi chốt — đúng tinh thần các mục 5/8
// (ghi chú tự do, không tự động chấm) đã có sẵn trong hệ thống.
// "Tạo mẫu: Thưởng Sale chính thức" — TRƯỚC ĐÂY thêm thẳng 12 CT mỗi lần bấm (bấm 2 lần = thưởng bị nhân đôi). Nay uỷ quyền cho đồng bộ theo bảng KT:
// chỉ thêm CT CÒN THIẾU, sửa CT lệch, dọn bản trùng → bấm bao nhiêu lần cũng không nhân đôi.
async function _bpSeedOfficialOnlineTemplate_(){ return _bpSyncKtStandard_(); }

function _srPctStr(v){ return (v===null || v===undefined) ? '—' : Math.round(v*10)/10 + '%'; }
function _srGrowthStr(v){
  if (v===null || v===undefined) return '<span style="color:var(--muted)">— (mới)</span>';
  var sign = v>0 ? '+' : '';
  var color = v>0 ? 'var(--green)' : (v<0 ? 'var(--red)' : 'var(--muted)');
  return '<span style="color:'+color+'">'+sign+Math.round(v*10)/10+'%</span>';
}

function _hFold_(s){
  return String(s||'').replace(/^\s*\d+(\.\d+)*\.?\s*/,'')   // bỏ số thứ tự "1." / "1.1 " ở đầu
    .normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/Đ/g,'d')
    .toLowerCase().replace(/[^a-z0-9]+/g,'');
}
// Ngày của 1 lượt chia -> 'YYYY-MM-DD' ('' nếu không đọc được). Backend có thể trả chuỗi 'YYYY-MM-DD HH:mm'
// (đúng như lúc tạo) hoặc chuỗi Date của JS nếu Google Sheet tự đổi ô thành kiểu ngày giờ.
function _hEntryDate_(s){
  s = String(s||'');
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0,10);
  var d = new Date(s);
  return isNaN(d) ? '' : _ymd(d);
}
// Các nhóm mẹ 1–6 của Tình trạng CS (đọc động từ CARE_STATUS_TREE — admin sửa cây là báo cáo tự theo).
function _hGroups_(){
  var tree = (typeof CARE_STATUS_TREE !== 'undefined' && CARE_STATUS_TREE) ? CARE_STATUS_TREE : [];
  var numbered = tree.filter(function(n){ return /^\s*[1-6]\s*[.\-)]/.test(n.label||''); });
  var nodes = numbered.length ? numbered : tree.slice(0, 6);
  return nodes.map(function(n){
    var vals = n.children ? n.children.map(function(c){ return c.value; }).filter(Boolean) : (n.value ? [n.value] : []);
    return { label: n.label || '', values: vals, noContact: _hFold_(n.label).indexOf('khonglienlac') !== -1 };
  });
}
function _hGroupIndex_(groups){
  var idx = {};
  groups.forEach(function(g, i){ g.values.forEach(function(v){ idx[v] = i; }); });
  return idx;
}
// Trạng thái KH GỢI Ý theo Tình trạng CS: (1) admin đã gán tay cho nhóm CS đó -> dùng; (2) khớp theo tên
// (tên con rồi tên nhóm mẹ, có bảng tên gọi khác ở trên); không khớp được -> '' (để CS tự chọn).
function _hAutoKh_(status){
  if (!status) return '';
  var groups = _hGroups_();
  var tree = (typeof CARE_STATUS_TREE !== 'undefined' && CARE_STATUS_TREE) ? CARE_STATUS_TREE : [];
  var leafLabel = '', groupLabel = '';
  tree.forEach(function(n){
    if (n.children){ n.children.forEach(function(c){ if (c.value === status){ leafLabel = c.label || c.value; groupLabel = n.label || ''; } }); }
    else if (n.value === status){ leafLabel = n.label || n.value; groupLabel = n.label || ''; }
  });
  if (!leafLabel) leafLabel = status;
  var ov = _hKhMapOverride[groupLabel];
  if (ov) return ov;
  var kh = (typeof CUSTOMER_STATUS_TREE !== 'undefined' && CUSTOMER_STATUS_TREE) ? CUSTOMER_STATUS_TREE : [];
  function findKh(target){
    var f = _hFold_(target), res = '';
    kh.forEach(function(n){
      if (res) return;
      if (n.children){
        n.children.forEach(function(c){ if (!res && c.value && (_hFold_(c.label||c.value) === f)) res = c.value; });
        if (!res && _hFold_(n.label) === f){
          var same = n.children.filter(function(c){ return c.value && _hFold_(c.label||c.value) === _hFold_(leafLabel); })[0];
          res = (same || n.children.filter(function(c){ return c.value; })[0] || {}).value || '';
        }
      } else if (n.value && _hFold_(n.label||n.value) === f) res = n.value;
    });
    return res;
  }
  var cands = [leafLabel, groupLabel];
  for (var i = 0; i < cands.length; i++){
    if (!cands[i]) continue;
    var r = findKh(cands[i]) || (_H_ALIAS_[_hFold_(cands[i])] ? findKh(_H_ALIAS_[_hFold_(cands[i])]) : '');
    if (r) return r;
  }
  return '';
}
// Nhãn (con, nhóm mẹ) của 1 Tình trạng CS theo CARE_STATUS_TREE hiện hành
function _hLabelsOf_(status){
  var tree = (typeof CARE_STATUS_TREE !== 'undefined' && CARE_STATUS_TREE) ? CARE_STATUS_TREE : [], out = { leaf:'', group:'' };
  tree.forEach(function(n){
    if (n.children){ n.children.forEach(function(c){ if (c.value === status){ out.leaf = c.label || c.value; out.group = n.label || ''; } }); }
    else if (n.value === status){ out.leaf = n.label || n.value; out.group = n.label || ''; }
  });
  return out;
}
// Tình trạng CS thuộc nhóm "Chốt" (hoặc "Đã chốt") -> form hiện thêm ô Doanh thu đơn + Ghi chú đơn
function _hIsChot_(status){
  if (!status) return false;
  var l = _hLabelsOf_(status), re = /^(da)?chot$/;
  return re.test(_hFold_(l.group)) || re.test(_hFold_(l.leaf));
}
// Form cập nhật CS: đổi Tình trạng CS -> (1) hiện/ẩn khung đơn chốt, (2) Trạng thái KH tự nhảy theo, TRỪ khi CS đã tự chọn tay ô KH trong lần mở form này.
function _hOnCsStatusChange_(){
  var st = document.getElementById('cs-status'), kh = document.getElementById('cs-kh-status');
  if (!st) return;
  try {
    var box = document.getElementById('cs-chot-box');
    if (box) box.style.display = _hIsChot_(st.value) ? 'block' : 'none';
    if (!kh || kh.dataset.manual === '1') return;
    var hint = document.getElementById('cs-kh-hint');
    var v = _hAutoKh_(st.value);
    if (v && Array.prototype.some.call(kh.options, function(o){ return o.value === v; })){
      kh.value = v;
      if (hint) hint.textContent = '↻ Tự nhảy theo Tình trạng CS — bạn vẫn đổi tay được';
    } else if (hint){
      hint.textContent = st.value ? 'Chưa có quy tắc tự nhảy cho tình trạng này — chọn tay (Admin có thể gán ở Báo cáo H → ⚙ Trạng thái KH tự nhảy)' : '';
    }
  } catch(e){ console.warn('_hOnCsStatusChange_ lỗi:', e); }
}

function _hChotMonth_(mk){ return _hChot[mk] || (_hChot[mk] = loadLS('ome_chot_orders_' + mk) || {}); }
function _hChotMerge_(mk, remote){
  var cur = _hChotMonth_(mk);
  Object.keys(remote || {}).forEach(function(k){ if (!cur[k] || (remote[k].t || 0) > (cur[k].t || 0)) cur[k] = remote[k]; });
}
function _hChotToday_(phone){ var d = _ymd(new Date()); return _hChotMonth_(d.slice(0,7))[phone + '|' + d] || null; }
function _hFmtMoneyInput_(el){
  var n = parseInt(String(el.value).replace(/[^\d]/g, ''), 10);
  el.value = n ? n.toLocaleString('vi-VN') : '';
}
async function _hPushChot_(mk){
  if (!gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=chotOrders_' + mk, { redirect:'follow' });
    var d = await r.json();
    if (d && d.value) _hChotMerge_(mk, JSON.parse(d.value));
    saveLS('ome_chot_orders_' + mk, _hChot[mk]);
    await fetch(gsUrl, { method:'POST', body: JSON.stringify({ action:'setSetting', key:'chotOrders_' + mk, value: JSON.stringify(_hChot[mk]) }) });
  } catch(e) { toast('⚠ Đơn chốt đã lưu trên máy — chưa đồng bộ được lên Google Sheet: ' + e.message); }
}
// Gọi từ saveCare khi Tình trạng CS thuộc nhóm Chốt
function _hSaveChotFromForm_(phone, cs){
  var revEl = document.getElementById('cs-chot-rev'), codeEl = document.getElementById('cs-chot-code');
  if (!revEl && !codeEl) return;
  var rev = parseInt(String(revEl ? revEl.value : '').replace(/[^\d]/g, ''), 10) || 0;
  var code = codeEl ? codeEl.value.trim().toUpperCase().replace(/\s+/g, ' ') : '';
  var d = _ymd(new Date()), mk = d.slice(0,7), id = phone + '|' + d, cur = _hChotMonth_(mk);
  if (!rev && !code && !cur[id]) return;   // chưa nhập gì -> không tạo đơn rỗng
  cur[id] = { id:id, phone:phone, cs: cs || (currentUser && currentUser.name) || '', date:d, rev:rev, note:(cur[id] && cur[id].note) || '', code:code, t:Date.now() };  // note = ghi chu don cu (giu lai de khong mat du lieu da luu); code = ma bo dem / ma don Base
  saveLS('ome_chot_orders_' + mk, cur);
  clearTimeout(_hChotTimers[mk]);
  _hChotTimers[mk] = setTimeout(function(){ _hPushChot_(mk); }, 700);
  if (typeof _srState !== 'undefined' && _srState.sub === 'H') renderSalesReportTab();
}
function _hChotMonthsInRange_(){
  var from = (_srState.hDateFrom || _ymd(new Date())).slice(0,7), now = _ymd(new Date()).slice(0,7), out = [], y = +from.slice(0,4), m = +from.slice(5,7), n = 0;
  while ((y + '-' + String(m).padStart(2,'0')) <= now && n++ < 12){ out.push(y + '-' + String(m).padStart(2,'0')); m++; if (m > 12){ m = 1; y++; } }
  return out;
}
async function _hLoadChot_(){
  var months = _hChotMonthsInRange_(), changed = false;
  for (var i = 0; i < months.length; i++){
    var mk = months[i];
    if (_hChotLoaded[mk]) continue;
    _hChotLoaded[mk] = true;
    _hChotMonth_(mk);
    if (!gsUrl) continue;
    try {
      var r = await fetch(gsUrl + '?action=getSetting&key=chotOrders_' + mk, { redirect:'follow' });
      var d = await r.json();
      if (d && d.value){ _hChotMerge_(mk, JSON.parse(d.value)); saveLS('ome_chot_orders_' + mk, _hChot[mk]); changed = true; }
    } catch(e) {}
  }
  if (changed && _srState.sub === 'H') renderSalesReportTab();
}

// ── Số đơn chốt / Doanh thu nhập tay ──
function _hManualGet_(key){ var m = _hManual[key.slice(0,7)] || {}; return m[key] || { o:0, r:0 }; }
function _hMonthsInRange_(){
  var out = [], from = _srState.hDateFrom, to = _srState.hDateTo;
  if (!from || !to) return [String(from||to||_ymd(new Date())).slice(0,7)];
  var y = +from.slice(0,4), m = +from.slice(5,7), ey = +to.slice(0,4), em = +to.slice(5,7), n = 0;
  while ((y < ey || (y === ey && m <= em)) && n++ < 12){
    out.push(y + '-' + String(m).padStart(2,'0'));
    m++; if (m > 12){ m = 1; y++; }
  }
  return out;
}
function _hMergeManual_(mk, remote){
  var cur = _hManual[mk] || (_hManual[mk] = loadLS('ome_assign_manual_' + mk) || {});
  Object.keys(remote || {}).forEach(function(k){
    if (!cur[k] || (remote[k].t || 0) > (cur[k].t || 0)) cur[k] = remote[k];
  });
}
async function _hLoadManual_(){
  var months = _hMonthsInRange_(), changed = false;
  for (var i = 0; i < months.length; i++){
    var mk = months[i];
    if (_hManualLoaded[mk]) continue;
    _hManualLoaded[mk] = true;
    _hMergeManual_(mk, null);
    if (!gsUrl) continue;
    try {
      var r = await fetch(gsUrl + '?action=getSetting&key=assignReportManual_' + mk, { redirect:'follow' });
      var d = await r.json();
      if (d && d.value){ _hMergeManual_(mk, JSON.parse(d.value)); saveLS('ome_assign_manual_' + mk, _hManual[mk]); changed = true; }
    } catch(e) { /* giữ bản local nếu lỗi mạng/parse */ }
  }
  if (changed && _srState.sub === 'H') renderSalesReportTab();
}
async function _hPushManual_(mk){
  if (!gsUrl) return;
  try {
    // đọc lại bản mới nhất trên Settings rồi gộp theo timestamp từng dòng (tránh đè số của CS khác nhập cùng tháng)
    var r = await fetch(gsUrl + '?action=getSetting&key=assignReportManual_' + mk, { redirect:'follow' });
    var d = await r.json();
    if (d && d.value) _hMergeManual_(mk, JSON.parse(d.value));
    saveLS('ome_assign_manual_' + mk, _hManual[mk]);
    await fetch(gsUrl, { method:'POST', body: JSON.stringify({ action:'setSetting', key:'assignReportManual_' + mk, value: JSON.stringify(_hManual[mk]) }) });
  } catch(e) { toast('⚠ Đã lưu trên máy — chưa đồng bộ được lên Google Sheet: ' + e.message); }
}
function _hSetManual_(key, field, val){
  // Chi lay chu so: kieu VN dung dau cham/phay lam dau ngan cach hang nghin (9.000.000 = 9 trieu), KHONG phai dau thap phan
  var n = parseInt(String(val).replace(/[^\d]/g, ''), 10) || 0;
  var mk = key.slice(0,7);
  _hManual[mk] = _hManual[mk] || loadLS('ome_assign_manual_' + mk) || {};
  var e = _hManual[mk][key] || { o:0, r:0 };
  e[field] = n; e.t = Date.now();
  _hManual[mk][key] = e;
  saveLS('ome_assign_manual_' + mk, _hManual[mk]);
  clearTimeout(_hSaveTimers[mk]);
  _hSaveTimers[mk] = setTimeout(function(){ _hPushManual_(mk); }, 700);
  renderSalesReportTab();
}

// Phạm vi xem: admin = tất cả; trưởng nhóm = cả team; CS thường = chỉ chính mình.
function _hScopeNames_(){
  if (_srIsAdmin()) return null;
  if (currentUser && currentUser.role === 'leader'){
    var t = _srLeaderTeamNames();
    if (t.length) return t;
  }
  return _srMyNames().concat([currentUser && currentUser.name]).filter(Boolean);
}
// Danh sách CS có trong lịch sử chia data, giới hạn theo phạm vi người xem (H/I + mẫu lọc nhanh dùng chung)
function _hAssignCsNames_(){
  var scope = _hScopeNames_(), seen = {};
  (typeof assignHistory !== 'undefined' ? assignHistory : []).forEach(function(h){ var n = h && h.csName; if (n && (!scope || scope.indexOf(n) !== -1)) seen[n] = 1; });
  return Object.keys(seen).sort(function(a,b){ return a.localeCompare(b, 'vi'); });
}
function _hAddMap_(a, b){ Object.keys(b||{}).forEach(function(k){ a[k] = (a[k]||0) + b[k]; }); }
function _hBuild_(){
  var from = _srState.hDateFrom, to = _srState.hDateTo, scope = _hScopeNames_();
  var teamF = _srState.hTeam || '', csF = _srState.hCs || '', csList = _srState.hCsList || [], byCs = (_srState.hGroup === 'cs');
  var groups = _hGroups_(), gIdx = _hGroupIndex_(groups);
  var map = {}, csSeen = {};
  (typeof assignHistory !== 'undefined' ? assignHistory : []).forEach(function(e){
    var d = _hEntryDate_(e.date); if (!d) return;
    if (from && d < from) return;
    if (to && d > to) return;
    var cs = e.csName || '(chưa rõ)';
    if (scope && scope.indexOf(cs) === -1) return;
    csSeen[cs] = 1;
    if (csF && cs !== csF) return;
    if (csList.length && csList.indexOf(cs) === -1) return;
    var tm = _teamOf(cs), tn = tm ? (tm.name || '(chưa đặt tên)') : 'Chưa có team';
    if (teamF && tn !== teamF) return;
    var key = byCs ? cs : (d + '|' + cs);
    var r = map[key] || (map[key] = { key:key, date: byCs ? '' : d, cs:cs, team:tn, phones:new Set(), mkeys:{} });
    (e.phones || []).forEach(function(p){ r.phones.add(p); });
    r.mkeys[d + '|' + cs] = 1;
  });
  var rows = Object.keys(map).map(function(k){ return map[k]; });
  var chotList = [];
  Object.keys(_hChot).forEach(function(mk){ Object.keys(_hChot[mk]).forEach(function(id){ chotList.push(_hChot[mk][id]); }); });
  rows.forEach(function(r){
    r.total = r.phones.size; r.g = groups.map(function(){ return 0; }); r.other = 0; r.none = 0;
    r.contact = { ok:0, kll:0, none:0 }; r.zalo = {}; r.kh = {};
    r.phones.forEach(function(p){
      var c = (typeof careData !== 'undefined' && careData[p]) || {}, st = c.status || '';
      if (!st){ r.none++; r.contact.none++; }
      else {
        var gi = gIdx[st];
        if (gi === undefined){ r.other++; r.contact.ok++; }
        else { r.g[gi]++; if (groups[gi].noContact) r.contact.kll++; else r.contact.ok++; }
      }
      var z = c.zalo || '(chưa rõ)'; r.zalo[z] = (r.zalo[z]||0) + 1;
      var k = c.khStatus || _hAutoKh_(st) || '(chưa có)'; r.kh[k] = (r.kh[k]||0) + 1;
    });
    // Don chot CS nhap o form (chi tinh SDT nam trong data da chia cho CHINH CS do, don tao tu ngay chia tro di) + phan bo sung tay
    r.autoOrders = 0; r.autoRevenue = 0;
    chotList.forEach(function(e){
      if (e.cs === r.cs && r.phones.has(e.phone) && (!r.date || e.date >= r.date)){ r.autoOrders++; r.autoRevenue += e.rev || 0; }
    });
    r.orders = r.autoOrders; r.revenue = r.autoRevenue;
    // Số đơn/doanh thu CHỈ tổng hợp từ báo cáo CS nhập (form chăm sóc khi chọn Chốt) — không còn cộng phần nhập tay.
  });
  var teamOrder = {}; (teams||[]).forEach(function(t, i){ teamOrder[t.name || '(chưa đặt tên)'] = i; });
  rows.sort(function(a, b){
    var ta = teamOrder[a.team] === undefined ? 999 : teamOrder[a.team], tb = teamOrder[b.team] === undefined ? 999 : teamOrder[b.team];
    if (ta !== tb) return ta - tb;
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.cs.localeCompare(b.cs, 'vi');
  });
  return { rows: rows, groups: groups, csOptions: Object.keys(csSeen).sort(function(a,b){ return a.localeCompare(b,'vi'); }) };
}
function _hSum_(rows, groups){
  var s = { total:0, g: groups.map(function(){ return 0; }), other:0, none:0, contact:{ ok:0, kll:0, none:0 }, zalo:{}, kh:{}, orders:0, revenue:0 };
  rows.forEach(function(r){
    s.total += r.total; s.other += r.other; s.none += r.none; s.orders += r.orders; s.revenue += r.revenue;
    r.g.forEach(function(v, i){ s.g[i] += v; });
    s.contact.ok += r.contact.ok; s.contact.kll += r.contact.kll; s.contact.none += r.contact.none;
    _hAddMap_(s.zalo, r.zalo); _hAddMap_(s.kh, r.kh);
  });
  return s;
}
function _hChips_(m, color){
  var ks = Object.keys(m||{}).sort(function(a,b){ return m[b] - m[a]; });
  if (!ks.length) return '<span style="color:var(--hint)">—</span>';
  return ks.map(function(k){
    return '<span style="display:inline-block;margin:1px 3px 1px 0;padding:1px 6px;border-radius:9px;background:'+color+';font-size:10.5px;white-space:nowrap">'+esc(k)+' <b>'+m[k]+'</b></span>';
  }).join('');
}
function _hContactCell_(c){
  var h = '';
  h += '<span style="display:inline-block;margin:1px 3px 1px 0;padding:1px 6px;border-radius:9px;background:var(--green-bg);color:var(--green);font-size:10.5px;white-space:nowrap">Đã liên hệ <b>'+c.ok+'</b></span>';
  h += '<span style="display:inline-block;margin:1px 3px 1px 0;padding:1px 6px;border-radius:9px;background:#fee2e2;color:#b91c1c;font-size:10.5px;white-space:nowrap">Không LL được <b>'+c.kll+'</b></span>';
  if (c.none) h += '<span style="display:inline-block;margin:1px 3px 1px 0;padding:1px 6px;border-radius:9px;background:var(--surface2);color:var(--muted);font-size:10.5px;white-space:nowrap">Chưa CS <b>'+c.none+'</b></span>';
  return h;
}
function _hMoney_(n){ return (n||0).toLocaleString('vi-VN'); }

function _hMetrics_(x, groups){
  var ci = -1, pi = -1;
  groups.forEach(function(g, i){ var f = _hFold_(g.label); if (ci < 0 && f.indexOf('chot') !== -1) ci = i; if (pi < 0 && f.indexOf('phanvan') !== -1) pi = i; });
  if (ci < 0) ci = 0; if (pi < 0) pi = 1;
  var m = { chot: x.g[ci] || 0, pv: x.g[pi] || 0, conn: 0, inter: Math.max(0, x.total - x.none), zRep: 0, zAsk: 0 };
  groups.forEach(function(g, i){ if (!g.noContact) m.conn += x.g[i] || 0; });
  _H_ZALO_REPLY_.forEach(function(k){ m.zRep += (x.zalo && x.zalo[k]) || 0; });
  _H_ZALO_ASKED_.forEach(function(k){ m.zAsk += (x.zalo && x.zalo[k]) || 0; });
  m.rCare = x.total ? m.inter / x.total : null;          // Tỷ lệ chăm sóc = đã tương tác / data được chia
  m.rClose = m.conn ? x.orders / m.conn : null;          // Tỷ lệ chốt = số đơn chốt / kết nối
  m.rZalo = m.zAsk ? m.zRep / m.zAsk : null;             // Tỷ lệ Zalo = phản hồi / đã xin kết bạn, nhắn tin
  m.avg = x.orders ? Math.round(x.revenue / x.orders) : null;   // TB/đơn = doanh thu / số đơn
  m.rConn = m.inter ? m.conn / m.inter : null;           // Tỷ lệ kết nối = kết nối / đã liên hệ
  return m;
}
function _hPct_(v){ return v == null ? '—' : (Math.round(v * 1000) / 10).toLocaleString('vi-VN') + '%'; }
function _srRenderH_(d){
  if (!d.rows.length) return '<div style="color:var(--muted);text-align:center;padding:40px">Không có data nào được chia trong khoảng ngày này (hoặc ngoài phạm vi bạn được xem).</div>';
  var byCs = (_srState.hGroup === 'cs'), groups = d.groups;
  var ncol = 14;
  var th = 'style="text-align:right;white-space:nowrap"';
  var html = '<div class="h-sticky-wrap"><table class="dash-table h-sticky"><thead><tr>'+
    '<th>Ngày</th><th>Tên CS</th><th '+th+'>Data được chia</th>'+
    '<th '+th+' title="Số khách có Tình trạng CS = Chốt">Chốt</th>'+
    '<th '+th+' title="Số khách có Tình trạng CS = Phân vân">Phân vân</th>'+
    '<th '+th+' title="Chốt + Phân vân + Đang liên hệ + Từ chối + Khiếu nại">Kết nối</th>'+
    '<th '+th+' title="Số khách Zalo phản hồi (Đã kết bạn)">Zalo phản hồi</th>'+
    '<th '+th+' title="Tổng hợp tự động từ báo cáo CS nhập ở form chăm sóc khi chọn Chốt">Số đơn chốt</th>'+
    '<th '+th+' title="Tổng hợp tự động từ báo cáo CS nhập ở form chăm sóc khi chọn Chốt">Doanh thu</th>'+
    '<th '+th+' title="Tổng khách đã tương tác / Data được chia">Tỷ lệ chăm sóc</th>'+
    '<th '+th+' title="Số đơn chốt / Kết nối">Tỷ lệ chốt</th>'+
    '<th '+th+' title="Zalo phản hồi / Tổng khách đã xin kết bạn, nhắn tin">Tỷ lệ Zalo</th>'+
    '<th '+th+' title="Doanh thu / Số đơn">TB / đơn</th>'+
    '<th '+th+' title="Kết nối / Tổng khách đã liên hệ">Tỷ lệ kết nối</th></tr></thead><tbody>';
  function rateCells(m){
    return '<td style="text-align:right">'+_hPct_(m.rCare)+'</td><td style="text-align:right">'+_hPct_(m.rClose)+'</td>'+
      '<td style="text-align:right">'+_hPct_(m.rZalo)+'</td><td style="text-align:right">'+(m.avg == null ? '—' : _hMoney_(m.avg))+'</td>'+
      '<td style="text-align:right">'+_hPct_(m.rConn)+'</td>';
  }
  function totalRow(label, s, strong){
    var bg = strong ? 'background:var(--surface2);' : 'background:#f8fafc;', m = _hMetrics_(s, groups);
    return '<tr style="font-weight:700;border-top:2px solid var(--border);'+bg+'"><td colspan="2">'+label+'</td>'+
      '<td style="text-align:right">'+fmt(s.total)+'</td>'+
      '<td style="text-align:right">'+fmt(m.chot)+'</td><td style="text-align:right">'+fmt(m.pv)+'</td><td style="text-align:right">'+fmt(m.conn)+'</td>'+
      '<td style="text-align:right">'+fmt(m.zRep)+'</td>'+
      '<td style="text-align:right">'+fmt(s.orders)+'</td><td style="text-align:right">'+_hMoney_(s.revenue)+'</td>'+
      rateCells(m)+'</tr>';
  }
  var teamsInOrder = [];
  d.rows.forEach(function(r){ if (teamsInOrder.indexOf(r.team) === -1) teamsInOrder.push(r.team); });
  teamsInOrder.forEach(function(tn){
    var tr = d.rows.filter(function(r){ return r.team === tn; });
    html += '<tr><td colspan="'+ncol+'" style="background:var(--green-bg);color:var(--green);font-weight:700">👥 Team: '+esc(tn)+'</td></tr>';
    tr.forEach(function(r){
      var oCell = fmt(r.orders), rCell = _hMoney_(r.revenue);   // tự tổng hợp từ báo cáo CS, không nhập tay
      var rm = _hMetrics_(r, groups), z0 = function(v){ return v ? fmt(v) : '<span style="color:var(--hint)">0</span>'; };
      html += '<tr><td style="white-space:nowrap">'+(r.date ? esc(r.date.split('-').reverse().join('/')) : '—')+'</td><td>'+esc(r.cs)+'</td>'+
        '<td style="text-align:right;font-weight:600">'+fmt(r.total)+'</td>'+
        '<td style="text-align:right">'+z0(rm.chot)+'</td><td style="text-align:right">'+z0(rm.pv)+'</td><td style="text-align:right">'+z0(rm.conn)+'</td>'+
        '<td style="text-align:right">'+z0(rm.zRep)+'</td>'+
        '<td style="text-align:right">'+oCell+'</td><td style="text-align:right">'+rCell+'</td>'+
        rateCells(rm)+'</tr>';
    });
    if (teamsInOrder.length > 1) html += totalRow('Tổng team ' + esc(tn), _hSum_(tr, groups), false);
  });
  html += totalRow('TỔNG CỘNG', _hSum_(d.rows, groups), true);
  html += '</tbody></table></div>';
  html += '<div class="guide-text" style="margin-top:8px;font-size:11px;color:var(--muted);line-height:1.5">'+
    'ℹ️ Tình trạng CS / Zalo tính theo <b>trạng thái HIỆN TẠI</b> của từng SĐT trong data đã chia (không phải trạng thái tại ngày chia). '+
    'Kết nối = Chốt + Phân vân + Đang liên hệ + Từ chối + Khiếu nại. Đã tương tác/đã liên hệ = SĐT đã có Tình trạng CS. Zalo phản hồi = Đã kết bạn; đã xin kết bạn/nhắn tin = Đã kết bạn + Chưa đồng ý + Không nhận tn lạ + Chặn + Hủy kết bạn. '+'Số đơn chốt / Doanh thu = tổng hợp tự động từ báo cáo CS nhập ở form chăm sóc khi chọn Chốt (chỉ tính SĐT thuộc data đã chia cho chính CS đó, đơn tạo từ ngày chia trở đi).'+'</div>';
  return html;
}
function renderSalesReportTabH_(wrap, subTabs){
  var d = _hBuild_(), bar = _srBarHtml_();
  if (typeof uiReportFrame_ !== 'function'){ wrap.innerHTML = bar + _srRenderH_(d); return; }   // dự phòng: js/76 chưa nạp → giao diện cũ
  wrap.innerHTML = uiReportFrame_({ id: 'H', barHtml: bar, bodyHtml: _srRenderH_(d) });   // nhiều mục có tiêu đề riêng → ô bodyHtml của khuôn
}
function renderSalesReportTabI_(wrap, subTabs) {
  // ═══ Báo cáo I — Chia data Renew (nguồn CSKH-Duyên) ═══
  // KH được chia = assignHistory.phones ∩ cskhData (có trong sheet cskh-duyen)
  // Metrics: # KH được chia, đã chăm, chốt đơn, DT; tỷ lệ theo CS / Phân loại / Tháng chia

  var sel = 'padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface)';
  var from = _srState.iDateFrom || '', to = _srState.iDateTo || '';
  var csF = _srState.iCs || '', csList = _srState.iCsList || [], teamF = _srState.iTeam || '';

  // ── Build renew phone set (SDT có trong cskhData) ──
  var renewPhones = new Set(typeof cskhData !== 'undefined' ? Object.keys(cskhData) : []);

  // ── Flatten assign history → chỉ lấy phones thuộc Renew ──
  var scope = _hScopeNames_();
  var groups = _hGroups_(), gIdx = _hGroupIndex_(groups);
  var teamNames = (teams||[]).map(function(t){ return t.name || '(chưa đặt tên)'; });

  var csMap = {}; // cs -> { total:Set, done:Set, chot:Set, revenue, g:[], contact, zalo:{}, kh:{}, months:{} }
  var monthSet = new Set();
  (typeof assignHistory !== 'undefined' ? assignHistory : []).forEach(function(e) {
    var d = _hEntryDate_(e.date); if (!d) return;
    if (from && d < from) return;
    if (to && d > to) return;
    var cs = e.csName || '(chưa rõ)';
    if (scope && scope.indexOf(cs) === -1) return;
    if (csF && cs !== csF) return;
    if (csList.length && csList.indexOf(cs) === -1) return;
    var tm = _teamOf(cs), tn = tm ? (tm.name || '(chưa đặt tên)') : 'Chưa có team';
    if (teamF && tn !== teamF) return;
    var mo = d.slice(0, 7); monthSet.add(mo);
    (e.phones || []).forEach(function(p) {
      if (!renewPhones.has(p)) return; // chỉ lấy KH Renew
      var r = csMap[cs] || (csMap[cs] = {
        cs: cs, team: tn, total: new Set(), done: new Set(), chot: new Set(),
        revenue: 0, g: groups.map(function(){ return 0; }), other: 0, none: 0,
        contact: {ok:0,kll:0,none:0}, zalo: {}, kh: {}, months: {}
      });
      r.total.add(p);
      r.months[mo] = (r.months[mo] || new Set()); r.months[mo].add(p);
      var c = (typeof careData !== 'undefined' && careData[p]) || {}, st = c.status || '';
      if ((e.donePhones || []).indexOf(p) !== -1) r.done.add(p);
      if (st === 'Chốt' || (c.khStatus || '') === 'Chốt') r.chot.add(p);
      r.revenue += (c.revenue || 0);
      if (!st) { r.none++; r.contact.none++; }
      else {
        var gi = gIdx[st];
        if (gi === undefined) { r.other++; r.contact.ok++; }
        else { r.g[gi]++; if (groups[gi].noContact) r.contact.kll++; else r.contact.ok++; }
      }
      var z = c.zalo || '(chưa rõ)'; r.zalo[z] = (r.zalo[z]||0)+1;
      var k = c.khStatus || _hAutoKh_(st) || '(chưa có)'; r.kh[k] = (r.kh[k]||0)+1;
    });
  });

  var rows = Object.values(csMap);
  rows.sort(function(a,b){ return b.total.size - a.total.size; });

  // ── KPI tổng ──
  var allRenewAssigned = new Set(), allDone = new Set(), allChot = new Set(), totalRev = 0;
  rows.forEach(function(r){
    r.total.forEach(function(p){ allRenewAssigned.add(p); });
    r.done.forEach(function(p){ allDone.add(p); });
    r.chot.forEach(function(p){ allChot.add(p); });
    totalRev += r.revenue;
  });
  var totalRenew = renewPhones.size;
  var totalAssigned = allRenewAssigned.size;
  var neverAssigned = Math.max(0, totalRenew - totalAssigned);
  var pctAssigned = totalRenew ? Math.round(totalAssigned/totalRenew*100) : 0;
  var pctDone = totalAssigned ? Math.round(allDone.size/totalAssigned*100) : 0;
  var pctChot = totalAssigned ? Math.round(allChot.size/totalAssigned*100) : 0;

  var maxBar = rows.length ? rows[0].total.size : 1;
  var months = Array.from(monthSet).sort();

  // ── Pivot: tier ──
  var tierMap = {}, tierKeys = ['VIP','Thân thiết','Tiềm năng','Chưa bán lại được'];
  allRenewAssigned.forEach(function(p){
    var c = (typeof allCustomers !== 'undefined' ? allCustomers : []).find(function(x){ return x.phone===p; });
    var t = (c&&c.tier)||'—';
    tierMap[t] = (tierMap[t]||{total:0,done:0,chot:0});
    tierMap[t].total++;
    if (allDone.has(p)) tierMap[t].done++;
    if (allChot.has(p)) tierMap[t].chot++;
  });

  // ── Filters UI ──
  var isAdminOrLeader = _srIsAdmin() || (currentUser && currentUser.role === 'leader');
  var allCSNames = Array.from(new Set((typeof assignHistory!=='undefined'?assignHistory:[]).map(function(h){return h.csName;}))).sort();
  var filtersHtml = _srBarHtml_();

  // ── KPI cards ──
  var kpiHtml = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(155px,1fr));gap:8px;margin-bottom:16px">';
  var kpis = [
    ['🗂️',totalRenew,'Tổng KH Renew','var(--text)',''],
    ['📤',totalAssigned,'Đã được chia','var(--blue)',pctAssigned+'% tổng Renew'],
    ['⬜',neverAssigned,'Chưa chia lần nào','var(--hint)',''],
    ['✅',allDone.size,'Đã chăm xong','var(--green)',pctDone+'% đã chia'],
    ['🎯',allChot.size,'Đã chốt','#059669',pctChot+'% đã chia'],
  ];
  kpis.forEach(function(k){
    kpiHtml += '<div style="background:var(--surface2);border:1px solid var(--border);border-radius:var(--rsm);padding:10px 12px">' +
      '<div style="font-size:20px;font-weight:800;color:'+k[3]+';line-height:1">'+fmt(k[1])+'</div>' +
      '<div style="font-size:10px;color:var(--muted);margin-top:3px">'+k[0]+' '+esc(k[2])+'</div>' +
      (k[4]?'<div style="font-size:9px;color:var(--hint);margin-top:1px">'+esc(k[4])+'</div>':'') +
      '</div>';
  });
  kpiHtml += '</div>';

  // ── Bar chart theo CS ──
  var barHtml = '<div style="background:var(--surface2);border:1px solid var(--border);border-radius:var(--rsm);padding:12px 14px;margin-bottom:14px">';
  barHtml += '<div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--hint);margin-bottom:12px">📊 KH Renew được chia & kết quả theo CS</div>';
  if (rows.length === 0) barHtml += '<div style="font-size:12px;color:var(--hint);padding:8px 0">Không có data</div>';
  rows.forEach(function(r){
    var tot=r.total.size, don=r.done.size, cho=r.chot.size;
    var pD=tot?Math.round(don/tot*100):0, pC=tot?Math.round(cho/tot*100):0;
    barHtml += '<div style="margin-bottom:11px">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:3px">' +
        '<span style="font-size:12px;font-weight:600">'+esc(r.cs)+'</span>' +
        '<span style="font-size:11px;color:var(--muted)">'+tot+' KH &nbsp;|&nbsp; <span style="color:var(--green)">✓'+don+' ('+pD+'%)</span> &nbsp;|&nbsp; <span style="color:#059669">🎯'+cho+' ('+pC+'%)</span></span>' +
      '</div>' +
      '<div style="position:relative;height:14px;background:var(--surface3);border-radius:4px;overflow:hidden">' +
        '<div style="position:absolute;top:0;left:0;height:100%;width:'+(tot/maxBar*100)+'%;background:#e0e7ff;border-radius:4px"></div>' +
        '<div style="position:absolute;top:0;left:0;height:100%;width:'+(tot?don/tot*100:0)+'%;background:var(--green-mid);opacity:.55;border-radius:4px"></div>' +
        '<div style="position:absolute;top:0;left:0;height:100%;width:'+(tot?cho/tot*100:0)+'%;background:#059669;border-radius:4px"></div>' +
      '</div>' +
      '<div style="display:flex;gap:10px;margin-top:2px;font-size:9px;color:var(--hint)"><span style="color:#818cf8">■ Tổng</span><span style="color:var(--green)">■ Đã xong</span><span style="color:#059669">■ Chốt</span></div>' +
    '</div>';
  });
  barHtml += '</div>';

  // ── Tỷ lệ theo Phân loại KH ──
  var tierHtml = '<div style="background:var(--surface2);border:1px solid var(--border);border-radius:var(--rsm);padding:12px 14px;margin-bottom:14px">';
  tierHtml += '<div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--hint);margin-bottom:10px">🏅 Phân tích theo Phân loại KH Renew</div>';
  tierHtml += '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px">';
  var tierColors = {VIP:'#7c3aed','Thân thiết':'#0891b2','Tiềm năng':'#059669','Chưa bán lại được':'var(--muted)'};
  (tierKeys.concat(Object.keys(tierMap).filter(function(t){ return tierKeys.indexOf(t)===-1; }))).forEach(function(t){
    var d = tierMap[t]; if (!d) return;
    var pD2 = d.total ? Math.round(d.done/d.total*100):0;
    var pC2 = d.total ? Math.round(d.chot/d.total*100):0;
    var pT = totalAssigned ? Math.round(d.total/totalAssigned*100):0;
    tierHtml += '<div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--rsm);padding:10px 12px">' +
      '<div style="font-size:11px;font-weight:700;color:'+(tierColors[t]||'var(--text)')+';margin-bottom:6px">'+esc(t)+'</div>' +
      '<div style="font-size:18px;font-weight:800;line-height:1">'+fmt(d.total)+'</div>' +
      '<div style="font-size:10px;color:var(--muted);margin-top:2px">'+pT+'% tổng đã chia</div>' +
      '<div style="margin-top:6px;height:4px;background:var(--surface3);border-radius:2px;overflow:hidden"><div style="height:100%;width:'+pD2+'%;background:var(--green)"></div></div>' +
      '<div style="font-size:9px;color:var(--hint);margin-top:2px">Đã xong: '+d.done+' ('+pD2+'%) &nbsp;|&nbsp; Chốt: '+d.chot+' ('+pC2+'%)</div>' +
    '</div>';
  });
  tierHtml += '</div></div>';

  // ── Bảng chi tiết theo CS × Tháng ──
  var tableHtml = '<div style="background:var(--surface2);border:1px solid var(--border);border-radius:var(--rsm);padding:12px 14px;margin-bottom:14px">';
  tableHtml += '<div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--hint);margin-bottom:10px">📋 Chi tiết CS × Tháng chia</div>';
  tableHtml += '<div style="overflow-x:auto"><table class="dash-table"><thead><tr><th>CS</th><th>Team</th>';
  months.forEach(function(m){ tableHtml += '<th style="text-align:right">'+esc(m)+'</th>'; });
  tableHtml += '<th style="text-align:right">Tổng KH</th><th style="text-align:right">Đã xong</th><th style="text-align:right">Chốt</th><th style="text-align:right">% Xong</th><th style="text-align:right">% Chốt</th></tr></thead><tbody>';
  rows.forEach(function(r, ri){
    var tot=r.total.size, don=r.done.size, cho=r.chot.size;
    tableHtml += '<tr style="border-bottom:1px solid var(--border);'+(ri%2===1?'background:var(--surface2)':'background:var(--surface)')+'">' +
      '<td style="font-weight:500;white-space:nowrap">'+esc(r.cs)+'</td>' +
      '<td style="font-size:11px;color:var(--muted)">'+esc(r.team)+'</td>';
    months.forEach(function(m){
      var n = r.months[m] ? r.months[m].size : 0;
      tableHtml += '<td style="text-align:right">'+(n?fmt(n):'<span style="color:var(--hint)">—</span>')+'</td>';
    });
    tableHtml += '<td style="text-align:right;font-weight:700">'+fmt(tot)+'</td>' +
      '<td style="text-align:right;color:var(--green)">'+fmt(don)+'</td>' +
      '<td style="text-align:right;color:#059669">'+fmt(cho)+'</td>' +
      '<td style="text-align:right">'+(tot?Math.round(don/tot*100):0)+'%</td>' +
      '<td style="text-align:right">'+(tot?Math.round(cho/tot*100):0)+'%</td>' +
    '</tr>';
  });
  // Tổng footer
  tableHtml += '<tr style="font-weight:700;border-top:2px solid var(--border-md);background:var(--surface3)"><td colspan="2">Tổng cộng</td>';
  months.forEach(function(m){
    var n = 0; rows.forEach(function(r){ n += r.months[m] ? r.months[m].size : 0; });
    tableHtml += '<td style="text-align:right">'+fmt(n)+'</td>';
  });
  tableHtml += '<td style="text-align:right;color:var(--green)">'+fmt(totalAssigned)+'</td>' +
    '<td style="text-align:right;color:var(--green)">'+fmt(allDone.size)+'</td>' +
    '<td style="text-align:right;color:#059669">'+fmt(allChot.size)+'</td>' +
    '<td style="text-align:right">'+(totalAssigned?Math.round(allDone.size/totalAssigned*100):0)+'%</td>' +
    '<td style="text-align:right">'+(totalAssigned?Math.round(allChot.size/totalAssigned*100):0)+'%</td>' +
  '</tr></tbody></table></div></div>';

  if (typeof uiReportFrame_ !== 'function'){ wrap.innerHTML = filtersHtml + kpiHtml + barHtml + tierHtml + tableHtml; return; }   // dự phòng: js/76 chưa nạp → giao diện cũ
  // nhiều khối có tiêu đề riêng (KPI, biểu đồ thanh, theo phân loại, bảng CS × tháng) → ô bodyHtml của khuôn; HTML từng khối GIỮ NGUYÊN
  wrap.innerHTML = uiReportFrame_({ id: 'I', barHtml: filtersHtml, bodyHtml: kpiHtml + barHtml + tierHtml + tableHtml });
}

function exportRenewReport_() {
  // Export CSV báo cáo I
  var from = _srState.iDateFrom||'', to = _srState.iDateTo||'', csF = _srState.iCs||'', csList = _srState.iCsList||[], teamF = _srState.iTeam||'';
  var renewPhones = new Set(typeof cskhData!=='undefined' ? Object.keys(cskhData) : []);
  var scope = _hScopeNames_(), groups = _hGroups_(), gIdx = _hGroupIndex_(groups);
  var csMap = {};
  (typeof assignHistory!=='undefined'?assignHistory:[]).forEach(function(e){
    var d=_hEntryDate_(e.date); if(!d) return;
    if(from&&d<from) return; if(to&&d>to) return;
    var cs=e.csName||'(chưa rõ)';
    if(scope&&scope.indexOf(cs)===-1) return;
    if(csF&&cs!==csF) return;
    if(csList.length&&csList.indexOf(cs)===-1) return;
    var tm=_teamOf(cs), tn=tm?(tm.name||'(chưa đặt tên)'):'Chưa có team';
    if(teamF&&tn!==teamF) return;
    (e.phones||[]).forEach(function(p){
      if(!renewPhones.has(p)) return;
      var r=csMap[cs]||(csMap[cs]={cs:cs,team:tn,total:new Set(),done:new Set(),chot:new Set()});
      r.total.add(p);
      if((e.donePhones||[]).indexOf(p)!==-1) r.done.add(p);
      var c=(typeof careData!=='undefined'&&careData[p])||{};
      if(c.status==='Chốt'||(c.khStatus||'')==='Chốt') r.chot.add(p);
    });
  });
  var q=function(v){ return '"'+String(v==null?'':v).replace(/"/g,'""')+'"'; };
  var head=['CS','Team','Tổng KH Renew','Đã xong','Chốt','% Đã xong','% Chốt'];
  var lines=[head.map(q).join(',')];
  Object.values(csMap).forEach(function(r){
    var tot=r.total.size,don=r.done.size,cho=r.chot.size;
    lines.push([r.cs,r.team,tot,don,cho,tot?Math.round(don/tot*100)+'%':'0%',tot?Math.round(cho/tot*100)+'%':'0%'].map(q).join(','));
  });
  var blob=new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'});
  var a=document.createElement('a'); a.href=URL.createObjectURL(blob);
  a.download='renew-report_'+(from||'')+'_'+(to||'')+'.csv';
  document.body.appendChild(a); a.click(); setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},500);
}

function _hExportCsv_(){
  var d = _hBuild_(), g = d.groups, q = function(v){ return '"' + String(v==null?'':v).replace(/"/g,'""') + '"'; };
  var head = ['Team','Ngày','Tên CS','Data được chia','Chốt','Phân vân','Kết nối','Zalo phản hồi','Số đơn chốt','Doanh thu','Tỷ lệ chăm sóc','Tỷ lệ chốt','Tỷ lệ Zalo','TB/đơn','Tỷ lệ kết nối'];
  var lines = [head.map(q).join(',')];
  d.rows.forEach(function(r){
    var m = _hMetrics_(r, g);
    lines.push([r.team, r.date, r.cs, r.total, m.chot, m.pv, m.conn, m.zRep, r.orders, r.revenue, _hPct_(m.rCare), _hPct_(m.rClose), _hPct_(m.rZalo), m.avg == null ? '' : m.avg, _hPct_(m.rConn)].map(q).join(','));
  });
  var blob = new Blob(['﻿' + lines.join('\r\n')], { type:'text/csv;charset=utf-8' });
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'bao-cao-chia-data_' + (_srState.hDateFrom||'') + '_' + (_srState.hDateTo||'') + '.csv';
  document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
// Modal admin: gán Trạng thái KH cho từng nhóm Tình trạng CS (để trống = tự khớp theo tên)
function openHKhMapModal_(){
  var groups = _hGroups_();
  var old = document.getElementById('h-khmap-modal'); if (old) old.remove();
  var m = document.createElement('div'); m.id = 'h-khmap-modal';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:9999;display:flex;align-items:center;justify-content:center';
  m.innerHTML = '<div style="background:var(--surface);border-radius:10px;padding:18px;max-width:520px;width:92%;max-height:calc(var(--vh,1vh)*86);overflow:auto">'+
    '<div style="font-weight:700;margin-bottom:6px">⚙ Trạng thái KH tự nhảy theo Tình trạng CS</div>'+
    '<div class="guide-text" style="font-size:12px;color:var(--muted);margin-bottom:12px">Chọn Trạng thái KH sẽ tự điền khi CS chọn Tình trạng CS thuộc nhóm đó. Để "— Chọn —" = tự khớp theo tên (VD: Chốt → Chốt). CS vẫn tự đổi tay được.</div>'+
    groups.map(function(g, i){
      return '<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><div style="flex:1;font-size:13px">'+esc(g.label)+'</div>'+
        '<select data-glabel="'+esc(g.label)+'" class="form-select" style="flex:1">'+_buildCustStatusOptions(_hKhMapOverride[g.label]||'')+'</select></div>';
    }).join('')+
    '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn sm" onclick="document.getElementById(\'h-khmap-modal\').remove()">Đóng</button>'+
    '<button class="btn primary sm" onclick="saveHKhMap_()">Lưu</button></div></div>';
  document.body.appendChild(m);
}
async function saveHKhMap_(){
  var o = {};
  document.querySelectorAll('#h-khmap-modal select[data-glabel]').forEach(function(s){ if (s.value) o[s.dataset.glabel] = s.value; });
  _hKhMapOverride = o; saveLS('ome_cs_kh_map', o);
  var mm = document.getElementById('h-khmap-modal'); if (mm) mm.remove();
  if (gsUrl){
    try { await fetch(gsUrl, { method:'POST', body: JSON.stringify({ action:'setSetting', key:'csKhMap', value: JSON.stringify(o) }) }); toast('✓ Đã lưu và đồng bộ'); }
    catch(e){ toast('✓ Đã lưu trên máy — chưa đồng bộ GSheets: ' + e.message); }
  } else toast('✓ Đã lưu (local)');
  if (_srState.sub === 'H') renderSalesReportTab();
}
async function _hSyncKhMap_(){
  if (!gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=csKhMap', { redirect:'follow' });
    var d = await r.json();
    if (d && d.value){ var o = JSON.parse(d.value); if (o && typeof o === 'object'){ _hKhMapOverride = o; saveLS('ome_cs_kh_map', o); } }
  } catch(e) {}
}
function _srRenderCTable(rows, entType, search, searchKey){
  var filtered = rows.filter(function(r){ return !search || r.name.toLowerCase().indexOf(search.toLowerCase())!==-1; });
  var html = '<table class="dash-table"><thead><tr>'+
    '<th>'+(entType==='sale'?'Nhân viên (Sale)':'Kênh bán')+'</th>'+
    '<th style="text-align:right">KPI kỳ trước</th><th style="text-align:right">Kết quả kỳ trước</th><th style="text-align:right">%HT KPI kỳ trước</th>'+
    '<th style="text-align:right">KPI kỳ này</th><th style="text-align:right">Kết quả kỳ này</th><th style="text-align:right">%HT KPI kỳ này</th>'+
    '<th style="text-align:right">% Tăng trưởng</th></tr></thead><tbody>';
  filtered.forEach(function(r, i){
    var rowId = entType+'_'+i;
    var expanded = _srState.cExpandedRow === rowId;
    html += '<tr style="cursor:pointer" onclick="_srToggleCRow(\''+rowId+'\')" title="Bấm để xem chi tiết đơn">'+
      '<td>'+(expanded?'▾ ':'▸ ')+esc(r.name)+'</td>'+
      '<td style="text-align:right">'+(r.kpiPrev?_srMoney(r.kpiPrev):'—')+'</td>'+
      '<td style="text-align:right">'+_srMoney(r.resultPrev)+'</td>'+
      '<td style="text-align:right">'+_srPctStr(r.pctKpiPrev)+'</td>'+
      '<td style="text-align:right">'+(r.kpiCur?_srMoney(r.kpiCur):'—')+'</td>'+
      '<td style="text-align:right">'+_srMoney(r.resultCur)+'</td>'+
      '<td style="text-align:right">'+_srPctStr(r.pctKpiCur)+'</td>'+
      '<td style="text-align:right">'+_srGrowthStr(r.growthPct)+'</td>'+
      '</tr>';
    if (expanded){
      var d = _srState.dataC;
      var ordCur = (d.ordersCur||[]).filter(function(o){ return entType==='sale' ? splitSaleNames_(o.saleBan).indexOf(r.name)!==-1 || (r.name==='(chưa gán sale)' && !splitSaleNames_(o.saleBan).length) : (o.kenhBan||'(chưa có kênh)')===r.name; });
      var ordPrev = (d.ordersPrev||[]).filter(function(o){ return entType==='sale' ? splitSaleNames_(o.saleBan).indexOf(r.name)!==-1 || (r.name==='(chưa gán sale)' && !splitSaleNames_(o.saleBan).length) : (o.kenhBan||'(chưa có kênh)')===r.name; });
      html += '<tr><td colspan="8" style="background:var(--surface2);padding:10px">'+
        '<div style="font-weight:600;font-size:11px;margin-bottom:4px">Đơn kỳ này ('+ordCur.length+')</div>'+
        _srMiniOrderTable(ordCur)+
        '<div style="font-weight:600;font-size:11px;margin:8px 0 4px">Đơn kỳ trước ('+ordPrev.length+')</div>'+
        _srMiniOrderTable(ordPrev)+
        '</td></tr>';
    }
  });
  if (!filtered.length) html += '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:14px">Không có dữ liệu</td></tr>';
  else {
    // Tong tien cong don binh thuong; % thi phai tinh lai theo TY LE TONG (khong duoc cong don
    // cac % rieng le voi nhau), vi khong co y nghia thong ke — VD 2 sale dat 50% va 200% KPI thi
    // "tong %" khong phai 250%, ma phai la tong ket qua chia tong KPI cua ca 2.
    var sumKpiPrev=0, sumResultPrev=0, sumKpiCur=0, sumResultCur=0;
    filtered.forEach(function(r){
      sumKpiPrev += Number(r.kpiPrev)||0; sumResultPrev += Number(r.resultPrev)||0;
      sumKpiCur += Number(r.kpiCur)||0; sumResultCur += Number(r.resultCur)||0;
    });
    var pctPrevTot = sumKpiPrev ? (sumResultPrev/sumKpiPrev*100) : null;
    var pctCurTot = sumKpiCur ? (sumResultCur/sumKpiCur*100) : null;
    var growthTot = sumResultPrev ? ((sumResultCur-sumResultPrev)/sumResultPrev*100) : null;
    html += _srTotalRowHtml_(['Tổng',
      sumKpiPrev?_srMoney(sumKpiPrev):'—', _srMoney(sumResultPrev), _srPctStr(pctPrevTot),
      sumKpiCur?_srMoney(sumKpiCur):'—', _srMoney(sumResultCur), _srPctStr(pctCurTot),
      _srGrowthStr(growthTot)]);
  }
  html += '</tbody></table>';
  return html;
}
function splitSaleNames_(s){ return (s||'').split(',').map(function(x){return x.trim();}).filter(function(x){ return x && !isNumTagSale_(x); }); }
function _srMiniOrderTable(orders){
  if (!orders.length) return '<div style="color:var(--muted);font-size:11px">Không có đơn</div>';
  var html = '<table class="dash-table" style="font-size:11px"><thead><tr><th>Ngày tạo</th><th>Kênh</th><th>Sale</th><th style="text-align:right">Giá trị</th></tr></thead><tbody>';
  var miniCap_ = 300; // đơn của 1 bucket hiếm khi vượt; vượt thì báo thay vì vẽ hết
  orders.slice(0, miniCap_).forEach(function(o){
    html += '<tr><td>'+esc(String(o.ngayTao))+'</td><td>'+esc(o.kenhBan)+'</td><td>'+esc(o.saleBan)+'</td><td style="text-align:right">'+_srMoney(o.giaTriDon)+'</td></tr>';
  });
  if (orders.length > miniCap_) html += '<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:8px">… còn '+(orders.length-miniCap_)+' đơn nữa (chỉ hiện '+miniCap_+' đơn đầu)</td></tr>';
  html += '</tbody></table>';
  return html;
}
function _srToggleCRow(rowId){
  _srState.cExpandedRow = (_srState.cExpandedRow === rowId) ? '' : rowId;
  renderSalesReportTab();
}

function _srRenderC(d){
  if (!d) return _srNoDataHtml_();
  var p = d.period || {};
  var cCur = (d.byEmployee||[]).reduce(function(s,r){return s+(r.resultCur||0);},0);
  var cPrev = (d.byEmployee||[]).reduce(function(s,r){return s+(r.resultPrev||0);},0);
  var cGrowth = cPrev>0 ? Math.round((cCur-cPrev)/cPrev*1000)/10 : (cCur>0?null:0);
  var cGrowColor = cGrowth===null ? 'var(--muted)' : (cGrowth>=0 ? '#16a34a' : '#dc2626');
  var html = '<div class="kpi-grid" style="margin-bottom:14px">'+
    '<div class="kpi-card" style="border:1.5px solid #16a34a"><div class="kpi-val" style="color:#16a34a">'+_srMoney(cCur)+'</div><div class="kpi-label"><b>Doanh thu kỳ này</b> ('+esc(p.curLabel||'')+')</div></div>'+
    '<div class="kpi-card"><div class="kpi-val">'+_srMoney(cPrev)+'</div><div class="kpi-label">Doanh thu kỳ trước ('+esc(p.prevLabel||'')+')</div></div>'+
    '<div class="kpi-card" style="border:1.5px solid '+cGrowColor+'"><div class="kpi-val" style="color:'+cGrowColor+'">'+(cGrowth===null?'—':(cGrowth>=0?'+':'')+cGrowth+'%')+'</div><div class="kpi-label">Tăng trưởng so kỳ trước</div></div>'+
  '</div>';
  html += '<div style="display:flex;gap:16px;margin-bottom:14px;font-size:12px">'+
    '<div><span style="color:var(--muted)">Kỳ này:</span> <b>'+esc(p.curLabel||'')+'</b></div>'+
    '<div><span style="color:var(--muted)">Kỳ trước:</span> <b>'+esc(p.prevLabel||'')+'</b></div>'+
    (p.curKey ? '' : '<div style="color:var(--hint)">(Kỳ tùy chỉnh — không tra được KPI, chỉ tab Tuần/Tháng/Quý mới có KPI)</div>')+
    '</div>';

  html += '<div class="dash-section-title">Theo Nhân viên (Sale bán) <span style="font-weight:400;color:var(--muted);font-size:11px">'+
    (_srState.byCreator ? '(tính trọn vẹn cho người tạo đơn — không chia đều)' : '(tiền chia đều cho số sale/đơn khi đơn có nhiều sale)')+
    '</span>'+_srViewToggleHtml('cEmpView')+'</div>';
  html += '<input type="text" placeholder="🔍 Tìm nhanh theo tên..." value="'+esc(_srState.cEmpSearch)+'" oninput="_srState.cEmpSearch=this.value;renderSalesReportTab()" style="padding:4px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface);font-size:12px;width:220px;margin-bottom:6px">';
  if (_srState.cEmpView === 'table'){
    html += _srRenderCTable(d.byEmployee||[], 'sale', _srState.cEmpSearch);
  } else {
    var empRowsChart = (d.byEmployee||[]).filter(function(r){ return !_srState.cEmpSearch || r.name.toLowerCase().indexOf(_srState.cEmpSearch.toLowerCase())!==-1; });
    html += '<div style="font-size:11px;color:var(--hint);margin-bottom:4px">Vẽ theo "Kết quả kỳ này"</div>';
    html += _srChartSvg(empRowsChart, 'name', 'resultCur', _srState.cEmpView, true);
  }

  if (_srIsAdmin()){
    html += '<div class="dash-section-title">Theo Kênh bán'+_srViewToggleHtml('cKenhView')+'</div>';
    html += '<input type="text" placeholder="🔍 Tìm nhanh theo tên kênh..." value="'+esc(_srState.cKenhSearch)+'" oninput="_srState.cKenhSearch=this.value;renderSalesReportTab()" style="padding:4px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface);font-size:12px;width:220px;margin-bottom:6px">';
    if (_srState.cKenhView === 'table'){
      html += _srRenderCTable(d.byKenh||[], 'kenh', _srState.cKenhSearch);
    } else {
      var kenhRowsChart = (d.byKenh||[]).filter(function(r){ return !_srState.cKenhSearch || r.name.toLowerCase().indexOf(_srState.cKenhSearch.toLowerCase())!==-1; });
      html += '<div style="font-size:11px;color:var(--hint);margin-bottom:4px">Vẽ theo "Kết quả kỳ này"</div>';
      html += _srChartSvg(kenhRowsChart, 'name', 'resultCur', _srState.cKenhView, true);
    }
  }

  html += '<div class="guide-text" style="font-size:11px;color:var(--hint);margin-top:8px">Chỉ tiêu KPI lấy từ tab "'+esc('KPI_ChiTieu')+'" trong Google Sheet CRM — tự vào Sheet điền/sửa số. Bấm vào 1 dòng để xem chi tiết đơn của kỳ này/kỳ trước.</div>';
  return html;
}

function exportSalesReportC(){
  var d = _srState.dataC;
  if (!d){ alert('Chưa có dữ liệu để xuất — bấm "Lọc" trước.'); return; }
  var p = d.period || {};
  var fDescC = [];
  fDescC.push('Lọc theo: ' + (_srState.cDateField==='thoiGianHT'?'Thời gian hoàn thành':'Ngày tạo'));
  if ((_srState.cSale||[]).length) fDescC.push('Sale: ' + _srState.cSale.join(', '));
  if ((_srState.cKenh||[]).length) fDescC.push('Kênh bán: ' + _srState.cKenh.join(', '));
  if (_srState.byCreator) fDescC.push('Tính theo người tạo đơn (không chia đều theo sale)');
  var summary = [['Kỳ này', p.curLabel], ['Kỳ trước', p.prevLabel], ['Bộ lọc', fDescC.join(' | ')]];
  var empRows = [['Nhân viên','KPI kỳ trước','Kết quả kỳ trước','%HT KPI kỳ trước','KPI kỳ này','Kết quả kỳ này','%HT KPI kỳ này','% Tăng trưởng']];
  (d.byEmployee||[]).forEach(function(r){
    empRows.push([r.name, r.kpiPrev, r.resultPrev, r.pctKpiPrev, r.kpiCur, r.resultCur, r.pctKpiCur, r.growthPct]);
  });
  var kenhRows = [['Kênh bán','KPI kỳ trước','Kết quả kỳ trước','%HT KPI kỳ trước','KPI kỳ này','Kết quả kỳ này','%HT KPI kỳ này','% Tăng trưởng']];
  (d.byKenh||[]).forEach(function(r){
    kenhRows.push([r.name, r.kpiPrev, r.resultPrev, r.pctKpiPrev, r.kpiCur, r.resultCur, r.pctKpiCur, r.growthPct]);
  });
  var wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), 'Kỳ so sánh');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(empRows), 'Theo Nhân viên');
  if (_srIsAdmin()) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(kenhRows), 'Theo Kênh bán');
  XLSX.writeFile(wb, `BaoCaoDoanhSo_C_${_ymd(new Date())}.xlsx`);
}

function _srbBuildData(key){
  var cfg = _SRB_COMBO_CFG[key];
  var raw = cfg.getOptions ? cfg.getOptions() : (_srState[cfg.optKey]||[]);
  _srbComboData[key] = (raw||[]).map(function(v){ return {value:v, label:v}; });
}
function srbComboRender(key, filter){
  var cfg = _SRB_COMBO_CFG[key];
  var list = document.getElementById(cfg.id+'-list');
  if (!list) return;
  if (!_srbComboData[key]) _srbBuildData(key);
  var q = _foldVi(filter||'');
  var sel = _srState[cfg.stateKey] || [];
  var items = q ? _srbComboData[key].filter(function(it){ return _foldVi(it.label).indexOf(q)!==-1; }) : _srbComboData[key];
  if (!items.length){ list.innerHTML = '<div class="cs-combo-empty">Không tìm thấy</div>'; _srbComboIdx[key]=-1; return; }
  list.innerHTML = items.map(function(it){
    var checked = sel.indexOf(it.value)!==-1;
    return '<div class="cs-combo-opt '+(checked?'is-sel':'')+'" data-v="'+esc(it.value)+'" onmousedown="srbComboToggleItem(\''+key+'\', event, this.getAttribute(\'data-v\'))">'+
      '<span>'+(checked?'☑':'☐')+' '+esc(it.label)+'</span></div>';
  }).join('');
  _srbComboIdx[key] = -1;
}
function srbRenderChips(key){
  var cfg = _SRB_COMBO_CFG[key];
  var wrap = document.getElementById(cfg.id+'-chips');
  if (!wrap) return;
  var sel = _srState[cfg.stateKey] || [];
  wrap.innerHTML = sel.map(function(name){
    return '<span style="display:inline-flex;align-items:center;gap:3px;background:var(--green-bg);color:var(--green);border-radius:10px;padding:2px 6px 2px 8px;font-size:10.5px;white-space:nowrap" data-name="'+esc(name)+'">'+
      esc(name)+'<span style="cursor:pointer;font-weight:700" onclick="srbComboRemove(\''+key+'\', this.parentNode.dataset.name)">✕</span></span>';
  }).join('');
  var lbl = document.getElementById(cfg.id+'-label-count');
  if (lbl) lbl.textContent = sel.length ? ' ('+sel.length+' đã chọn)' : '';
  var clr = document.getElementById(cfg.id+'-clear');
  if (clr) clr.style.display = sel.length ? '' : 'none';
}
function srbComboOpen(key){
  _srbBuildData(key);
  var cfg = _SRB_COMBO_CFG[key];
  var ci = document.getElementById(cfg.id+'-input');
  srbComboRender(key, ci ? ci.value : '');
  var l = document.getElementById(cfg.id+'-list'); if (l) l.classList.add('open');
}
function srbComboClose(key){ var cfg=_SRB_COMBO_CFG[key]; var l=document.getElementById(cfg.id+'-list'); if(l) l.classList.remove('open'); }
function srbComboToggle(key, e){
  if (e) e.stopPropagation();
  var cfg = _SRB_COMBO_CFG[key];
  var l = document.getElementById(cfg.id+'-list'); if (!l) return;
  if (l.classList.contains('open')) srbComboClose(key);
  else { var ci=document.getElementById(cfg.id+'-input'); if(ci) ci.focus(); srbComboOpen(key); }
}
function srbComboFilter(key, v){ srbComboRender(key, v); var cfg=_SRB_COMBO_CFG[key]; var l=document.getElementById(cfg.id+'-list'); if(l) l.classList.add('open'); }
function srbComboToggleItem(key, e, value){
  if (e && e.preventDefault) e.preventDefault();
  var cfg = _SRB_COMBO_CFG[key];
  var arr = (_srState[cfg.stateKey]||[]).slice();
  var idx = arr.indexOf(value);
  if (idx!==-1) arr.splice(idx,1); else arr.push(value);
  _srState[cfg.stateKey] = arr;
  if (_srTeamFieldToSaleField_[cfg.stateKey]){ _srSyncTeamToSale_(cfg.stateKey); renderSalesReportTab(); return; }
  var ci = document.getElementById(cfg.id+'-input');
  srbComboRender(key, ci?ci.value:'');
  srbRenderChips(key);
}
function srbComboRemove(key, value){
  var cfg = _SRB_COMBO_CFG[key];
  _srState[cfg.stateKey] = (_srState[cfg.stateKey]||[]).filter(function(v){ return v!==value; });
  if (_srTeamFieldToSaleField_[cfg.stateKey]){ _srSyncTeamToSale_(cfg.stateKey); renderSalesReportTab(); return; }
  srbRenderChips(key);
  var l = document.getElementById(cfg.id+'-list');
  if (l && l.classList.contains('open')){ var ci=document.getElementById(cfg.id+'-input'); srbComboRender(key, ci?ci.value:''); }
}
function srbComboClear(key, e){
  if (e) e.stopPropagation();
  var cfg = _SRB_COMBO_CFG[key];
  _srState[cfg.stateKey] = [];
  if (_srTeamFieldToSaleField_[cfg.stateKey]){ _srSyncTeamToSale_(cfg.stateKey); renderSalesReportTab(); return; }
  var ci = document.getElementById(cfg.id+'-input'); if (ci) ci.value = '';
  srbRenderChips(key);
  var l = document.getElementById(cfg.id+'-list');
  if (l && l.classList.contains('open')) srbComboRender(key, '');
}
function srbComboKey(key, e){
  var cfg = _SRB_COMBO_CFG[key];
  var list = document.getElementById(cfg.id+'-list');
  if (!list || !list.classList.contains('open')){ if (e.key==='ArrowDown') srbComboOpen(key); return; }
  var opts = [...list.querySelectorAll('.cs-combo-opt')];
  if (!opts.length) return;
  if (e.key==='ArrowDown'){ e.preventDefault(); _srbComboIdx[key] = Math.min((_srbComboIdx[key]==null?-1:_srbComboIdx[key])+1, opts.length-1); }
  else if (e.key==='ArrowUp'){ e.preventDefault(); _srbComboIdx[key] = Math.max((_srbComboIdx[key]==null?-1:_srbComboIdx[key])-1, 0); }
  else if (e.key==='Enter'){
    e.preventDefault();
    var idx = _srbComboIdx[key];
    var pick = (idx>=0 && opts[idx]) ? opts[idx] : (opts.length===1 ? opts[0] : null);
    if (pick) srbComboToggleItem(key, e, pick.getAttribute('data-v'));
    return;
  } else if (e.key==='Escape'){ srbComboClose(key); return; }
  else { return; }
  opts.forEach(function(o,i){ o.classList.toggle('active', i===_srbComboIdx[key]); });
  if (_srbComboIdx[key]>=0 && opts[_srbComboIdx[key]]) opts[_srbComboIdx[key]].scrollIntoView({block:'nearest'});
}
function _srbComboHTML(key){
  var cfg = _SRB_COMBO_CFG[key];
  var sel = _srState[cfg.stateKey] || [];
  var lbl = cfg.getLabel ? cfg.getLabel() : cfg.label;
  return '<div class="cs-filter-wrap" style="margin-bottom:0"><div class="cs-filter-label">'+esc(lbl)+'<span id="'+cfg.id+'-label-count" style="color:var(--green)">'+(sel.length?' ('+sel.length+' đã chọn)':'')+'</span></div>'+
    '<div class="cs-combo" id="'+cfg.id+'" style="width:170px">'+
    '<input type="text" id="'+cfg.id+'-input" class="cs-combo-input" placeholder="'+esc(cfg.placeholder)+'" autocomplete="off" '+
    'oninput="srbComboFilter(\''+key+'\', this.value)" onfocus="srbComboOpen(\''+key+'\')" onkeydown="srbComboKey(\''+key+'\', event)">'+
    '<button type="button" class="cs-combo-clear" id="'+cfg.id+'-clear" onclick="srbComboClear(\''+key+'\', event)" style="display:'+(sel.length?'':'none')+'">✕</button>'+
    '<span class="cs-combo-caret" onclick="srbComboToggle(\''+key+'\', event)">▾</span>'+
    '<div class="cs-combo-list" id="'+cfg.id+'-list"></div>'+
    '</div>'+
    '<div id="'+cfg.id+'-chips" style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;max-width:200px">'+
    sel.map(function(name){
      return '<span style="display:inline-flex;align-items:center;gap:3px;background:var(--green-bg);color:var(--green);border-radius:10px;padding:2px 6px 2px 8px;font-size:10.5px;white-space:nowrap" data-name="'+esc(name)+'">'+
        esc(name)+'<span style="cursor:pointer;font-weight:700" onclick="srbComboRemove(\''+key+'\', this.parentNode.dataset.name)">✕</span></span>';
    }).join('') +
    '</div></div>';
}

// ═══════════════════════════════════════════════════════════════════════════
//  MENU LỌC DUY NHẤT cho Báo cáo B (thay 9 ô lọc rời: Sale/Team/Nguồn đơn/Marketer/Sản phẩm/
//  Tình trạng CS/Trạng thái KH/Kết bạn Zalo/Nick Zalo). Bấm nút "🔎 Bộ lọc" → chọn MỤC → chọn
//  MỤC CON (tick nhiều) → với Tình trạng CS / Trạng thái KH (dạng cây) mở tiếp NHÓM → mục con.
//  KHÔNG đổi state key cũ (bSale, bTeam, bNguon, bMarketer, bCareStatus, bKhStatus, bZaloStatus,
//  bSanPham, bNickZalo) nên _srLoad / xuất Excel / phân quyền giữ nguyên.
// ═══════════════════════════════════════════════════════════════════════════
var _srbMenu = { open:false, cat:null, q:'', exp:{} };

// ── Cấu hình từng báo cáo: ngày, các mục lọc trong menu, tác vụ, phần phụ ──
function _srbSaleOpts_(){ return (_srState.sub === 'B' || _srState.sub === 'E' || _srState.sub === 'F' || _srState.sub === 'G' || _srState.sub === 'BD' || _srState.sub === 'L') ? (_srState.saleBOptions || []) : (_srState.saleOptions || []); }
// Sale Online/Van phong duoc chon them ten nhom Quay + phong CSKH o bo loc Sale (viewNames tu may chu; xem _srViewNames o js/10). false neu khong co.
function _srbHasViewScope_(){ return typeof _srViewNames === 'function' && !_srIsAdmin() && _srViewNames().length > 0; }
function _srbIsLeaderScope_(){ return !_srIsAdmin() && currentUser && currentUser.role === 'leader' && (_srState.leaderTeamOptions || []).length > 0; }
function _srbMenuCats_(){
  var cfg = _SRB_COMBO_CFG, cats = [], sub = (_srState.sub === 'BD') ? 'G' : _srState.sub;
  if (sub === 'K') return cats;   // K = Chốt tháng: CHỈ chọn tháng (posMonthK), không có bộ lọc Sale/Team/Nguồn... (3263f71 bỏ ánh xạ K→G nên K rơi vào menu mặc định 9 mục vô tác dụng)
  function flat(key, label, icon, ph, stateKey, optFn){
    cats.push({ key:key, label:label, icon:icon, type:'flat', stateKey:stateKey, ph:ph, opts:optFn });
  }
  function flatB(key, label, icon, ph){
    var c = cfg[key];
    flat(key, label, icon, ph, c.stateKey, function(){ return (c.getOptions ? c.getOptions() : (_srState[c.optKey]||[])) || []; });
  }
  function text(key, label, icon, stateKey, ph, hint){ cats.push({ key:key, label:label, icon:icon, type:'text', stateKey:stateKey, ph:ph, hint:hint }); }
  function radio(key, label, icon, stateKey, def, options, render){ cats.push({ key:key, label:label, icon:icon, type:'radio', stateKey:stateKey, def:def, options:options, render:render }); }
  var HINT_SP = 'Nhiều sản phẩm cách nhau bằng dấu phẩy';
  var HINT_CREATOR = 'Bật: mỗi đơn tính toàn bộ kết quả cho người tạo đơn (không chia đều cho các sale đứng tên).';
  // Sale / Team theo quyền: admin = tất cả; leader (E/F/G) = tên trong team mình
  function saleTeam(saleKey, teamKey, saleOpt){
    if (_srIsAdmin()){
      flat('sale', saleKey.label || 'Sale', '👤', 'Tìm sale...', saleKey.state, saleOpt);
      if (teamKey) flat('team', 'Team', '👥', 'Tìm team...', teamKey, function(){ return _srState.teamOptions || []; });
    } else if (_srbHasViewScope_()){
      // Sale Online/Van phong: chon them ten nhom Quay + phong CSKH (2026-10-29); mac dinh van la ten minh/team
      flat('sale', 'Tên (của bạn + Quầy/CSKH)', '👤', 'Tìm tên...', saleKey.state, function(){ return _srState.viewScopeOptions || []; });
    } else if (_srbIsLeaderScope_() && saleKey.leader){
      flat('sale', 'Tên (team của bạn)', '👤', 'Tìm tên trong team...', saleKey.state, function(){ return _srState.leaderTeamOptions || []; });
    }
  }
  if (sub === 'A'){
    saleTeam({state:'sale'}, 'team', function(){ return _srState.saleOptions || []; });
    flat('kenh', 'Kênh', '🛒', 'Tìm kênh...', 'kenh', function(){ return _srState.kenhOptions || []; });
    text('aSanPham', 'Sản phẩm', '💍', 'aSanPham', 'vd: tỳ hưu, nhẫn 10k', HINT_SP);
    radio('dateField', 'Tính theo ngày', '📅', 'dateField', 'ngayTao', [['ngayTao','Ngày tạo'],['thoiGianHT','Thời gian hoàn thành']]);
    cats.push({ key:'byCreator', label:'Tính theo người tạo đơn', icon:'🧾', type:'toggle', stateKey:'byCreator', apply:true, hint:HINT_CREATOR });
  } else if (sub === 'C'){
    radio('cDateField', 'Tính theo ngày', '📅', 'cDateField', 'ngayTao', [['ngayTao','Ngày tạo'],['thoiGianHT','Thời gian hoàn thành']]);
    saleTeam({state:'cSale'}, 'cTeam', function(){ return _srState.saleOptions || []; });
    flat('cKenh', 'Kênh bán', '🛒', 'Tìm kênh bán...', 'cKenh', function(){ return _srState.kenhOptions || []; });
    text('cSanPham', 'Sản phẩm', '💍', 'cSanPham', 'vd: tỳ hưu, nhẫn 10k', HINT_SP);
    cats.push({ key:'byCreator', label:'Tính theo người tạo đơn', icon:'🧾', type:'toggle', stateKey:'byCreator', apply:true, hint:HINT_CREATOR });
  } else if (sub === 'D'){
    flat('dCs', 'CS', '🎧', 'Tìm CS...', 'dCs', function(){ return _srState.saleOptions || []; });
    flat('dTeam', 'Team', '👥', 'Tìm team...', 'dTeam', function(){ return _srState.teamOptions || []; });
  } else if (sub === 'E'){
    saleTeam({state:'eSale', leader:true}, 'eTeam', function(){ return _srState.saleBOptions || []; });
  } else if (sub === 'F'){
    saleTeam({state:'fSale', leader:true}, 'fTeam', function(){ return _srState.saleBOptions || []; });
  } else if (sub === 'G'){
    saleTeam({state:'gSale', leader:true}, null, function(){ return _srState.saleBOptions || []; });
  } else if (sub === 'L'){
    saleTeam({state:'lSale'}, null, function(){ return _srState.saleBOptions || []; });
  } else if (sub === 'M'){   // Tổng quan đơn chia (js/50): lọc Sale + Kênh bán (nguồn đơn)
    saleTeam({state:'mSale', leader:true}, null, function(){ return _srState.saleBOptions || []; });
    flat('mNguon', 'Kênh bán (nguồn đơn)', '🏷', 'Tìm kênh...', 'mNguon', function(){ return _srState.nguonOptions || []; });
  } else if (sub === 'H'){
    if (_srIsAdmin() || (currentUser && currentUser.role === 'leader')){
      radio('hTeam', 'Team', '👥', 'hTeam', '', function(){ return [['','Tất cả team']].concat((teams||[]).map(function(t){ return t.name || '(chưa đặt tên)'; }).concat(['Chưa có team']).map(function(n){ return [n,n]; })); }, true);
      flat('hCs', 'CS', '🎧', 'Tìm CS...', 'hCsList', function(){ return _hAssignCsNames_(); });   // (02/11/2026) nhiều CS (mẫu lọc nhanh js/48 điền được); chọn 1 CS vẫn như cũ
    }
    radio('hGroup', 'Cách nhóm', '🗂️', 'hGroup', 'dayCs', [['dayCs','Theo ngày × CS'],['cs','Gộp theo CS']], true);
  } else if (sub === 'I'){
    if (_srIsAdmin() || (currentUser && currentUser.role === 'leader')){
      radio('iTeam', 'Team', '👥', 'iTeam', '', function(){ return [['','Tất cả team']].concat((teams||[]).map(function(t){ return t.name || '(chưa đặt tên)'; }).map(function(n){ return [n,n]; })); }, true);
      flat('iCs', 'CS', '🎧', 'Tìm CS...', 'iCsList', function(){ return _hAssignCsNames_(); });
    }
  } else {   // B — Pos
    if (_srIsAdmin()){
      flatB('sale', 'Sale', '👤', 'Tìm sale...');
      flatB('team', 'Team', '👥', 'Tìm team...');
    } else if (_srbHasViewScope_()){
      flat('sale', 'Tên (của bạn + Quầy/CSKH)', '👤', 'Tìm tên...', 'bSale', function(){ return _srState.viewScopeOptions || []; });
    }
    flatB('nguon', 'Nguồn đơn', '🛒', 'Tìm nguồn...');
    flatB('mkt', 'Marketer', '📣', 'Tìm marketer...');
    cats.push({ key:'cs', label:(cfg.cs.getLabel ? cfg.cs.getLabel() : 'Tình trạng CS'), icon:'🩺', type:'tree', stateKey:'bCareStatus', ph:'Tìm tình trạng...',
      tree:function(){ return (typeof CARE_STATUS_TREE !== 'undefined' && CARE_STATUS_TREE) ? CARE_STATUS_TREE : []; } });
    cats.push({ key:'kh', label:(cfg.kh.getLabel ? cfg.kh.getLabel() : 'Trạng thái KH'), icon:'🏷️', type:'tree', stateKey:'bKhStatus', ph:'Tìm trạng thái...',
      tree:function(){ return (typeof CUSTOMER_STATUS_TREE !== 'undefined' && CUSTOMER_STATUS_TREE) ? CUSTOMER_STATUS_TREE : []; } });
    flatB('zalo', 'Kết bạn Zalo', '💬', 'Tìm trạng thái Zalo...');
    text('sanpham', 'Sản phẩm', '💍', 'bSanPham', 'vd: tỳ hưu, nhẫn 10k', HINT_SP);
    text('nickzalo', 'Nick Zalo', '🔖', 'bNickZalo', 'Tìm nick...', 'Gõ một phần tên nick Zalo');
    if (_srIsAdmin()) cats.push({ key:'showHidden', label:'Hiện cả sale/kênh đã ẩn', icon:'👁️', type:'toggle', stateKey:'bShowHidden', apply:true, hint:'Bật: xem TOÀN CÔNG TY, kể cả sale/kênh admin đã ẩn trong Cài đặt. (Khi bạn LỌC THEO SALE thì luôn hiện đủ đơn của người đó, không cần bật.)' });
  }
  return cats;
}
// Tên khoá state ngày / phần phụ / tác vụ của từng báo cáo
function _srbSubCfg_(){
  var sub = (_srState.sub === 'BD') ? 'G' : _srState.sub, admin = _srIsAdmin();
  var P = {A:['dateQuick','dateFrom','dateTo'], B:['dateQuick','dateFrom','dateTo'], D:['dDateQuick','dDateFrom','dDateTo'], E:['eDateQuick','eDateFrom','eDateTo'],
    F:['fDateQuick','fDateFrom','fDateTo'], G:['gDateQuick','gDateFrom','gDateTo'], H:['hDateQuick','hDateFrom','hDateTo'], I:['iDateQuick','iDateFrom','iDateTo'], L:['lDateQuick','lDateFrom','lDateTo'], M:['mDateQuick','mDateFrom','mDateTo']};
  var lockKey = {A:'sale',B:'bSale',C:'cSale',E:'eSale',F:'fSale',G:'gSale',L:'lSale',M:'mSale'}[sub];
  var c = { sub:sub, date:P[sub] || null, lockKey:lockKey, extra:'', tasks:[], dateAfter:'', leader:(sub === 'E' || sub === 'F' || sub === 'G' || sub === 'M') };
  function t(label, js, title, id){ c.tasks.push('<div'+(id?' id="'+id+'"':'')+(title?' title="'+esc(title)+'"':'')+' onclick="closeGearMenus();'+js+'">'+label+'</div>'); }
  if (sub === 'A' || sub === 'B'){
    t('📊 Xuất Excel', 'exportSalesReport()');
    if (sub === 'B' && typeof _reconAllowed_ === 'function' && _reconAllowed_()) t('<b>📗 Excel đối soát (B+E+G+L+N) — 1 file</b>', 'exportReconAll_()', 'Tải 1 file Excel duy nhất gồm Báo cáo B, E, G, L, N cùng khoảng ngày + bộ lọc đang xem, có sheet "Mục lục" đối chiếu chéo các báo cáo');
    if (sub === 'B' && typeof _ktAllowed_ === 'function' && _ktAllowed_()) t('<b>🧾 Đối soát kế toán (up file)</b>', 'openKtRecon_()', 'Up file kế toán cuối tháng → CRM so theo mã bộ đếm → tải Excel: kế toán thiếu / lệch giá trị / lệch sale (đơn KT có thêm coi là đúng)');
    if (sub === 'B' && typeof _srBxAllowed_ === 'function' && _srBxAllowed_()) t((typeof _srBxPrivileged_ === 'function' && !_srBxPrivileged_()) ? '<b>📤 Xuất Excel đơn của tôi (đối soát)</b>' : '<b>📤 Xuất doanh thu (cả team / từng sale)</b>', 'openBExportSale_()', 'Chọn team hoặc từng sale rồi tải file Excel doanh thu để các bạn tự đối chiếu — số khớp bảng "Theo Sale" đang xem', 'sr-export-bsale-btn');
    if (admin) t(sub === 'A' ? '📌 Cập nhật Sheet Base' : '📄 Xuất ra Sheet', 'exportSalesReportToSheet()', sub === 'A' ? 'Ghi đè vào ĐÚNG 1 tab cố định (BC_A_Base) — không tạo tab mới mỗi lần xuất' : 'Tạo 1 tab mới có timestamp, giữ lại lịch sử các lần xuất trước', 'sr-export-sheet-btn');
    if (admin) t('👁 Ẩn/Hiện Page &amp; Sale', '_srToggleHiddenPanel()', 'Chọn Page/kênh và Sale không thuộc phạm vi quản lý để ẩn khỏi mọi báo cáo chung');
  } else if (sub === 'C'){
    t('📊 Xuất Excel', 'exportSalesReportC()');
    if (admin) t('📄 Xuất ra Sheet', 'exportSalesReportToSheet()', '', 'sr-export-sheet-btn');
  } else if (sub === 'D'){
    t('📄 Xuất ra Sheet', 'exportSalesReportToSheet()', '', 'sr-export-sheet-btn');
  } else if (sub === 'E' && admin){
    t('<b>📗 Excel báo cáo thưởng (gửi kế toán)</b>', '_srEExportXlsx_()');
    t('⚙ % hoa hồng cá nhân', 'openIndividualRatesModal()'); t('🏆 Chương trình thưởng', 'openBonusProgramsModal()');
    t('🏷️ Phân loại đội Sale', 'openSaleChannelsModal()'); t('💰 Đơn giá vàng (Pancake AI)', 'openGoldUnitModal()'); t('📡 % hoa hồng theo Kênh', 'openChannelRatesModal()');
  } else if (sub === 'F' && admin){
    t('🎯 Cài đặt KPI (bậc / commit riêng)', 'openSaleKpiConfigModal_()'); t('🏷️ Phân loại đội Sale', 'openSaleChannelsModal()'); t('💵 Lương cơ bản (ngày công)', 'openSalaryLcbModal_()', 'LCB Sale Offline theo % KPI; admin nhập ngày công thực tế cuối tháng');
  } else if (sub === 'G'){
    t('<b>📗 Excel đầy đủ (gửi kế toán) — 3 sheet</b>', "_srGExportXlsx_()"); t('📊 CSV Tổng hợp (theo Sale + chương trình)', "_srGExportCsv_('summary')");
    t('🧾 CSV Chi tiết từng lượt thưởng', "_srGExportCsv_('detail')"); t('📦 CSV Đơn Pos dùng để tính (đối chiếu)', "_srGExportCsv_('orders')");
    if (admin){ t('🏆 Thưởng Sale — màn riêng (phân loại + cài thưởng)', 'openThuongSale()'); t('🏆 Chương trình thưởng', 'openBonusProgramsModal()'); t('🏷️ Phân loại Online/Offline/Thử việc', 'openSaleChannelsModal()'); }
  } else if (sub === 'H'){
    t('⬇️ Xuất CSV', '_hExportCsv_()');
    if (admin) t('⚙ Trạng thái KH tự nhảy', 'openHKhMapModal_()', 'Gán Trạng thái KH tự nhảy theo từng nhóm Tình trạng CS');
  } else if (sub === 'I'){
    t('⬇️ Xuất CSV', 'exportRenewReport_()');
  } else if (sub === 'L'){
    t('🧾 CSV Chi tiết từng đơn (mã bộ đếm + dòng Pos)', "_srLExportCsv_('detail')"); t('📊 CSV Tổng hợp theo Sale', "_srLExportCsv_('summary')");
  } else if (sub === 'M'){
    t('⬇ CSV Tổng hợp theo sale', "_srMExportCsv_('summary')"); t('⬇ CSV Danh sách đơn chia (chi tiết)', "_srMExportCsv_('detail')");
    if (admin) t('📤 Xuất ra Sheet', 'exportSalesReportToSheet()', 'Tạo 1 tab mới BC_M_… trong Google Sheet CRM (tổng quan + theo sale + chi tiết đơn chia)', 'sr-export-sheet-btn');
  }
  t(_srSidebarHidden ? '📂 Hiện bộ lọc KH' : '📁 Ẩn bộ lọc KH — chụp màn hình', '_srToggleSidebar()');
  // Phần phụ nằm ngay trên thanh
  if (_srbIsLeaderScope_() && (sub === 'E' || sub === 'F' || sub === 'G')){
    var f = {E:'eSale',F:'fSale',G:'gSale'}[sub], z = {E:'eSaleCustomized',F:'fSaleCustomized',G:'gSaleCustomized'}[sub];
    c.extra += '<button class="btn sm" title="Xem lại cả team (bỏ hết lựa chọn riêng)" onclick="_srState.'+f+'=_srState.leaderTeamOptions.slice();_srState.'+z+'=false;_srApply()">🔄 Cả team</button>';
  }
  if (sub === 'L' && admin) c.extra += '<span class="srb-pct">Tỷ lệ chia <input id="sr-l-pct" type="number" min="1" max="100" step="0.5" value="'+esc((_srState.dataL && _srState.dataL.sharePct) || 30)+'">%<button class="btn sm" onclick="_srLSavePct_()">Lưu</button></span>';
  if (sub === 'B') c.extra += '<label class="srb-chiaquay" style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;font-size:13px;font-weight:600;white-space:nowrap" title="Tích: cộng thêm doanh thu chia quầy/cửa hàng (Sale 30%, Báo cáo L) vào từng Sale/Team. Không tích: chỉ tính đơn Pos như bình thường. Đang lọc Nguồn/Marketer/Sản phẩm/CS… thì không cộng."><input type="checkbox" id="sr-b-chiaquay"'+(_srState.bChiaQuay?' checked':'')+' onchange="_srChiaQuaySet_(this.checked)"> 🏪 Chia quầy</label>';
    // (2026-12-04) Ô "👥 Xem theo team" đã bỏ: Báo cáo B chia 6 phần, phần 3 (team nhỏ Thủy/Huyền) luôn hiện.
  if (sub === 'H') c.dateAfter = ';_srApply()';
  if (sub === 'I') c.dateAfter = ';renderSalesReportTab()';
  return c;
}
// THANH CÔNG CỤ GỌN dùng chung cho mọi báo cáo: chọn báo cáo · ngày · 🔎 Bộ lọc · Lọc · 🧰 Tác vụ
function _srBarHtml_(customDateHtml){
  var c = _srbSubCfg_(), admin = _srIsAdmin();
  var h = '<div class="srb-bar">' + _srSubSelectHtml_();
  if (customDateHtml) h += customDateHtml;
  else if (c.date){
    var q = c.date[0], f = c.date[1], t = c.date[2];
    h += _quickRangeSelectHtml(_srState[q] || '', "_srApplyQuickRange('"+q+"','"+f+"','"+t+"',this.value)");
    h += '<input type="date" value="'+esc(_srState[f]||'')+'" onchange="_srSetField(\''+f+'\',this.value);_srState.'+q+'=\'custom\''+c.dateAfter+'" title="Từ ngày">';
    h += '<span class="srb-bar-arrow">→</span>';
    h += '<input type="date" value="'+esc(_srState[t]||'')+'" onchange="_srSetField(\''+t+'\',this.value);_srState.'+q+'=\'custom\''+c.dateAfter+'" title="Đến ngày">';
  }
  if (!admin && c.lockKey && !(c.leader && _srbIsLeaderScope_()) && !_srbHasViewScope_()){
    h += '<span class="srb-bar-lock" title="Bạn chỉ xem được số liệu của mình">🔒 ' + esc((_srState[c.lockKey]||[]).join(', ') || (currentUser && currentUser.name) || '') + '</span>';
  }
  h += c.extra;
  if (_srbMenuCats_().length) h += _srbMenuHTML_();
  h += '<button class="btn secondary sm" onclick="_srApply()">Lọc</button>';
  h += '<div class="gear-menu"><button class="btn sm" onclick="_srToggleGearMenu(event,\'sr-gear-ab\')">🧰 Tác vụ ▾</button>' +
    '<div class="gear-menu-list" id="sr-gear-ab" onclick="event.stopPropagation()">' + c.tasks.join('') + '</div></div>';
  return h + '</div>';
}
function _srbMenuCat_(key){ return _srbMenuCats_().filter(function(c){ return c.key === key; })[0] || null; }
function _srbLeaves_(n){
  if (n && n.children && n.children.length){
    var out = []; n.children.forEach(function(c){ out = out.concat(_srbLeaves_(c)); }); return out;
  }
  return (n && n.value) ? [n.value] : [];
}
function _srbNodeAt_(tree, path){
  var node = null, list = tree;
  String(path).split('.').forEach(function(i){ node = list ? list[Number(i)] : null; list = node && node.children; });
  return node;
}
function _srbRadioOpts_(c){ return (typeof c.options === 'function') ? c.options() : c.options; }
function _srbMenuCount_(cat){
  var v = _srState[cat.stateKey];
  if (cat.type === 'text') return String(v||'').trim() ? 1 : 0;
  if (cat.type === 'radio') return (v && v !== cat.def) ? 1 : 0;
  if (cat.type === 'toggle') return v ? 1 : 0;
  return (v || []).length;
}
function _srbMenuReset_(c){ _srState[c.stateKey] = (c.type === 'text') ? '' : (c.type === 'radio' ? c.def : (c.type === 'toggle' ? false : [])); }
function _srbMenuTotal_(){ return _srbMenuCats_().reduce(function(s,c){ return s + _srbMenuCount_(c); }, 0); }
function _srbMenuSummary_(){
  return _srbMenuCats_().filter(function(c){ return _srbMenuCount_(c) > 0; }).map(function(c){
    if (c.type === 'radio'){ var o = (typeof c.options === 'function') ? null : c.options.filter(function(x){ return x[0] === _srState[c.stateKey]; })[0]; return esc(c.label) + ': ' + esc(o ? o[1] : _srState[c.stateKey]); }
    return esc(c.label) + ((c.type === 'text' || c.type === 'toggle') ? '' : ' (' + _srbMenuCount_(c) + ')');
  }).join(' · ');
}

// Danh sách ở cấp 2 (mục phẳng) hoặc cấp 2+3 (cây: nhóm → mục con)
function _srbMenuListHtml_(cat){
  var q = _foldVi(_srbMenu.q || ''), sel = _srState[cat.stateKey] || [];
  if (cat.type === 'radio'){
    return _srbRadioOpts_(cat).map(function(o){
      var on = _srState[cat.stateKey] === o[0];
      return '<div class="srb-m-opt' + (on ? ' on' : '') + '" data-k="' + cat.key + '" data-v="' + esc(o[0]) + '" onclick="srbMenuRadio(this)">' +
        '<span class="srb-m-chk">' + (on ? '◉' : '○') + '</span><span class="srb-m-t">' + esc(o[1]) + '</span></div>';
    }).join('');
  }
  if (cat.type === 'flat'){
    var items = (cat.opts() || []).filter(function(v){ return !q || _foldVi(v).indexOf(q) !== -1; });
    if (!items.length) return '<div class="srb-m-empty">' + (q ? 'Không tìm thấy' : 'Chưa có dữ liệu (đang tải…)') + '</div>';
    return items.map(function(v){
      var on = sel.indexOf(v) !== -1;
      return '<div class="srb-m-opt' + (on ? ' on' : '') + '" data-k="' + cat.key + '" data-v="' + esc(v) + '" onclick="srbMenuPick(this)">' +
        '<span class="srb-m-chk">' + (on ? '☑' : '☐') + '</span><span class="srb-m-t">' + esc(v) + '</span></div>';
    }).join('');
  }
  // cây
  var tree = cat.tree();
  function vis(n){ return !q || _foldVi(n.label || n.value || '').indexOf(q) !== -1 || (n.children || []).some(vis); }
  function walk(nodes, path, depth, showAll){
    var h = '';
    nodes.forEach(function(n, i){
      var p = path === '' ? String(i) : path + '.' + i;
      if (!showAll && !vis(n)) return;
      if (n.children && n.children.length){
        var leaves = _srbLeaves_(n), nSel = leaves.filter(function(v){ return sel.indexOf(v) !== -1; }).length;
        var st = nSel === 0 ? '☐' : (nSel === leaves.length ? '☑' : '◪');
        var open = !!q || !!_srbMenu.exp[cat.key + ':' + p];
        var all = showAll || !q || _foldVi(n.label || '').indexOf(q) !== -1;
        h += '<div class="srb-m-grp" style="padding-left:' + (10 + depth * 14) + 'px">' +
          '<span class="srb-m-chk" data-k="' + cat.key + '" data-p="' + p + '" onclick="srbMenuPickGroup(this)" title="Chọn / bỏ cả nhóm">' + st + '</span>' +
          '<span class="srb-m-t" data-k="' + cat.key + '" data-p="' + p + '" onclick="srbMenuExpand(this)">' + esc(n.label || '') + ' <small>(' + nSel + '/' + leaves.length + ')</small></span>' +
          '<span class="srb-m-car" data-k="' + cat.key + '" data-p="' + p + '" onclick="srbMenuExpand(this)">' + (open ? '▾' : '›') + '</span></div>';
        if (open) h += walk(n.children, p, depth + 1, all);
      } else if (n.value){
        var on = sel.indexOf(n.value) !== -1;
        h += '<div class="srb-m-opt' + (on ? ' on' : '') + '" style="padding-left:' + (10 + depth * 14) + 'px" data-k="' + cat.key + '" data-v="' + esc(n.value) + '" onclick="srbMenuPick(this)">' +
          '<span class="srb-m-chk">' + (on ? '☑' : '☐') + '</span><span class="srb-m-t">' + esc(n.label || n.value) + '</span></div>';
      }
    });
    return h;
  }
  var out = walk(tree, '', 0, false);
  return out || '<div class="srb-m-empty">' + (q ? 'Không tìm thấy' : 'Chưa có dữ liệu') + '</div>';
}
function _srbMenuPanelHtml_(){
  var cat = _srbMenu.cat ? _srbMenuCat_(_srbMenu.cat) : null;
  if (!cat){
    var rows = _srbMenuCats_().map(function(c){
      var n = _srbMenuCount_(c);
      if (c.type === 'toggle') return '<div class="srb-m-cat" data-k="' + c.key + '" onclick="srbMenuToggleBool(this.getAttribute(\'data-k\'))" title="' + esc(c.hint || '') + '">' +
        '<span class="srb-m-ic">' + c.icon + '</span><span class="srb-m-t">' + esc(c.label) + '</span><span class="srb-m-chk">' + (n ? '☑' : '☐') + '</span></div>';
      return '<div class="srb-m-cat" data-k="' + c.key + '" onclick="srbMenuOpenCat(this.getAttribute(\'data-k\'))">' +
        '<span class="srb-m-ic">' + c.icon + '</span><span class="srb-m-t">' + esc(c.label) + '</span>' +
        (n ? '<span class="srb-m-badge">' + (c.type === 'text' ? '✓' : n) + '</span>' : '') + '<span class="srb-m-car">›</span></div>';
    }).join('');
    return '<div class="srb-m-head"><b>Bộ lọc</b>' + (_srbMenuTotal_() ? '<a href="javascript:void(0)" onclick="srbMenuClearAll()">Xoá tất cả</a>' : '') + '</div>' + rows;
  }
  var n = _srbMenuCount_(cat);
  var head = '<div class="srb-m-head"><a href="javascript:void(0)" onclick="srbMenuBack()">‹ Bộ lọc</a><b>' + esc(cat.label) + '</b>' +
    (n ? '<a href="javascript:void(0)" onclick="srbMenuClearCat(\'' + cat.key + '\')">Bỏ chọn</a>' : '<span></span>') + '</div>';
  if (cat.type === 'radio') return head + '<div class="srb-m-list" id="srb-menu-list">' + _srbMenuListHtml_(cat) + '</div>';
  if (cat.type === 'text'){
    return head + '<div class="srb-m-textwrap"><input type="text" id="srb-menu-text" value="' + esc(_srState[cat.stateKey] || '') + '" placeholder="' + esc(cat.ph) + '" ' +
      'oninput="srbMenuText(\'' + cat.key + '\', this.value)" autocomplete="off"><div class="srb-m-hint">' + esc(cat.hint || '') + '</div></div>';
  }
  return head + '<div class="srb-m-searchwrap"><input type="text" id="srb-menu-q" value="' + esc(_srbMenu.q || '') + '" placeholder="🔍 ' + esc(cat.ph) + '" ' +
    'oninput="srbMenuSearch(this.value)" onkeydown="srbMenuKey(event)" autocomplete="off"></div>' +
    '<div class="srb-m-list" id="srb-menu-list">' + _srbMenuListHtml_(cat) + '</div>';
}
function _srbMenuHTML_(){
  var mode = (_srState.sub === 'BD') ? 'G' : _srState.sub;
  if (_srbMenu.mode !== mode){ _srbMenu.mode = mode; _srbMenu.open = false; _srbMenu.cat = null; _srbMenu.q = ''; _srbMenu.exp = {}; }
  var total = _srbMenuTotal_();
  return '<div class="srb-menu" id="srb-menu">' +
    '<button type="button" class="btn sm" id="srb-menu-btn" onclick="srbMenuToggle(event)">🔎 Bộ lọc <span id="srb-menu-n">' + (total ? '(' + total + ')' : '') + '</span> ▾</button>' +
    '<span class="srb-m-sum" id="srb-menu-sum">' + _srbMenuSummary_() + '</span>' +
    (total ? '<a class="srb-m-x" id="srb-menu-x" href="javascript:void(0)" onclick="srbMenuClearAll()">✕ Xoá lọc</a>' : '<a class="srb-m-x" id="srb-menu-x" href="javascript:void(0)" style="display:none" onclick="srbMenuClearAll()">✕ Xoá lọc</a>') +
    '<div class="srb-menu-panel" id="srb-menu-panel" onclick="event.stopPropagation()" style="display:' + (_srbMenu.open ? 'block' : 'none') + '">' + (_srbMenu.open ? _srbMenuPanelHtml_() : '') + '</div></div>';
}
function _srbMenuRefresh_(){   // cập nhật nút + dòng tóm tắt (không đụng ô đang gõ)
  if (typeof _fpRefresh === 'function') _fpRefresh();   // ô Mẫu lọc nhanh (js/48) biết bộ lọc còn khớp mẫu không
  var total = _srbMenuTotal_();
  var n = document.getElementById('srb-menu-n'); if (n) n.textContent = total ? '(' + total + ')' : '';
  var s = document.getElementById('srb-menu-sum'); if (s) s.innerHTML = _srbMenuSummary_();
  var x = document.getElementById('srb-menu-x'); if (x) x.style.display = total ? '' : 'none';
}
function _srbMenuPaint_(){      // vẽ lại cả panel (đổi cấp)
  var p = document.getElementById('srb-menu-panel'); if (!p) return;
  p.style.display = _srbMenu.open ? 'block' : 'none';
  p.innerHTML = _srbMenu.open ? _srbMenuPanelHtml_() : '';
}
function _srbMenuRepaintList_(){
  var cat = _srbMenu.cat ? _srbMenuCat_(_srbMenu.cat) : null, l = document.getElementById('srb-menu-list');
  if (cat && l) l.innerHTML = _srbMenuListHtml_(cat);
  var head = document.querySelector('#srb-menu-panel .srb-m-head');
  if (cat && head){ // nút "Bỏ chọn" phụ thuộc số đã chọn → vẽ lại panel khi trạng thái có/không đổi
    var has = !!head.querySelector('a[onclick^="srbMenuClearCat"]');
    if (has !== (_srbMenuCount_(cat) > 0)){ var q = document.getElementById('srb-menu-q'), pos = q ? q.selectionStart : 0; _srbMenuPaint_(); q = document.getElementById('srb-menu-q'); if (q){ q.focus(); try{ q.setSelectionRange(pos,pos); }catch(e){} } }
  }
  _srbMenuRefresh_();
}
function srbMenuToggle(e){
  if (e) e.stopPropagation();
  _srbMenu.open = !_srbMenu.open;
  if (_srbMenu.open){ _srbMenu.cat = null; _srbMenu.q = ''; }
  _srbMenuPaint_();
}
function srbMenuClose(){ if (!_srbMenu.open) return; _srbMenu.open = false; _srbMenuPaint_(); }
function srbMenuOpenCat(key){
  _srbMenu.cat = key; _srbMenu.q = '';
  _srbMenuPaint_();
  var i = document.getElementById('srb-menu-q') || document.getElementById('srb-menu-text'); if (i) i.focus();
}
function srbMenuBack(){ _srbMenu.cat = null; _srbMenu.q = ''; _srbMenuPaint_(); }
function srbMenuSearch(v){ _srbMenu.q = v || ''; var cat = _srbMenuCat_(_srbMenu.cat); var l = document.getElementById('srb-menu-list'); if (cat && l) l.innerHTML = _srbMenuListHtml_(cat); }
function srbMenuKey(e){
  if (e.key === 'Escape'){ srbMenuClose(); return; }
  if (e.key === 'Enter'){
    e.preventDefault();
    var o = document.querySelectorAll('#srb-menu-list .srb-m-opt');
    if (o.length === 1) srbMenuPick(o[0]);
  }
}
function _srbMenuAfterChange_(key){
  if (_srTeamFieldToSaleField_[_srbMenuCat_(key).stateKey]){ _srSyncTeamToSale_(_srbMenuCat_(key).stateKey); renderSalesReportTab(); return; }
  _srbMenuRepaintList_();
}
function srbMenuPick(el){
  var key = el.getAttribute('data-k'), v = el.getAttribute('data-v'), cat = _srbMenuCat_(key); if (!cat) return;
  var arr = (_srState[cat.stateKey] || []).slice(), i = arr.indexOf(v);
  if (i !== -1) arr.splice(i, 1); else arr.push(v);
  _srState[cat.stateKey] = arr;
  _srbMenuAfterChange_(key);
}
function srbMenuPickGroup(el){
  var key = el.getAttribute('data-k'), cat = _srbMenuCat_(key); if (!cat) return;
  var node = _srbNodeAt_(cat.tree(), el.getAttribute('data-p')); if (!node) return;
  var leaves = _srbLeaves_(node), arr = (_srState[cat.stateKey] || []).slice();
  var allOn = leaves.length && leaves.every(function(v){ return arr.indexOf(v) !== -1; });
  if (allOn) arr = arr.filter(function(v){ return leaves.indexOf(v) === -1; });
  else leaves.forEach(function(v){ if (arr.indexOf(v) === -1) arr.push(v); });
  _srState[cat.stateKey] = arr;
  _srbMenuAfterChange_(key);
}
function srbMenuExpand(el){
  var k = el.getAttribute('data-k') + ':' + el.getAttribute('data-p');
  _srbMenu.exp[k] = !_srbMenu.exp[k];
  var cat = _srbMenuCat_(el.getAttribute('data-k')), l = document.getElementById('srb-menu-list');
  if (cat && l) l.innerHTML = _srbMenuListHtml_(cat);
}
function srbMenuRadio(el){
  var cat = _srbMenuCat_(el.getAttribute('data-k')); if (!cat) return;
  _srState[cat.stateKey] = el.getAttribute('data-v');
  if (cat.render){ renderSalesReportTab(); return; }
  _srbMenuPaint_(); _srbMenuRefresh_();
}
function srbMenuToggleBool(key){
  var cat = _srbMenuCat_(key); if (!cat) return;
  _srState[cat.stateKey] = !_srState[cat.stateKey];
  if (cat.apply){ _srbMenu.open = false; _srApply(); return; }   // đổi cách tính → tải lại ngay như checkbox cũ
  _srbMenuPaint_(); _srbMenuRefresh_();
}
function srbMenuText(key, v){ var cat = _srbMenuCat_(key); if (!cat) return; _srState[cat.stateKey] = v; _srbMenuRefresh_(); }
function srbMenuClearCat(key){
  var cat = _srbMenuCat_(key); if (!cat) return;
  _srbMenuReset_(cat);
  if (_srTeamFieldToSaleField_[cat.stateKey]){ _srSyncTeamToSale_(cat.stateKey); renderSalesReportTab(); return; }
  _srbMenuPaint_(); _srbMenuRefresh_();
}
function srbMenuClearAll(){
  _srbMenuCats_().forEach(_srbMenuReset_);
  _srbMenu.cat = null; _srbMenu.q = '';
  renderSalesReportTab();
}
document.addEventListener('click', function(e){
  if (!_srbMenu.open) return;
  var t = e.target;
  if (t && t.isConnected === false) return;      // phần tử vừa bị vẽ lại trong panel → không phải click ra ngoài
  if (t && t.closest && t.closest('#srb-menu')) return;
  srbMenuClose();
});

// ── EXCEL BÁO CÁO B ĐỐI CHIẾU CHI TIẾT VỚI KẾ TOÁN (Duyên yêu cầu 2026-10-31) ──
// Vấn đề cũ: sheet "Chi tiết đơn" chỉ có giá trị Pos gốc + cột "Thẻ" thô nên KHÔNG cộng lại khớp bảng "Theo Sale" (bảng đã ghép Base, theo tỉ lệ file kế toán,
// đơn Quầy 30/70, gộp đơn tách). Nay: "Chi tiết đơn" đủ cột truy vết (dòng Pos, ghi chú/mã đơn, giá trị Pos gốc ↔ tính báo cáo, cách tính, đơn gốc Base) +
// "Chia theo Sale" (1 dòng = 1 đơn × 1 sale, số CHÍNH XÁC bsx/bcx từ GAS) + "Đối chiếu tổng" (bảng web ↔ cộng lại từ chi tiết, có công thức SUMIF để kế toán tự kiểm).
// Hàm thuần (không đụng DOM/XLSX) để test được: trả về các mảng-của-mảng.
function _srExportBLabel_(o){
  var t = [];
  if (o.dieuChinh === 'acct') t.push('Chia theo file kế toán');
  else if (o.dieuChinh === 'base') t.push('Ghép đơn Base');
  if (o.saleRatio && o.saleRatio !== 1) t.push('Quầy 30/70 (sale hưởng ' + Math.round(o.saleRatio * 100) + '%)');
  if (o.tachSoDon) t.push('Gộp đơn tách ' + o.tachSoDon + ' phần');
  return t.length ? t.join(' + ') : 'Chia đều theo cột Thẻ';
}
function _srBuildExportB_(dB, info){
  info = info || {};
  var orders = dB.orders || [], r2 = function(n){ return Math.round((Number(n) || 0) * 100) / 100; };
  var bsxOf = function(o){ return o.bsx || []; }, bcxOf = function(o){ return o.bcx || []; };
  // Doanh thu CHUẨN luôn đầy đủ (GAS không trừ gì). Đã chốt tháng trước (dB.posAdjust.applied + refund) thì THÊM sheet "Hoàn hủy tháng trước" — danh sách ĐƠN tháng trước đang hoàn/hủy,
  // chỉ để đối chiếu, KHÔNG trừ vào bất kỳ số nào (Duyên 2026-11-06: "báo cáo đơn hoàn hủy tháng trước, không trừ doanh thu").
  var adj = (dB.posAdjust && dB.posAdjust.applied && dB.posAdjust.refund) ? dB.posAdjust : null;
  var rf = adj ? adj.refund : null;
  var missing = orders.length && !orders.every(function(o){ return Array.isArray(o.bsx) && Array.isArray(o.bcx); });
  var cr = (typeof _srCloseRateAvg_ === 'function' && dB.saleCloseRateFrom) ? _srCloseRateAvg_(dB.saleCloseRate) : null;
  var summary = [['Báo cáo B — Pos: Excel đối chiếu với kế toán'], ['Xuất lúc', info.at || ''], ['Khoảng ngày (theo ngày tạo đơn)', (info.dateFrom || '...') + ' → ' + (info.dateTo || '...')],
    ['Bộ lọc', (info.filters && info.filters.length) ? info.filters.join(' | ') : '(không lọc thêm)'], [],
    ['Chỉ số', 'Giá trị'], ['Số lượng đơn', dB.totalOrders], ['Tổng giá trị sau giảm giá (tính báo cáo)', dB.totalGiaTri], ['Tổng COD', dB.totalCod], ['Trung bình đơn', dB.trungBinhDon]];
  if (dB.bhPrepaid && dB.bhPrepaid.count) summary.push(['  ↳ Đã trừ tiền trả trước đơn Bảo hành có thẻ sale (' + dB.bhPrepaid.count + ' đơn)', -(Number(dB.bhPrepaid.total) || 0)]);
  if (rf) summary.push(['Đơn hoàn/hủy tháng ' + adj.prevMonth + ' (đã chốt ' + adj.closedAt + ') — xem sheet "Hoàn hủy tháng trước"; KHÔNG trừ vào số trên', rf.soDon + ' đơn · ' + r2(rf.tongGiaTri)]);
  if (cr && cr.has) summary.push(['Tỷ lệ chốt TB (%)', cr.avg], ['Đơn chốt ÷ tương tác Pancake', cr.closed + ' / ' + cr.held]);
  summary.push([], ['Cách đọc file'], ['• "Chi tiết đơn": mỗi đơn 1 dòng; cột "Dòng trong sheet Pos" + "Ghi chú" để dò lại file Pancake gốc; "Giá trị Pos gốc" so với "Giá trị tính báo cáo" (đơn ghép Base/file kế toán/gộp tách có thể khác nhau).'],
    ['• "Chia theo Sale": mỗi đơn × mỗi sale 1 dòng — số CHÍNH XÁC (2 chữ số thập phân) cộng lại đúng bảng "Theo Sale" của web.'],
    ['• "Đối chiếu tổng": so bảng web với tổng cộng lại từ "Chia theo Sale" (cột có công thức SUMIF — sửa dữ liệu sẽ tự tính lại).']);
  if (missing) summary.push([], ['⚠ Dữ liệu chưa có phần chia chính xác theo sale (máy chủ chưa cập nhật) — bấm "Lọc" lại hoặc chờ deploy xong rồi xuất lại.']);

  // Theo Sale (đúng bảng web) + dòng Tổng
  var bySaleRows = [['Sale', 'Số đơn', 'Giá trị sau giảm giá', 'COD']];
  var tOrd = 0, tVal = 0, tCod = 0;
  (dB.bySale || []).forEach(function(x){ bySaleRows.push([x.name, x.orders, r2(x.giaTri), r2(x.cod)]); tOrd += x.orders; tVal += x.giaTri; tCod += x.cod; });
  bySaleRows.push(['TỔNG (các sale trong bảng — chưa gồm \"(chưa gán sale)\")', tOrd, r2(tVal), r2(tCod)]);

  // Chi tiết đơn
  var detailRows = [['STT', 'Ngày tạo đơn', 'Dòng trong sheet Pos', 'Ghi chú đơn (mã bộ đếm / mã đơn Pos)', 'Khách hàng', 'SĐT', 'Nguồn đơn', 'Thẻ sale (gốc)', 'Sale tính doanh thu', 'Trạng thái',
    'Sản phẩm', 'Mã sản phẩm', 'Số lượng', 'Giá trị Pos gốc', 'Giá trị tính báo cáo', 'Chênh lệch (báo cáo − Pos)', 'COD', 'Marketer', 'Cách tính', 'Đơn gốc Base đã ghép (mã · giá trị)']];
  orders.forEach(function(o, i){
    var pos = (o.giaTriPos != null) ? Number(o.giaTriPos) : Number(o.giaTriSauGiam) || 0, val = Number(o.giaTriSauGiam) || 0;
    var sales = (o.saleBanValid || bsxOf(o).map(function(p){ return p[0]; }).join(',')) || '';
    var base = (o.ghepBase || []).map(function(b){ return (b.ma || ('dòng ' + b.dong)) + ' · ' + r2(b.giaTri) + (b.tinh === false ? ' (đã hủy/hoàn — không tính)' : ''); }).join(' ; ');
    detailRows.push([i + 1, o.ngayTaoDon, o.posRow || '', o.ghiChu || '', o.khachHang, o.soDienThoai, o.nguonDon, o.theSale, sales, o.trangThai, o.sanPham, o.maSanPham, o.soLuong, r2(pos), r2(val), r2(val - pos), r2(o.cod), o.marketer, _srExportBLabel_(o), base]);
  });

  // Chia theo Sale (1 dòng = 1 đơn × 1 sale)
  var allocHead = ['Ngày tạo đơn', 'Dòng trong sheet Pos', 'Ghi chú đơn', 'Khách hàng', 'SĐT', 'Nguồn đơn', 'Sale', 'Tỷ lệ chia', 'Giá trị chia', 'COD chia', 'Giá trị tính báo cáo (cả đơn)', 'Cách tính'];
  var allocRows = [allocHead];
  orders.forEach(function(o){
    var cod = {}; bcxOf(o).forEach(function(p){ cod[p[0]] = (cod[p[0]] || 0) + p[1]; });
    var val = Number(o.giaTriSauGiam) || 0;
    bsxOf(o).forEach(function(p){
      allocRows.push([o.ngayTaoDon, o.posRow || '', o.ghiChu || '', o.khachHang, o.soDienThoai, o.nguonDon, p[0], val ? Math.round(p[1] / val * 10000) / 10000 : '', r2(p[1]), r2(cod[p[0]] || 0), r2(val), _srExportBLabel_(o)]);
    });
  });

  // Đối chiếu tổng: bảng web ↔ cộng lại từ "Chia theo Sale" (cột G = Sale, I = Giá trị chia, J = COD chia)
  var sum = {}, sumCod = {}, cnt = {}, grandV = 0, grandC = 0;
  allocRows.slice(1).forEach(function(r){ var k = r[6]; sum[k] = (sum[k] || 0) + r[8]; sumCod[k] = (sumCod[k] || 0) + r[9]; cnt[k] = (cnt[k] || 0) + 1; grandV += r[8]; grandC += r[9]; });
  var AL = "'" + (info.allocSheet || 'Chia theo Sale') + "'!";   // file gộp "Excel đối soát" gắn tiền tố "B " vào tên sheet → công thức SUMIF phải trỏ đúng tên đó
  var checkRows = [['Sale', 'Giá trị — bảng web', 'Giá trị — cộng từ chi tiết', 'Chênh lệch giá trị', 'COD — bảng web', 'COD — cộng từ chi tiết', 'Chênh lệch COD', 'Số dòng chia']];
  var seen = {};
  (dB.bySale || []).forEach(function(x, i){
    seen[x.name] = true; var row = i + 2;
    checkRows.push([x.name, r2(x.giaTri), { t: 'n', v: r2(sum[x.name] || 0), f: 'SUMIF(' + AL + '$G:$G,A' + row + ',' + AL + '$I:$I)' }, { t: 'n', v: r2(r2(x.giaTri) - r2(sum[x.name] || 0)), f: 'ROUND(B' + row + '-C' + row + ',2)' },
      r2(x.cod), { t: 'n', v: r2(sumCod[x.name] || 0), f: 'SUMIF(' + AL + '$G:$G,A' + row + ',' + AL + '$J:$J)' }, { t: 'n', v: r2(r2(x.cod) - r2(sumCod[x.name] || 0)), f: 'ROUND(E' + row + '-F' + row + ',2)' },
      { t: 'n', v: cnt[x.name] || 0, f: 'COUNTIF(' + AL + '$G:$G,A' + row + ')' }]);
  });
  var extra = Object.keys(sum).filter(function(k){ return !seen[k]; }).sort();
  extra.forEach(function(k){   // có trong chi tiết nhưng KHÔNG hiện ở bảng web (vd "(chưa gán sale)")
    var row = checkRows.length + 1;
    checkRows.push([k, 0, { t: 'n', v: r2(sum[k]), f: 'SUMIF(' + AL + '$G:$G,A' + row + ',' + AL + '$I:$I)' }, { t: 'n', v: r2(0 - sum[k]), f: 'ROUND(B' + row + '-C' + row + ',2)' },
      0, { t: 'n', v: r2(sumCod[k]), f: 'SUMIF(' + AL + '$G:$G,A' + row + ',' + AL + '$J:$J)' }, { t: 'n', v: r2(0 - sumCod[k]), f: 'ROUND(E' + row + '-F' + row + ',2)' }, { t: 'n', v: cnt[k], f: 'COUNTIF(' + AL + '$G:$G,A' + row + ')' }]);
  });
  var last = checkRows.length;
  checkRows.push([]);
  var totRow = checkRows.length + 1;
  checkRows.push(['TỔNG báo cáo ↔ tổng mọi dòng chia (gồm "(chưa gán sale)")', r2(dB.totalGiaTri), { t: 'n', v: r2(grandV), f: 'SUM(C2:C' + last + ')' }, { t: 'n', v: r2(r2(dB.totalGiaTri) - r2(grandV)), f: 'ROUND(B' + totRow + '-C' + totRow + ',2)' },
    r2(dB.totalCod), { t: 'n', v: r2(grandC), f: 'SUM(F2:F' + last + ')' }, { t: 'n', v: r2(r2(dB.totalCod) - r2(grandC)), f: 'ROUND(E' + totRow + '-F' + totRow + ',2)' }, { t: 'n', v: allocRows.length - 1, f: 'SUM(H2:H' + last + ')' }]);
  var diffs = Math.abs(r2(dB.totalGiaTri) - r2(grandV)) + Math.abs(r2(dB.totalCod) - r2(grandC));
  checkRows.push([diffs < 1 ? '✅ KHỚP: tổng báo cáo = tổng cộng lại từ chi tiết (sai số < 1đ)' : '⚠ LỆCH ' + r2(diffs) + 'đ giữa tổng báo cáo và tổng chi tiết — kiểm tra "Chia theo Sale"']);
  checkRows.push(['Ghi chú: bảng "Theo Sale" của web ẩn dòng "(chưa gán sale)" nên tổng các sale trong bảng có thể nhỏ hơn Tổng giá trị; phần chênh = đơn không có sale (xem dòng "(chưa gán sale)" ở trên).']);
  // Sheet "Hoàn hủy tháng trước": từng ĐƠN tháng trước đang hoàn/hủy (chỉ khi đã chốt tháng); cuối có dòng Tổng (công thức SUM) để kế toán đối chiếu
  var refundRows = null;
  if (rf){
    refundRows = [['Đơn hoàn/hủy tháng ' + adj.prevMonth + ' (đã chốt ' + adj.closedAt + ') — chỉ để đối chiếu, KHÔNG trừ vào doanh thu'], ['Số đơn', rf.soDon, 'Tổng giá trị', r2(rf.tongGiaTri)].concat(rf.truncated ? ['⚠ Danh sách cắt còn 3.000 đơn đầu (tổng ở đây tính đủ)'] : []), [],
      ['Ngày đơn', 'Dòng trong sheet Pos', 'Nguồn đơn', 'Sale (thẻ)', 'Giá trị', 'Trạng thái', 'Khách', 'SĐT', 'Sản phẩm', 'Ghi chú']];
    var hdrAt = refundRows.length, sumV = 0;
    (rf.orders || []).forEach(function(o){ refundRows.push([o.ngay, o.posRow, o.nguonDon, o.theSale, r2(o.giaTri), o.trangThai, o.khachHang, o.soDienThoai, o.sanPham, o.ghiChu]); sumV += Number(o.giaTri) || 0; });
    var last = refundRows.length;
    if (last > hdrAt) refundRows.push(['TỔNG (' + (rf.orders || []).length + ' đơn trong danh sách)', '', '', '', { t: 'n', v: r2(sumV), f: 'SUM(E' + (hdrAt + 1) + ':E' + last + ')' }]);
  }
  return { summary: summary, bySaleRows: bySaleRows, detailRows: detailRows, allocRows: allocRows, checkRows: checkRows, refundRows: refundRows, grandV: grandV, grandC: grandC, missing: !!missing };
}
// Danh sách sheet của Excel đối chiếu Báo cáo B: [{name, rows, widths}] — DÙNG CHUNG cho nút "Xuất Excel" của B và file gộp "Excel đối soát" (B+E+G+L+N, js/61-recon-export.js).
// prefix = tiền tố tên sheet khi gộp (vd 'B '); công thức SUMIF của "Đối chiếu tổng" tự trỏ đúng tên sheet "Chia theo Sale" đã gắn tiền tố. admin = có sheet "Báo cáo sản phẩm".
function _srBuildExportBSheets_(dB, info, prefix, admin, storeData){   // storeData (TUỲ CHỌN): chỉ truyền khi đã tích "Chia quầy" → thêm 2 sheet chia quầy; không truyền = như cũ
  prefix = prefix || '';
  var xb = _srBuildExportB_(dB, Object.assign({}, info || {}, { allocSheet: prefix + 'Chia theo Sale' }));
  var productRows = [['Mã sản phẩm','Tên sản phẩm','Tổng số lượng']];
  (dB.products||[]).forEach(function(p){ productRows.push([p.code, p.name, p.soLuong]); });
  var sheets = [{ name: prefix + 'Tổng quan', rows: xb.summary, widths: [48, 60] }, { name: prefix + 'Theo Sale', rows: xb.bySaleRows, widths: [44, 10, 22, 18, 24, 22] }];
  if (admin) sheets.push({ name: prefix + 'Báo cáo sản phẩm', rows: productRows });
  sheets.push({ name: prefix + 'Chi tiết đơn', rows: xb.detailRows, widths: [6, 12, 10, 30, 22, 14, 28, 26, 26, 14, 34, 18, 10, 16, 18, 16, 14, 16, 30, 40] },
    { name: prefix + 'Chia theo Sale', rows: xb.allocRows, widths: [12, 10, 28, 22, 14, 26, 22, 10, 18, 16, 20, 30] },
    { name: prefix + 'Đối chiếu tổng', rows: xb.checkRows, widths: [46, 20, 24, 18, 18, 22, 16, 12] });
  if (xb.refundRows) sheets.push({ name: prefix + 'Hoàn hủy tháng trước', rows: xb.refundRows, widths: [12, 14, 20, 28, 16, 16, 24, 14, 34, 30] });   // chỉ khi đã chốt tháng trước
  if (storeData !== undefined && typeof _srBChiaQuaySheets_ === 'function') _srBChiaQuaySheets_(dB, storeData, prefix).forEach(function(s){ sheets.push(s); });
  return { sheets: sheets, xb: xb };
}
// Mô tả bộ lọc Báo cáo B đang dùng (ghi vào sheet Tổng quan/Mục lục). DÙNG CHUNG cho nút "Xuất Excel" của B và "Excel đối soát" gộp (js/61).
function _srBFilterDesc_(){
  var f = [];
  if ((_srState.bSale||[]).length) f.push('Sale: ' + _srState.bSale.join(', '));
  if ((_srState.bNguon||[]).length) f.push('Nguồn đơn: ' + _srState.bNguon.join(', '));
  if ((_srState.bMarketer||[]).length) f.push('Marketer: ' + _srState.bMarketer.join(', '));
  if (_srState.bSanPham) f.push('Sản phẩm: ' + _srState.bSanPham);
  if ((_srState.bCareStatus||[]).length) f.push('Trạng thái CS: ' + _srState.bCareStatus.join(', '));
  if ((_srState.bKhStatus||[]).length) f.push('Trạng thái KH: ' + _srState.bKhStatus.join(', '));
  if ((_srState.bZaloStatus||[]).length) f.push('Zalo: ' + _srState.bZaloStatus.join(', '));
  if (_srState.bNickZalo) f.push('Nick Zalo: ' + _srState.bNickZalo);
  if (_srState.bChiaQuay) f.push('Chia quầy: CÓ cộng doanh thu chia quầy (Sale 30%)');
  return f;
}
function exportSalesReport(){
  if (_srState.sub === 'A'){
    var d = _srState.dataA;
    if (!d){ alert('Chưa có dữ liệu để xuất — bấm "Lọc" trước.'); return; }
    var fDescA = ['Lọc theo: ' + (_srState.dateField==='thoiGianHT'?'Thời gian hoàn thành':'Ngày tạo')];
    if (_srState.dateFrom || _srState.dateTo) fDescA.unshift('Khoảng ngày: ' + (_srState.dateFrom||'...') + ' → ' + (_srState.dateTo||'...'));
    if ((_srState.sale||[]).length) fDescA.push('Sale: ' + _srState.sale.join(', '));
    if ((_srState.kenh||[]).length) fDescA.push('Kênh: ' + _srState.kenh.join(', '));
    if (_srState.byCreator) fDescA.push('Tính theo người tạo đơn (không chia đều theo sale)');
    var summary = [['Bộ lọc', fDescA.join(' | ')], [],
      ['Chỉ số','Giá trị'],
      ['Số lượng đơn', d.totalOrders],
      ['Tổng tiền đã cọc/CK (tham khảo)', d.totalCoc],
      ['Trong đó: chênh lệch đơn đổi', d.totalGiaTriChenh||0],
      ['Tổng đơn (doanh thu, ko ship)', d.totalGiaTri],
      ['Trung bình đơn', d.trungBinhDon]];
    (function(){ var cr = (typeof _srCloseRateAvg_ === 'function' && d.saleCloseRateFrom) ? _srCloseRateAvg_(d.saleCloseRate) : null; if (cr && cr.has) summary.push(['Tỷ lệ chốt TB (%)', cr.avg], ['Đơn chốt ÷ tương tác Pancake', cr.closed + ' / ' + cr.held]); })();
    var bySaleRows = [['Sale','Số đơn','Cọc','Tổng đơn','TB đơn']];
    (d.bySale||[]).forEach(function(s){ bySaleRows.push([s.name, s.orders, s.coc, s.giaTri, s.trungBinhDon]); });
    var byTeamRows = [['Team Sale','Số đơn','Cọc','Tổng đơn','TB đơn']];
    (d.byTeamSale||[]).forEach(function(t){ byTeamRows.push([t.name, t.orders, t.coc, t.giaTri, t.trungBinhDon]); });
    var byKenhRows = [['Kênh','Số đơn','Cọc','Tổng đơn','TB đơn']];
    (d.byKenh||[]).forEach(function(k){ byKenhRows.push([k.name, k.orders, k.coc, k.giaTri, k.trungBinhDon]); });
    var byMktRows = [['MKT','Số đơn','Cọc','Tổng đơn','TB đơn']];
    (d.byMkt||[]).forEach(function(k){ byMktRows.push([k.name, k.orders, k.coc, k.giaTri, k.trungBinhDon]); });
    var detailRows = [['Ngày tạo','Thời gian hoàn thành','Kênh bán','Sale bán','Sản phẩm','Phân loại','Cọc','Giá trị đơn','Giá trị chênh lệch','Giai đoạn','Trạng thái','ID']];
    (d.orders||[]).forEach(function(o){
      detailRows.push([o.ngayTao, o.thoiGianHT, o.kenhBan, o.saleBan, o.sanPham, o.phanLoai, o.giaTriCoc, o.giaTriDon, o.giaTriChenh, o.giaiDoan, o.trangThai, o.id]);
    });
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), 'Tổng quan');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bySaleRows), _srState.byCreator ? 'Theo người tạo đơn' : 'Theo Sale bán');
    if (d.bySaleNoFb && d.noFb){   // Doanh thu theo Sale LOẠI kênh "Facebook" (Duyên 2026-10-31) — cùng số liệu mục "💰 Doanh thu theo Sale" trên web
      var noFbRows = [['Sale','Số đơn','Doanh thu (loại kênh Facebook)','TB đơn']];
      d.bySaleNoFb.forEach(function(s){ noFbRows.push([s.name, s.orders, s.giaTri, s.trungBinhDon]); });
      noFbRows.push([]); noFbRows.push(['Đã loại: ' + (d.noFb.excludedOrders || 0) + ' đơn kênh ' + (d.noFb.kenh || []).join(', '), '', d.noFb.excludedRevenue || 0, '']);
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(noFbRows), 'Doanh thu sale (bỏ Facebook)');
    }
    if (_srIsAdmin()) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(byTeamRows), 'Theo Team Sale');
    if (_srIsAdmin()) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(byKenhRows), 'Theo Kênh bán');
    if (_srIsAdmin()) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(byMktRows), 'Theo MKT');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(detailRows), 'Chi tiết đơn');
    XLSX.writeFile(wb, `BaoCaoDoanhSo_A_${_ymd(new Date())}.xlsx`);
  } else {
    var dB = _srState.dataB;
    if (!dB){ alert('Chưa có dữ liệu để xuất — bấm "Lọc" trước.'); return; }
    var fB = _srBFilterDesc_();
    var xbs = _srBuildExportBSheets_(dB, { dateFrom: _srState.dateFrom, dateTo: _srState.dateTo, filters: fB, at: new Date().toLocaleString('vi-VN') }, '', _srIsAdmin(), (_srState.bChiaQuay ? (_srStoreForBOk_() ? (_srState.dataBStore || { ok: false, error: 'chưa tải được' }) : { ok: false, error: 'đang lọc Nguồn/Marketer/Sản phẩm/CS… nên không cộng đơn chia quầy' }) : undefined)), xb = xbs.xb;
    var wbB = XLSX.utils.book_new();
    xbs.sheets.forEach(function(s){
      var ws = XLSX.utils.aoa_to_sheet(s.rows);
      if (s.widths) ws['!cols'] = s.widths.map(function(w){ return { wch: w }; });
      XLSX.utils.book_append_sheet(wbB, ws, s.name);
    });
    if (xb.missing) toast('⚠ Máy chủ chưa trả phần chia chính xác theo sale — bấm "Lọc" lại (hoặc chờ deploy xong) rồi xuất lại để sheet "Chia theo Sale" đầy đủ.');
    XLSX.writeFile(wbB, `BaoCaoDoanhSo_B_DoiChieu_${_ymd(new Date())}.xlsx`);
  }
}

function _teamMembersList(t){ return _dedupePeopleNames([...(new Set([t.leader].concat(t.members||[]).filter(Boolean)))]); }   // theo NGƯỜI: 1 người nhiều tên chỉ giữ tên chính
function _getTeamSelSet(t){
  if (!_teamAssignSel[t.id]) _teamAssignSel[t.id] = new Set(_teamMembersList(t)); // mặc định chọn hết
  return _teamAssignSel[t.id];
}
function _toggleTeamMember(teamId, member, checked){
  var t = teams.find(function(x){ return x.id===teamId; }); if (!t) return;
  var sel = _getTeamSelSet(t);
  if (checked) sel.add(member); else sel.delete(member);
  // cập nhật số "≈ KH/người" hiển thị
  if (typeof renderAssignTeam==='function') renderAssignTeam();
}
function _setTeamMembersAll(teamId, checked){
  var t = teams.find(function(x){ return x.id===teamId; }); if (!t) return;
  _teamAssignSel[t.id] = checked ? new Set(_teamMembersList(t)) : new Set();
  if (typeof renderAssignTeam==='function') renderAssignTeam();
}
function renderAssignTeam(){
  var body = document.getElementById('assign-body');
  if (!body) return;
  var pool = (typeof _getAssignPool==='function') ? _getAssignPool() : [];
  if (!teams.length){
    body.innerHTML = '<div style="color:var(--muted);padding:18px;text-align:center">Chưa có team nào. Hãy tạo team ở tab <b>Quản lý Team</b> trước.</div>';
    return;
  }
  var html = '<div style="margin-bottom:10px;font-size:13px">Tổng data sẽ chia: <b>'+fmt(pool.length)+' KH</b> '+
    '<span class="guide-text" style="color:var(--muted)">(nhập % cho từng team; data của team sẽ chia đều cho các thành viên đã set up trong team)</span></div>';
  html += '<table class="dash-table"><thead><tr><th>Team</th><th>Thành viên</th><th style="width:120px">% nhận</th><th style="width:90px;text-align:right">≈ KH</th></tr></thead><tbody>';
  teams.forEach(function(t){
    var members = _teamMembersList(t);
    var pct = _teamAssignPct[t.id] != null ? _teamAssignPct[t.id] : 0;
    var approx = Math.round(pool.length * pct / 100);
    html += '<tr><td><span class="rank-badge" style="background:'+(t.color||'var(--green)')+';color:#fff">●</span> '+esc(t.name)+'</td>'+
      '<td style="color:var(--muted);font-size:12px">'+(members.length?members.map(esc).join(', '):'<span style="color:var(--red)">chưa có ai — set up ở Quản lý Team</span>')+'</td>'+
      '<td><input type="number" min="0" max="100" value="'+pct+'" style="width:70px" oninput="_setTeamPct(\''+t.id+'\',this.value)"> %</td>'+
      '<td style="text-align:right;font-weight:700" id="ta-approx-'+t.id+'">'+approx+'</td></tr>';
  });
  html += '</tbody></table>';
  html += '<div id="ta-total" style="margin-top:8px;font-size:12px;color:var(--muted)"></div>';
  body.innerHTML = html;
  _updateTeamAssignTotal();
}
function _setTeamPct(id, v){
  _teamAssignPct[id] = Math.max(0, Math.min(100, parseInt(v)||0));
  var pool = (typeof _getAssignPool==='function') ? _getAssignPool() : [];
  var cell = document.getElementById('ta-approx-'+id);
  if (cell) cell.textContent = Math.round(pool.length * _teamAssignPct[id] / 100);
  _updateTeamAssignTotal();
}
function _updateTeamAssignTotal(){
  var total = Object.keys(_teamAssignPct).reduce(function(s,k){ return s + (_teamAssignPct[k]||0); }, 0);
  var el = document.getElementById('ta-total');
  if (el) el.innerHTML = 'Tổng %: <b style="color:'+(total>100?'var(--red)':'var(--green)')+'">'+total+'%</b>'+(total>100?' — vượt quá 100%!':'');
}
function doAssignByTeam(){
  var pool = (typeof _getAssignPool==='function') ? _getAssignPool() : [];
  if (!pool.length){ toast('Không có data nào để chia'); return; }
  var active = teams.filter(function(t){ return (_teamAssignPct[t.id]||0) > 0; });
  if (!active.length){ toast('Hãy nhập % cho ít nhất 1 team'); return; }
  var totalPct = active.reduce(function(s,t){ return s + (_teamAssignPct[t.id]||0); }, 0);
  if (totalPct > 100){ toast('⚠ Tổng % vượt quá 100%'); return; }

  var now = new Date().toISOString().slice(0,16).replace('T',' ');
  var cursor = 0;
  var entries = [];
  active.forEach(function(t){
    var members = _teamMembersList(t);   // tất cả thành viên đã set up trong team
    if (!members.length){ return; }
    var nTeam = Math.round(pool.length * (_teamAssignPct[t.id]||0) / 100);
    var teamPhones = pool.slice(cursor, cursor + nTeam);
    cursor += nTeam;
    if (!teamPhones.length) return;
    // chia đều cho các thành viên của team
    var per = Math.floor(teamPhones.length / members.length);
    var rem = teamPhones.length % members.length;
    var mc = 0;
    members.forEach(function(m, idx){
      var take = per + (idx < rem ? 1 : 0);
      if (take === 0) return;
      var phones = teamPhones.slice(mc, mc + take);
      mc += take;
      var entry = {
        id: Date.now().toString() + '_' + Math.random().toString(36).slice(2,6),
        date: now, csName: m, phones: phones,
        label: 'Team '+t.name+' → '+m+' ('+phones.length+' KH)',
        team: t.name, donePhones: []
      };
      entries.push(entry);
      assignHistory.unshift(entry);
    });
  });
  if (!entries.length){ toast('Không chia được — các team chưa có thành viên (set up ở Quản lý Team)'); return; }
  saveLS('ome_assign_hist', assignHistory);
  _invalidateFilterCache();
  _rebuildAssignIndex();
  if (typeof _applyCareCSToAssigned === 'function') _applyCareCSToAssigned(entries);
  entries.forEach(function(e){ logAudit('assign', '', '', 'Team '+e.team+': '+e.phones.length+' KH → '+e.csName); });
  // Chi day CAC DOT MOI (saveAssign tung dot). NGUYEN NHAN GOC (2026-11-27): ghi de ca lich su tu ban tren may admin lam mat dot Truong nhom vua chia lai / chia tu dong va tien do "da xong".
  if (gsUrl && typeof pushAssignToGS==='function') (async function(){ for (var i = 0; i < entries.length; i++) await pushAssignToGS(entries[i]); })().catch(function(e){ console.warn('pushAssignToGS lỗi:', e); });
  toast('✓ Đã chia '+cursor+' KH cho '+entries.length+' CS ('+active.length+' team)');
  if (typeof updateMyDataBadge==='function') updateMyDataBadge();
  if (typeof closeAssignModal==='function') closeAssignModal();   // chia xong tự đóng
}

function _aaDefaultCfg(){
  return {
    enabled:false,
    runHour:7,                 // giờ (VN) bắt đầu được chia trong ngày — server & trình duyệt chỉ chia khi đã qua giờ này
    teamMembers:{},            // teamId -> [tên] danh sách thành viên đã gộp 1-người-nhiều-tên, UI lưu sẵn để GAS dùng đúng
    days:[1,2,3,4,5,6],        // 0=CN,1=T2..6=T7 ; ngày không tích → KHÔNG chia
    onlyUnassigned:true,       // chỉ lấy KH chưa từng chia (tránh chia lại đúng KH cũ mỗi ngày)
    dailyTotal:0,              // tổng KH/ngày (dùng khi Team chia theo %)
    teams:{},                  // teamId -> {on, mode:'count'|'pct', val}
    memberMode:{},             // teamId -> 'pct'|'count'
    members:{},                // teamId -> {tenNV: {on, val}}
    src:{ mode:'pct', vals:{} },   // chung; vals rỗng/0 hết = lấy mọi nguồn theo tỷ lệ bằng nhau
    prio:{ mode:'pct', vals:{} },
    hang:{ mode:'pct', vals:{} },   // Phan hang KH: thuong/tt/vip/super (chua cai = khong loc theo hang)
    teamSrc:{}, teamPrio:{}, teamHang:{},   // teamId -> {mode, vals} (ghi đè)
    memberSrc:{}, memberPrio:{}, memberHang:{}, // teamId -> {tenNV: {mode, vals}} (ghi đè)
    cskhEnabled:false,         // MUC RIENG: chia data CSKH-Duyen (khong dinh ty le nguon/uu tien/hang cua POS)
    cskhDays:[1,2,3,4,5,6],
    cskhTotal:0,               // tong KH CSKH/ngay (dung khi Team chia theo %)
    cskhTeams:{}, cskhMemberMode:{}, cskhMembers:{},   // cung dang teams/memberMode/members cua POS
    lastRun:'',                // YYYY-MM-DD ngày đã chạy gần nhất
    lastResult:null
  };
}


// ═════════════════════════════════════════════════════════════════════════════════════════
//  ĐỒNG BỘ CHƯƠNG TRÌNH THƯỞNG THEO 2 BẢNG CỦA KẾ TOÁN (Duyên 02/12/2026: "chương trình thưởng trên CRM y như file offline và online;
//  offline = thử việc, online = chính thức; Tourmaline phải đúng sản phẩm và đơn không bị huỷ").
//  CHÍNH THỨC (bảng "Thưởng online"): audience Online+Offline, KHÔNG thử việc. THỬ VIỆC (bảng "Thưởng offline"): audience CHỈ Thử việc + giới hạn ngày thử việc.
//  Sản phẩm (Tỳ Hưu Moon/Tour/Aqua) + Tourmaline cao cấp T21/T31: bảng nào cũng có, cùng mức → 1 CT, tích cả 3 đối tượng.
//  Hàm thuần _ktStdPlan_(programs) → {updates, adds, others, dups} để test; _bpSyncKtStandard_() = hỏi xác nhận → áp → lưu. KHÔNG xoá CT nào; CT lạ để nguyên.
// ═════════════════════════════════════════════════════════════════════════════════════════
var _KT_TYHUU_EXCLUDE_ = 'ngọc lam, lam thủy, ngọc bích, cẩm thạch, ruby, saphire, saphia, sapphire';
function _ktFold_(s){ return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase(); }
function _ktIsTourCC_(p){ return /tourmaline cao c[aấ]p/i.test(String(p && p.name || '').normalize('NFC')); }
function _ktRev_(p){ return (p.revenue && p.revenue.enabled) ? p.revenue : null; }
function _ktStdSpecs_(){
  var OFF = { online: true, offline: true, probation: false }, TV = { online: false, offline: false, probation: true }, ALL = { online: true, offline: true, probation: true };
  var noPD = function(p){ return !(p.probationDay && p.probationDay.enabled); }, isPD = function(p){ return !!(p.probationDay && p.probationDay.enabled); };
  var plain = function(p){ return !(p.product && String(p.product).trim()) && !_ktIsTourCC_(p) && !(p.tier && p.tier.enabled) && !(p.firstOrder && p.firstOrder.enabled); };
  var rev = function(scope, min, vong, pd){ return function(p){ var r = _ktRev_(p); return !!r && r.scope === scope && Number(r.min) === min && plain(p) && (scope === 'day' || (!!_bcIsVongProgram_(p)) === vong) && (pd ? isPD(p) : noPD(p)); }; };
  var revSet = function(scope, min){ return { enabled: true, scope: scope, min: min, max: '' }; };
  var prod = function(kw, excl){ return function(p){ return !!(p.product && String(p.product).trim()) && !_ktIsTourCC_(p) && kw.test(_ktFold_(p.name + ' ' + p.product)) && (!excl || !excl.test(_ktFold_(p.name + ' ' + p.product))); }; };
  var S = [];
  // ── CHÍNH THỨC (online) ──
  [[10e6, 20000, 'Đơn từ 10tr (combo 2 sản phẩm)'], [15e6, 30000, 'Đơn từ 15tr (combo 3 sản phẩm)'], [20e6, 40000, 'Đơn từ 20tr (combo 4 sản phẩm)']].forEach(function(x){
    S.push({ key: 'o' + x[0], label: 'Chính thức: ' + x[2], name: x[2], match: rev('order', x[0], false, false), set: { audience: OFF, revenue: revSet('order', x[0]), bonusAmount: x[1] } });
  });
  [[15e6, 20000], [20e6, 30000]].forEach(function(x){
    S.push({ key: 'v' + x[0], label: 'Chính thức: Bill vòng mix charm từ ' + (x[0] / 1e6) + 'tr', name: 'Bill vòng mix charm — ' + (x[0] === 15e6 ? 'đơn từ 15tr' : 'DT từ 20tr'), match: rev('order', x[0], true, false), set: { audience: OFF, revenue: revSet('order', x[0]), bonusAmount: x[1], requireProduct: 'vòng' } });
  });
  [[60e6, 50000], [100e6, 100000]].forEach(function(x){
    S.push({ key: 'd' + x[0], label: 'Chính thức: Doanh số ngày từ ' + (x[0] / 1e6) + 'tr', name: 'Thưởng doanh số/ngày — đạt từ ' + (x[0] / 1e6) + 'tr', match: rev('day', x[0], false, false), set: { audience: OFF, revenue: revSet('day', x[0]), bonusAmount: x[1] } });
  });
  // ── THỬ VIỆC (offline) ──
  S.push({ key: 'tv1', label: 'Thử việc: Đơn đầu trong ngày (ngày 1–3) 50k', name: 'GĐ1 — Đơn đầu tiên trong ngày (ngày 1-3 thử việc)', match: function(p){ return !!(p.firstOrder && p.firstOrder.enabled) && isPD(p); }, set: { audience: TV, probationDay: { enabled: true, from: 1, to: 3 }, firstOrder: { enabled: true, amount: 50000 } } });
  S.push({ key: 'tv2', label: 'Thử việc: 2/3/5 đơn mỗi ngày = 30k/50k/100k (từ ngày 4)', name: 'GĐ2 — Bậc số đơn/ngày (từ ngày 4 thử việc)', match: function(p){ return !!(p.tier && p.tier.enabled) && isPD(p); }, set: { audience: TV, probationDay: { enabled: true, from: 4, to: '' }, tier: { enabled: true, rows: [{ count: 2, bonus: 30000 }, { count: 3, bonus: 50000 }, { count: 5, bonus: 100000 }] } } });
  [[25e6, 30000], [50e6, 50000], [80e6, 100000]].forEach(function(x){
    S.push({ key: 'tvd' + x[0], label: 'Thử việc: Doanh số ngày từ ' + (x[0] / 1e6) + 'tr (từ ngày 4)', name: 'GĐ2 — Doanh số ≥' + (x[0] / 1e6) + ' triệu/ngày (từ ngày 4 thử việc)', match: rev('day', x[0], false, true), set: { audience: TV, probationDay: { enabled: true, from: 4, to: '' }, revenue: revSet('day', x[0]), bonusAmount: x[1] } });
  });
  // ── DÙNG CHUNG chính thức + thử việc (cùng mức ở cả 2 bảng) ──
  var NOTE_EX = 'Không áp dụng cho Tỳ Hưu chế tác từ chất liệu Ngọc (Ngọc Lam, Ngọc Bích, Ngọc Cẩm Thạch B), Ruby, Saphire.';
  S.push({ key: 'thm', label: 'Chung: Tỳ Hưu Thiên Lộc Moon 10k/SP', name: 'Tỳ Hưu Thiên Lộc Moon', match: prod(/moon/), set: { audience: ALL, bonusAmount: 10000, excludeProduct: _KT_TYHUU_EXCLUDE_, exclusionNote: NOTE_EX }, init: { product: 'tỳ hưu thiên lộc+moon, thmoon', dateFrom: '2026-08-20' } });
  S.push({ key: 'tht', label: 'Chung: Tỳ Hưu Thiên Lộc Tourmaline Hồng/Xanh 8k/SP', name: 'Tỳ Hưu Thiên Lộc Tourmaline (Hồng/Xanh)', match: prod(/tour/), set: { audience: ALL, bonusAmount: 8000, excludeProduct: _KT_TYHUU_EXCLUDE_, exclusionNote: NOTE_EX }, init: { product: 'tỳ hưu thiên lộc+tour, tỳ hưu thiên lộc+tourmaline', dateFrom: '2026-08-20' } });
  S.push({ key: 'tha', label: 'Chung: Tỳ Hưu Thiên Lộc Aquamarine 8k/SP', name: 'Tỳ Hưu Thiên Lộc Aquamarine', match: prod(/aqua/), set: { audience: ALL, bonusAmount: 8000, excludeProduct: _KT_TYHUU_EXCLUDE_, exclusionNote: NOTE_EX }, init: { product: 'tỳ hưu thiên lộc+aqua, tỳ hưu thiên lộc+aquamarine', dateFrom: '2026-08-20' } });
  [[21.5e6, 100000, '21tr500'], [31.5e6, 200000, '31tr500']].forEach(function(x){
    S.push({ key: 'tc' + x[0], label: 'Chung: Tourmaline cao cấp đơn từ ' + x[2] + ' (' + (x[1] / 1000) + 'k) — đúng sản phẩm + không huỷ', name: 'Tourmaline cao cấp — đơn từ ' + x[2],
      match: function(p){ var r = _ktRev_(p); return _ktIsTourCC_(p) && !!r && Number(r.min) === x[0]; },
      set: { audience: ALL, revenue: revSet('order', x[0]), bonusAmount: x[1], requireProduct: (typeof BC_TOUR_CAO_CAP_KW_ !== 'undefined' ? BC_TOUR_CAO_CAP_KW_ : 'nhẫn tour trơn cao cấp'), excludeCancelled: true, dateFrom: '2026-09-21',
        extraNote: 'Chỉ tính đơn có đúng sản phẩm "Nhẫn Tour trơn cao cấp" hoặc "Mặt cổ Tour cao cấp"; mốc xét theo giá niêm yết trước giảm.', exclusionNote: 'Không áp dụng cho đơn phát sinh huỷ/hoàn (khách huỷ đơn thì không ghi nhận thưởng).' } });
  });
  return S;
}
function _ktSame_(a, b){ return JSON.stringify(a) === JSON.stringify(b); }
// Bộ từ khoá sản phẩm đã chuẩn hoá (bỏ dấu, tách dấu phẩy, sắp xếp) — để biết 2 CT sản phẩm có THỰC SỰ cùng 1 thứ không.
function _ktProdSet_(p){ return String(p && p.product || '').split(',').map(function(x){ return _ktFold_(x).replace(/\s+/g, ' ').trim(); }).filter(Boolean).sort().join('|'); }
// CT trùng được XOÁ TỰ ĐỘNG chỉ khi chắc chắn là bản sao: CT theo giá trị đơn / doanh số / số đơn / đơn đầu (khớp chuẩn đã đủ định danh) → luôn an toàn;
// CT theo SẢN PHẨM (Moon/Tour/Aqua) chỉ khi cùng bộ từ khoá sản phẩm (tránh xoá nhầm "Tour Hồng" vs "Tour Xanh" cài riêng).
function _ktDupSafe_(sp, keep, dup){ return (sp.init && sp.init.product) ? (_ktProdSet_(keep) === _ktProdSet_(dup)) : true; }
function _ktStdPlan_(programs){
  var specs = _ktStdSpecs_(), used = {}, plan = { updates: [], adds: [], dups: [], others: [] };
  var progs = (programs || []).slice();
  specs.forEach(function(sp){
    var hits = progs.filter(function(p, i){ return !used[i] && !_bonusHasSrcFilter_(p) && sp.match(p); });   // CT có lọc NGUỒN (vd thưởng CSKH Duyên) không phải CT chuẩn KT: không khớp/sửa/xoá trùng
    if (!hits.length){ plan.adds.push({ spec: sp }); return; }
    var p = hits[0]; progs.forEach(function(q, i){ if (q === p) used[i] = true; });
    hits.slice(1).forEach(function(q){ progs.forEach(function(r, i){ if (r === q) used[i] = true; }); plan.dups.push({ spec: sp, name: q.name, program: q, safe: _ktDupSafe_(sp, p, q) }); });
    var changes = [], next = {};
    Object.keys(sp.set).forEach(function(k){ if (!_ktSame_(p[k], sp.set[k])) { next[k] = sp.set[k]; changes.push(k); } });
    Object.keys(sp.init || {}).forEach(function(k){ if (!p[k] || !String(p[k]).trim()){ next[k] = sp.init[k]; changes.push(k); } });
    if (_ktIsTourCC_(p) && p.dateFrom && p.dateFrom !== sp.set.dateFrom){ /* giữ ngày KT đặt tay nếu khác: dateFrom nằm trong sp.set nên đã ghi đè — chủ ý theo bảng KT */ }
    if (changes.length) plan.updates.push({ spec: sp, program: p, next: next, changes: changes }); else plan.updates.push({ spec: sp, program: p, next: {}, changes: [] });
  });
  progs.forEach(function(p, i){ if (!used[i]) plan.others.push(p); });
  return plan;
}
function _ktApplyPlan_(plan, programs){
  plan.updates.forEach(function(u){ if (u.changes.length) Object.assign(u.program, u.next); });
  // Dọn CT TRÙNG (bản sao của CT chuẩn — vd bấm "Tạo mẫu" 2 lần): giữ bản đầu, xoá bản sao chắc chắn. Nguyên nhân thưởng bị nhân đôi.
  (plan.dups || []).forEach(function(d){ if (!d.safe) return; var i = programs.indexOf(d.program); if (i >= 0) programs.splice(i, 1); });
  plan.adds.forEach(function(a, i){
    var p = _bpNewProgram(); p.id = 'bp_' + Date.now() + '_' + i + '_' + Math.floor(Math.random() * 1000);
    Object.assign(p, { name: a.spec.name, extraNote: '', exclusionNote: '' }, a.spec.init || {}, a.spec.set); programs.push(p);
  });
  return programs;
}
async function _bpSyncKtStandard_(){
  var plan = _ktStdPlan_(BONUS_PROGRAMS), chg = plan.updates.filter(function(u){ return u.changes.length; }), ok = plan.updates.length - chg.length, nDup = plan.dups.filter(function(d){ return d.safe; }).length;
  var msg = 'Đồng bộ chương trình thưởng theo 2 bảng kế toán (Thưởng online = chính thức, Thưởng offline = thử việc)?\n\n' +
    '• Giữ nguyên (đã đúng): ' + ok + ' CT\n• Sửa: ' + chg.length + ' CT' + (chg.length ? ' — ' + chg.map(function(u){ return (u.program.name || u.spec.name) + ' [' + u.changes.join(', ') + ']'; }).join('; ') : '') +
    '\n• Thêm mới: ' + plan.adds.length + ' CT' + (plan.adds.length ? ' — ' + plan.adds.map(function(a){ return a.spec.name; }).join('; ') : '') +
    '\n• CT khác KHÔNG có trong bảng KT (để nguyên): ' + plan.others.length + (plan.others.length ? ' — ' + plan.others.map(function(p){ return p.name || '(chưa đặt tên)'; }).join('; ') : '') +
    (plan.dups.filter(function(d){ return d.safe; }).length ? '\n• 🧹 XOÁ CT TRÙNG (bản sao — giữ 1 bản, tránh thưởng bị nhân đôi): ' + plan.dups.filter(function(d){ return d.safe; }).map(function(d){ return d.name; }).join('; ') : '') +
    (plan.dups.filter(function(d){ return !d.safe; }).length ? '\n• ⚠ CT có thể trùng nhưng KHÁC từ khoá sản phẩm (để nguyên, kiểm tra tay): ' + plan.dups.filter(function(d){ return !d.safe; }).map(function(d){ return d.name; }).join('; ') : '');
  if (!chg.length && !plan.adds.length && !nDup){ toast('✓ Chương trình thưởng đã khớp 2 bảng kế toán — không cần sửa.'); return; }
  if (!(await uiConfirm(msg))) return;
  _ktApplyPlan_(plan, BONUS_PROGRAMS);
  await saveBonusPrograms();
  _renderBonusProgramsModal();
  toast('✓ Đã đồng bộ: sửa ' + chg.length + ', thêm ' + plan.adds.length + ', xoá ' + nDup + ' CT trùng.');
}


// ═════════════════════════════════════════════════════════════════════════════════════════
//  MÀN HÌNH RIÊNG "🏆 THƯỞNG SALE" (Duyên 02/12/2026: "đưa phân loại thưởng thử việc/chính thức + cài thưởng ra 1 màn hình riêng";
//  "file offline dành riêng cho Sale thử việc; online = chính thức"). Tiền tố _tb. Mở: Settings → 🏆 Thưởng Sale (hoặc menu Tác vụ báo cáo).
//  BƯỚC A = tab "👥 Phân loại Sale". Tab Chương trình thưởng / Nhóm sản phẩm thêm ở các bước sau (cùng màn).
//  Phân loại ghi qua ĐÚNG kho cũ: SALE_CHANNELS (đội hiện tại) + SALE_CHANNEL_PERIODS (mốc ngày, js/62) → báo cáo/thưởng không đổi cách đọc.
// ═════════════════════════════════════════════════════════════════════════════════════════
var _tb = { tab: 'sale', q: '', f: 'all', saleOpen: true };
function _tbTeamDefault_(){ var t = (typeof _scpTeamGroups_ === 'function') ? _scpTeamGroups_() : []; return t.length ? t[0].key : 'online'; }
function _tbSaleToday_(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
// Mô hình 1 người: {stage:''|'ct'|'tv', team, bonusFrom, ctFrom, ctTeam, complex}
function _tbModel_(name){
  var list = _scpGroupListOf_(name), m = { stage: '', team: '', tvFrom: '', bonusFrom: '', ctFrom: '', ctTeam: '', complex: false, n: list.length };
  var isTv = function(e){ return e && e.channel === 'probation'; };
  if (!list.length){ var cur = _saleChannelOf_(name) || ''; if (cur){ m.stage = (cur === 'probation') ? 'tv' : 'ct'; m.team = cur === 'probation' ? '' : cur; } return m; }
  if (list.length === 1){
    if (isTv(list[0])){ m.stage = 'tv'; m.tvFrom = list[0].from || ''; m.bonusFrom = list[0].bonusFrom || ''; if (m.tvFrom) m.ctFrom = _bcAddMonthYmd_(m.tvFrom, 1); }
    else if (list[0].channel){ m.stage = 'ct'; m.team = list[0].channel; if (list[0].from) m.complex = true; }
    else m.complex = true;
    return m;
  }
  if (list.length === 2 && isTv(list[0]) && list[1].channel && !isTv(list[1])){
    var today = _tbSaleToday_(); m.stage = (list[1].from && list[1].from <= today) ? 'ct' : 'tv'; m.tvFrom = list[0].from || ''; m.bonusFrom = list[0].bonusFrom || ''; m.ctFrom = list[1].from || ''; m.ctTeam = list[1].channel; m.team = list[1].channel; return m;
  }
  m.complex = true; var c = _saleChannelOn_(name, _tbSaleToday_()); m.stage = !c ? '' : (c === 'probation' ? 'tv' : 'ct'); m.team = (c && c !== 'probation') ? c : ''; return m;
}
// Danh sách mốc cần lưu từ 1 mô hình (hàm thuần, test được)
function _tbPeriodsOf_(m){
  if (m.stage === 'tv'){ var l = [{ from: m.tvFrom || '', channel: 'probation' }]; if (m.bonusFrom) l[0].bonusFrom = m.bonusFrom; var cf = m.tvFrom ? _bcAddMonthYmd_(m.tvFrom, 1) : (m.ctFrom || ''); if (cf) l.push({ from: cf, channel: m.ctTeam || m.team || _tbTeamDefault_() }); return l; }
  return [];
}
function _tbCommit_(name, m){
  if (typeof currentUser !== 'undefined' && currentUser.role !== 'admin'){ toast('Chỉ Admin mới phân loại Sale.'); return; }
  var ns = _scpGroupNames_(name);
  _scpSet_(name, _tbPeriodsOf_(m), ns);
  ns.forEach(function(n){
    if (m.stage === 'ct') SALE_CHANNELS[n] = m.team || _tbTeamDefault_();
    else if (m.stage === '') delete SALE_CHANNELS[n];
    /* 'tv': giữ nguyên đội hiện tại — thử việc do mốc quyết định */
  });
  saveSaleChannels(); saveSaleChannelPeriods(); _tbRender_();
}
function _tbSaleAddDays_(ymd, n){ var m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return ''; var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n)); return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2); }
function _tbEnc_(s){ return encodeURIComponent(String(s)); }
function _tbSet_(enc, field, val){
  var name = decodeURIComponent(enc), m = _tbModel_(name);
  if (m.complex && field !== 'open'){ toast('Người này có nhiều mốc theo ngày — bấm "🗓 Sửa mốc" để chỉnh.'); _tbRender_(); return; }
  if (field === 'stage'){ m.stage = val; if (val === 'ct' && !m.team) m.team = _tbTeamDefault_(); if (val !== 'tv'){ m.tvFrom = ''; m.bonusFrom = ''; m.ctFrom = ''; } }
  else if (field === 'team'){ m.team = val; m.ctTeam = val; }
  else if (field === 'bonusFrom') m.bonusFrom = val;
  else if (field === 'tvFrom'){ m.tvFrom = val; if (val){ m.ctFrom = _bcAddMonthYmd_(val, 1); if (!m.bonusFrom) m.bonusFrom = val; if (!m.ctTeam) m.ctTeam = m.team || _tbTeamDefault_(); } else m.ctFrom = ''; }
  _tbCommit_(name, m);
}
function _tbOpenOld_(enc){ var name = decodeURIComponent(enc); if (typeof openSaleChannelsModal === 'function'){ openSaleChannelsModal(); if (typeof _scpToggle === 'function') setTimeout(function(){ _scpToggle(name); }, 0); } }
function _tbPeople_(){
  var names = (typeof _allCSNames === 'function' ? _allCSNames() : []).slice().sort(function(a, b){ return String(a).localeCompare(String(b), 'vi'); });
  var groups = (typeof _groupNamesByPerson === 'function') ? _groupNamesByPerson(names) : names.map(function(n){ return { names: [n], primary: n }; });
  return groups.map(function(g){ var m = _tbModel_(g.primary); return { name: g.primary, names: g.names, m: m }; });
}
function _tbSaleTabHtml_(){
  var people = _tbPeople_(), q = String(_tb.q || '').toLowerCase(), cnt = { all: people.length, tv: 0, ct: 0, none: 0 };
  people.forEach(function(p){ cnt[p.m.stage || 'none']++; });
  var list = people.filter(function(p){ return (_tb.f === 'all' || (p.m.stage || 'none') === _tb.f) && (!q || p.names.some(function(n){ return String(n).toLowerCase().indexOf(q) !== -1; })); });
  var teams = (typeof _scpTeamGroups_ === 'function') ? _scpTeamGroups_() : [];
  var chip = function(k, label){ return '<button class="btn sm' + (_tb.f === k ? ' primary' : ' secondary') + '" onclick="_tb.f=\'' + k + '\';_tbRender_()">' + label + ' (' + cnt[k] + ')</button>'; };
  var h = '<div style="font-size:13px;color:var(--muted);margin-bottom:10px"><b>Chính thức</b> = bảng "Thưởng online" của KT · <b>Thử việc</b> = bảng "Thưởng offline" (dành riêng Sale thử việc). Chọn 1 lần cho mỗi người, báo cáo thưởng tự áp đúng bảng.</div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px">' + chip('all', 'Tất cả') + chip('tv', '🔰 Thử việc') + chip('ct', '✅ Chính thức') + chip('none', '❔ Chưa phân loại') +
    '<input type="text" placeholder="🔍 Tìm tên…" value="' + esc(_tb.q || '') + '" onchange="_tb.q=this.value;_tbRender_()" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface);font-size:12.5px;width:180px"></div>';
  h += '<div style="overflow-x:auto"><table class="dash-table"><thead><tr><th>Sale</th><th style="width:150px">Giai đoạn</th><th style="min-width:230px">Chi tiết</th></tr></thead><tbody>';
  list.forEach(function(p){
    var m = p.m, e = _tbEnc_(p.name), dis = m.complex ? ' disabled' : '';
    var sel = '<select' + dis + ' onchange="_tbSet_(\'' + e + '\',\'stage\',this.value)" style="width:140px"><option value=""' + (!m.stage ? ' selected' : '') + '>— Chưa phân loại —</option><option value="tv"' + (m.stage === 'tv' ? ' selected' : '') + '>🔰 Thử việc</option><option value="ct"' + (m.stage === 'ct' ? ' selected' : '') + '>✅ Chính thức</option></select>';
    var det = '';
    if (m.stage === 'ct'){
      det = '<select' + dis + ' onchange="_tbSet_(\'' + e + '\',\'team\',this.value)" style="width:150px">' + teams.map(function(g){ return '<option value="' + esc(g.key) + '"' + (m.team === g.key ? ' selected' : '') + '>' + esc(g.label) + '</option>'; }).join('') + '</select>';
    } else if (m.stage === 'tv' || (m.ctFrom && m.stage === 'ct')){ /* hiện cả 2 mốc khi có */ }
    if (m.stage === 'tv'){
      var dt = 'padding:3px 6px;border:1px solid var(--border);border-radius:6px;background:var(--surface)';
      det = '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><label style="font-size:12px">① Bắt đầu thử việc <input type="date"' + dis + ' value="' + esc(m.tvFrom) + '" onchange="_tbSet_(\'' + e + '\',\'tvFrom\',this.value)" style="' + dt + '"></label>' +
        '<label style="font-size:12px">② Áp dụng CT thử việc từ <input type="date"' + dis + ' value="' + esc(m.bonusFrom) + '" onchange="_tbSet_(\'' + e + '\',\'bonusFrom\',this.value)" style="' + dt + '"></label>' +
        (m.tvFrom ? '<label style="font-size:12px">Sau thử việc vào đội <select' + dis + ' onchange="_tbSet_(\'' + e + '\',\'team\',this.value)" style="width:110px">' + teams.map(function(g){ return '<option value="' + esc(g.key) + '"' + ((m.ctTeam || m.team) === g.key ? ' selected' : '') + '>' + esc(g.label) + '</option>'; }).join('') + '</select></label>' : '') + '</div>' +
        '<div style="font-size:11.5px;color:var(--muted);margin-top:3px">' + (m.tvFrom ? '→ <b>Chính thức từ ' + esc(_scpFmtDate_(_bcAddMonthYmd_(m.tvFrom, 1))) + '</b> (tự động +1 tháng)' : 'Chọn ① để tự tính ngày lên chính thức') + (m.bonusFrom ? ' · <b>CT thử việc áp dụng đến hết ' + esc(_scpFmtDate_(_tbSaleAddDays_(_bcAddMonthYmd_(m.bonusFrom, 1), -1))) + '</b> (+1 tháng)' : ' · chọn ② để tính thưởng thử việc') + '</div>';
    }
    if (m.stage === 'ct' && m.ctFrom) det += ' <span style="font-size:11.5px;color:var(--muted)">(chính thức từ ' + esc(_scpFmtDate_(m.ctFrom)) + '; thử việc trước đó' + (m.bonusFrom ? ', tính thưởng từ ' + esc(_scpFmtDate_(m.bonusFrom)) : '') + ')</span>';
    if (m.complex) det += ' <span style="font-size:11.5px;color:#b45309">có ' + m.n + ' mốc theo ngày</span> <button class="btn xs" onclick="_tbOpenOld_(\'' + e + '\')">🗓 Sửa mốc</button>';
    h += '<tr><td>' + esc(p.names.join(' / ')) + (p.names.length > 1 ? ' <span style="font-size:10px;color:var(--muted)">(' + p.names.length + ' tên = 1 người)</span>' : '') + '</td><td>' + sel + '</td><td>' + det + '</td></tr>';
  });
  if (!list.length) h += '<tr><td colspan="3" style="text-align:center;color:var(--muted);padding:14px">Không có ai khớp</td></tr>';
  return h + '</tbody></table></div>';
}
function _tbHtml_(){
  var tabs = [['sale', '👥 Phân loại Sale'], ['prog', '🏆 Chương trình thưởng'], ['prod', '📦 Nhóm sản phẩm']].map(function(t){ return '<button class="btn sm' + (_tb.tab === t[0] ? ' primary' : ' secondary') + '" onclick="_tb.tab=\'' + t[0] + '\';_tbRender_()">' + t[1] + '</button>'; }).join(' ');
  return '<div class="rs-head"><button class="btn secondary sm" onclick="closeThuongSale()">← Quay lại</button><div class="rs-title">🏆 Thưởng Sale</div></div>' +
    '<div class="rs-main" style="max-width:1000px;margin:0 auto;padding:14px 16px"><div style="display:flex;gap:8px;margin-bottom:12px">' + tabs + '</div>' + (_tb.tab === 'sale' ? _tbSaleTabHtml_() : (_tb.tab === 'prog' ? _tbProgTabHtml_() : (_tb.tab === 'prod' ? _tbProdTabHtml_() : ''))) + '</div>';
}
function _tbRender_(){ var ov = document.getElementById('tb-page'); if (ov && ov.classList.contains('open')) ov.innerHTML = _tbHtml_(); }
function openThuongSale(tab){   // tab tuỳ chọn 'sale'|'prog'|'prod': menu "🏆 Chương trình thưởng" mở thẳng tab prog; không tham số = 'sale' như cũ
  if (typeof currentUser !== 'undefined' && currentUser.role !== 'admin'){ toast('Chỉ Admin mới cài thưởng Sale.'); return; }
  var ov = document.getElementById('tb-page');
  if (!ov){ ov = document.createElement('div'); ov.id = 'tb-page'; ov.className = 'rs-page'; document.body.appendChild(ov); }
  ov.classList.add('open'); document.body.classList.add('rs-open'); _tb.tab = (tab === 'prog' || tab === 'prod') ? tab : 'sale'; ov.innerHTML = _tbHtml_();
}
function closeThuongSale(){ var ov = document.getElementById('tb-page'); if (ov) ov.classList.remove('open'); document.body.classList.remove('rs-open'); }

// ── BƯỚC B: tab "🏆 Chương trình thưởng" của màn Thưởng Sale ──
// Nhóm theo ĐỐI TƯỢNG: Chính thức (bảng online) · Thử việc (bảng offline) · Dùng chung · Khác. Mỗi dòng: tích BẬT/TẮT (cờ p.disabled — engine bỏ qua, không xoá),
// tích đối tượng Chính thức / Thử việc, sửa mức tiền ngay tại dòng (CT 1 mức), ✏️ mở form đầy đủ cũ. Lưu qua saveBonusPrograms (local + Settings bonusPrograms).
function _tbProgGroup_(p){
  var a = p.audience || {}, off = !!(a.online || a.offline), tv = !!a.probation;
  if (p.sources && p.sources.length) return 'other';
  if (off && tv) return 'both'; if (tv) return 'tv'; if (off) return 'ct';
  return (p.probationDay && p.probationDay.enabled) ? 'tv' : 'other';
}
function _tbProgMech_(p){
  var m = [];
  if (p.product && String(p.product).trim()) m.push('Sản phẩm: ' + p.product);
  if (p.prodRules && p.prodRules.enabled && (p.prodRules.items || []).length) m.push('Theo mã SP (' + p.prodRules.items.length + ' mã)');
  if (p.revenue && p.revenue.enabled){ var mn = Number(p.revenue.min) || 0; m.push((p.revenue.scope === 'day' ? 'Doanh số ngày ≥ ' : 'Đơn ≥ ') + (mn >= 1e6 ? (mn / 1e6).toString().replace('.', ',') + 'tr' : mn)); }
  if (p.tier && p.tier.enabled) m.push('Số đơn/ngày: ' + (p.tier.rows || []).map(function(r){ return r.count + ' đơn = ' + Math.round((Number(r.bonus) || 0) / 1000) + 'k'; }).join(' · '));
  if (p.firstOrder && p.firstOrder.enabled) m.push('Đơn đầu trong ngày = ' + Math.round((Number(p.firstOrder.amount) || 0) / 1000) + 'k');
  if (p.probationDay && p.probationDay.enabled) m.push('ngày thử việc ' + (p.probationDay.from || 1) + '→' + (p.probationDay.to || '∞'));
  if (_ktIsTourCC_(p) || (p.requireProduct && String(p.requireProduct).trim() && !_bcIsVongProgram_(p))) m.push('đúng SP: ' + (p.requireProduct || (typeof BC_TOUR_CAO_CAP_KW_ !== 'undefined' ? BC_TOUR_CAO_CAP_KW_ : '')));
  if (typeof _bcNoCancel_ === 'function' && _bcNoCancel_(p)) m.push('loại đơn huỷ');
  return m.join(' · ') || 'chưa cài cơ chế';
}
function _tbProgById_(id){ return BONUS_PROGRAMS.find(function(x){ return x.id === id; }); }
function _tbProgSet_(id, field, val){
  if (typeof currentUser !== 'undefined' && currentUser.role !== 'admin'){ toast('Chỉ Admin mới cài thưởng.'); return; }
  var p = _tbProgById_(id); if (!p) return;
  if (field === 'on') p.disabled = !val;
  else if (field === 'ct'){ p.audience = Object.assign({ online: false, offline: false, probation: false }, p.audience || {}, { online: !!val, offline: !!val }); }
  else if (field === 'tv'){ p.audience = Object.assign({ online: false, offline: false, probation: false }, p.audience || {}, { probation: !!val }); }
  else if (field === 'amount'){ var n = Number(String(val).replace(/[^\d]/g, '')); if (isFinite(n)) p.bonusAmount = n; }
  saveBonusPrograms(); _tbRender_();
}
function _tbProgEdit_(id){ if (typeof openBonusProgramsModal !== 'function') return; openBonusProgramsModal(); var p = _tbProgById_(id); if (!p) return; _bpEditingId = id; _bpDraft = _bpNormalize_(JSON.parse(JSON.stringify(p))); _renderBonusProgramsModal(); }
function _tbProgTabHtml_(){
  var G = [['ct', '✅ CHÍNH THỨC — bảng "Thưởng online"'], ['tv', '🔰 THỬ VIỆC — bảng "Thưởng offline"'], ['both', '🔗 DÙNG CHUNG chính thức + thử việc'], ['other', '❔ Khác (không có trong bảng KT / theo nguồn / chưa chọn đối tượng)']];
  var h = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px"><button class="btn sm primary" onclick="_bpSyncKtStandard_()" title="Soát toàn bộ CT với 2 bảng KT, thêm CT còn thiếu">🔄 Đồng bộ theo bảng KT</button>' +
    '<button class="btn sm secondary" onclick="openBonusProgramsModal()">➕ Thêm / sửa chi tiết (form đầy đủ)</button></div>' +
    '<div style="font-size:12.5px;color:var(--muted);margin-bottom:10px">Tích <b>Bật</b> để CT chạy; bỏ tích = tạm tắt (không xoá). Tích <b>Chính thức</b> / <b>Thử việc</b> để chọn nhóm Sale được nhận. Sửa mức tiền ngay tại dòng.</div>';
  G.forEach(function(g){
    var list = BONUS_PROGRAMS.filter(function(p){ return _tbProgGroup_(p) === g[0]; });
    if (!list.length) return;
    h += '<div style="font-weight:700;margin:14px 0 6px">' + g[1] + ' <span style="font-weight:400;color:var(--muted);font-size:12px">(' + list.length + ')</span></div>' +
      '<div style="overflow-x:auto"><table class="dash-table"><thead><tr><th style="width:44px">Bật</th><th>Chương trình</th><th>Cơ chế</th><th style="width:110px">Mức (đ)</th><th style="width:70px">Chính thức</th><th style="width:70px">Thử việc</th><th style="width:60px"></th></tr></thead><tbody>';
    list.forEach(function(p){
      var a = p.audience || {}, single = !(p.tier && p.tier.enabled) && !(p.firstOrder && p.firstOrder.enabled) && !(p.prodRules && p.prodRules.enabled), off = p.disabled ? ' style="opacity:.5"' : '';
      h += '<tr' + off + '><td style="text-align:center"><input type="checkbox" ' + (p.disabled ? '' : 'checked ') + 'onchange="_tbProgSet_(\'' + esc(p.id) + '\',\'on\',this.checked)"></td>' +
        '<td><b>' + esc(p.name || '(chưa đặt tên)') + '</b>' + (p.dateFrom || p.dateTo ? '<div style="font-size:11px;color:var(--muted)">' + esc(p.dateFrom || '…') + ' → ' + esc(p.dateTo || 'không giới hạn') + '</div>' : '') + '</td>' +
        '<td style="font-size:11.5px">' + esc(_tbProgMech_(p)) + '</td>' +
        '<td>' + (single ? '<input type="text" inputmode="numeric" value="' + esc(String(p.bonusAmount === '' || p.bonusAmount == null ? '' : p.bonusAmount)) + '" onchange="_tbProgSet_(\'' + esc(p.id) + '\',\'amount\',this.value)" style="width:90px;padding:3px 6px;border:1px solid var(--border);border-radius:6px;background:var(--surface);text-align:right">' : '<span style="font-size:11px;color:var(--muted)">xem cơ chế</span>') + '</td>' +
        '<td style="text-align:center"><input type="checkbox" ' + ((a.online || a.offline) ? 'checked ' : '') + 'onchange="_tbProgSet_(\'' + esc(p.id) + '\',\'ct\',this.checked)"></td>' +
        '<td style="text-align:center"><input type="checkbox" ' + (a.probation ? 'checked ' : '') + 'onchange="_tbProgSet_(\'' + esc(p.id) + '\',\'tv\',this.checked)"></td>' +
        '<td><button class="btn xs" onclick="_tbProgEdit_(\'' + esc(p.id) + '\')">✏️</button></td></tr>';
    });
    h += '</tbody></table></div>';
  });
  if (!BONUS_PROGRAMS.length) h += '<div style="text-align:center;color:var(--muted);padding:20px">Chưa có chương trình thưởng nào — bấm "🔄 Đồng bộ theo bảng KT" để tạo đủ bộ chuẩn.</div>';
  return h;
}

// ── BƯỚC C: tab "📦 Nhóm sản phẩm" — gợi ý MÃ SẢN PHẨM CHUẨN cho từng nhóm thưởng theo sản phẩm (Tỳ Hưu Moon/Tour/Aqua, Tourmaline cao cấp) để tích/bỏ ──
// Danh sách mã lấy từ GAS action donProducts (mã + tên + đã bán). Gợi ý = tên khớp từ khoá của CT (trừ chất liệu bị loại). Lưu → p.productCodes (engine đếm theo MÃ thay cho từ khoá tên;
// CT theo giá trị đơn: đơn phải có ≥1 mã). Bỏ hết mã → quay lại từ khoá tên cũ.
var _tbP = { list: null, loading: false, err: '', draft: {}, q: {} };
async function _tbLoadProducts_(force){
  if (_tbP.loading || (_tbP.list && !force)) return;
  if (typeof gsUrl === 'undefined' || !gsUrl){ _tbP.err = 'Chưa kết nối Google Apps Script.'; return; }
  _tbP.loading = true; _tbP.err = ''; _tbRender_();
  try {
    var r = await fetch(gsUrl + (gsUrl.indexOf('?') > -1 ? '&' : '?') + 'action=donProducts', { redirect: 'follow' }), j = await r.json();
    if (j && j.ok && Array.isArray(j.products)) _tbP.list = j.products; else _tbP.err = (j && j.error) || 'GAS chưa có action donProducts — deploy lại bản GAS mới nhất.';
  } catch (e){ _tbP.err = 'Không tải được danh sách sản phẩm (' + ((e && e.message) || e) + ').'; }
  _tbP.loading = false; _tbRender_();
}
// CT thuộc nhóm "theo sản phẩm": có từ khoá SP, hoặc Tourmaline cao cấp, hoặc đã tích mã
function _tbCodeProgs_(){ return BONUS_PROGRAMS.filter(function(p){ return (p.product && String(p.product).trim()) || _ktIsTourCC_(p) || (typeof _bcCodes_ === 'function' && _bcCodes_(p).length); }); }
function _tbKwOf_(p){ return _ktIsTourCC_(p) ? ((typeof BC_TOUR_CAO_CAP_KW_ !== 'undefined') ? BC_TOUR_CAO_CAP_KW_ : 'nhẫn tour trơn cao cấp') : (p.product || ''); }
// Mã gợi ý cho 1 CT (hàm thuần): tên SP khớp từ khoá (+ loại trừ)
function _tbSuggest_(p, products){
  var kw = _tbKwOf_(p), ex = _ktIsTourCC_(p) ? '' : (p.excludeProduct || '');
  return (products || []).filter(function(x){ return kw && _bonusProductQty_(String(x.name || ''), kw, '', ex).matched; });
}
function _tbDraftOf_(p){
  if (_tbP.draft[p.id]) return _tbP.draft[p.id];
  var cur = (typeof _bcCodes_ === 'function') ? _bcCodes_(p) : [], d = {};
  (cur.length ? cur : _tbSuggest_(p, _tbP.list).map(function(x){ return String(x.code).toLowerCase(); })).forEach(function(c){ d[c] = true; });
  return (_tbP.draft[p.id] = d);
}
function _tbCodeTick_(id, enc, on){ var p = _tbProgById_(id); if (!p) return; var d = _tbDraftOf_(p), c = decodeURIComponent(enc).toLowerCase(); if (on) d[c] = true; else delete d[c]; _tbRender_(); }
function _tbCodeQ_(id, v){ _tbP.q[id] = v; _tbRender_(); }
function _tbCodeSave_(id){
  if (typeof currentUser !== 'undefined' && currentUser.role !== 'admin'){ toast('Chỉ Admin mới cài thưởng.'); return; }
  var p = _tbProgById_(id); if (!p) return; var d = _tbDraftOf_(p), codes = Object.keys(d);
  if (codes.length){ p.productCodes = codes; } else delete p.productCodes;
  delete _tbP.draft[id]; saveBonusPrograms(); _tbRender_();
  toast(codes.length ? '✓ Đã lưu ' + codes.length + ' mã cho "' + (p.name || '') + '" — thưởng đếm theo MÃ.' : '✓ Đã bỏ mã — "' + (p.name || '') + '" quay lại khớp theo từ khoá tên.');
}
function _tbCodeReset_(id){ delete _tbP.draft[id]; _tbRender_(); }
function _tbProdTabHtml_(){
  if (!_tbP.list && !_tbP.loading && !_tbP.err) setTimeout(_tbLoadProducts_, 0);
  var progs = _tbCodeProgs_();
  var h = '<div style="font-size:12.5px;color:var(--muted);margin-bottom:10px">Mỗi nhóm thưởng theo sản phẩm có sẵn <b>gợi ý mã sản phẩm chuẩn</b> (tên khớp từ khoá). <b>Tích / bỏ tích</b> từng mã rồi bấm <b>Lưu mã</b>: thưởng sẽ đếm đúng theo mã đó. Bỏ hết mã = quay lại khớp theo từ khoá tên. ' +
    '<button class="btn xs" onclick="_tbLoadProducts_(true)">⟳ Tải lại danh sách sản phẩm</button></div>';
  if (_tbP.loading) return h + '<div style="padding:14px;color:var(--muted)">Đang tải danh sách sản phẩm…</div>';
  if (_tbP.err) return h + '<div style="color:#b91c1c;padding:8px">⚠ ' + esc(_tbP.err) + ' <button class="btn sm" onclick="_tbLoadProducts_(true)">Thử lại</button></div>';
  if (!_tbP.list) return h;
  if (!progs.length) return h + '<div style="padding:14px;color:var(--muted)">Chưa có CT thưởng theo sản phẩm — sang tab 🏆 Chương trình thưởng → 🔄 Đồng bộ theo bảng KT để tạo đủ bộ.</div>';
  progs.forEach(function(p){
    var d = _tbDraftOf_(p), sug = _tbSuggest_(p, _tbP.list), sugSet = {}; sug.forEach(function(x){ sugSet[String(x.code).toLowerCase()] = true; });
    var q = String(_tbP.q[p.id] || '').toLowerCase(), saved = (typeof _bcCodes_ === 'function') ? _bcCodes_(p) : [];
    var extra = q ? _tbP.list.filter(function(x){ return !sugSet[String(x.code).toLowerCase()] && (String(x.code) + ' ' + String(x.name)).toLowerCase().indexOf(q) !== -1; }).slice(0, 30) : [];
    var ticked = Object.keys(d).filter(function(c){ return !sugSet[c] && !extra.some(function(x){ return String(x.code).toLowerCase() === c; }); });
    var row = function(x, tag){ var c = String(x.code).toLowerCase(); return '<label style="display:flex;gap:8px;font-size:12px;padding:2px 0;cursor:pointer"><input type="checkbox" ' + (d[c] ? 'checked ' : '') + 'onchange="_tbCodeTick_(\'' + esc(p.id) + '\',\'' + _tbEnc_(x.code) + '\',this.checked)"><span><b>' + esc(x.name || '(chưa rõ tên)') + '</b> <span style="color:var(--muted)">— mã ' + esc(x.code) + (x.qty != null ? ' · đã bán ' + esc(String(Math.round(x.qty * 10) / 10)) : '') + '</span>' + (tag || '') + '</span></label>'; };
    h += '<div style="border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-bottom:12px' + (p.disabled ? ';opacity:.55' : '') + '">' +
      '<div style="font-weight:700">' + esc(p.name || '') + ' <span style="font-weight:400;color:var(--muted);font-size:12px">— từ khoá tên: ' + esc(_tbKwOf_(p)) + '</span></div>' +
      '<div style="font-size:11.5px;color:var(--muted);margin:3px 0 6px">' + (saved.length ? '✅ Đang đếm theo <b>' + saved.length + ' mã</b> đã lưu' : '⚪ Đang khớp theo <b>từ khoá tên</b> (chưa lưu mã)') + ' · gợi ý ' + sug.length + ' mã · đang tích ' + Object.keys(d).length + '</div>' +
      '<div style="max-height:200px;overflow:auto;border:1px solid var(--border);border-radius:8px;padding:6px;margin-bottom:6px">' +
      (sug.length ? sug.map(function(x){ return row(x, ' <span style="font-size:10.5px;color:#15803d">gợi ý</span>'); }).join('') : '<div style="font-size:12px;color:var(--muted)">Không thấy sản phẩm nào khớp từ khoá — gõ tìm thêm bên dưới.</div>') +
      ticked.map(function(c){ var m = _tbP.list.find(function(x){ return String(x.code).toLowerCase() === c; }) || { code: c, name: '' }; return row(m, ' <span style="font-size:10.5px;color:#b45309">thêm tay</span>'); }).join('') +
      extra.map(function(x){ return row(x, ''); }).join('') + '</div>' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input type="text" placeholder="🔍 Tìm thêm mã / tên sản phẩm…" value="' + esc(_tbP.q[p.id] || '') + '" onchange="_tbCodeQ_(\'' + esc(p.id) + '\',this.value)" style="padding:4px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface);font-size:12px;width:230px">' +
      '<button class="btn sm primary" onclick="_tbCodeSave_(\'' + esc(p.id) + '\')">💾 Lưu mã</button><button class="btn sm secondary" onclick="_tbCodeReset_(\'' + esc(p.id) + '\')">Hoàn tác</button></div></div>';
  });
  return h;
}

// ═════════════════════════════════════════════════════════════════════════════════════════
//  THƯỞNG RIÊNG NGUỒN "CSKH DUYÊN" (Duyên 02/12/2026, ảnh "Cửa hàng Phạm Thu Hiền — Mức thưởng"): đơn thuộc nguồn CSKH Duyên được thưởng THÊM theo GIÁ TRỊ ĐƠN.
//  7 CT theo bậc: 950k–<3tr 50k · 3–<5tr 70k · 5–<10tr 100k · 10–<15tr 150k · 15–<20tr 200k · 20–<25tr 250k · ≥25tr 300k. Mỗi CT = revenue theo ĐƠN (min..max, max tính ĐẾN HẾT nên "dưới 3tr" = 2.999.999)
//  + p.sources = tên nguồn đơn CSKH (áp chung mọi Sale, không xét đối tượng). Chương trình thường còn lại giữ nguyên; 1 bill chỉ nhận 1 CT bill (mức cao nhất) nên đơn CSKH ăn bậc CSKH.
//  _cskhPlan_ là hàm THUẦN (test được): chạy lại bao nhiêu lần cũng không nhân đôi — CT có sẵn (tên bắt đầu "CSKH Duyên — ") được sửa cho đúng bậc/nguồn.
// ═════════════════════════════════════════════════════════════════════════════════════════
var _CSKH_PREFIX_ = 'CSKH Duyên — ';
function _cskhSpecs_(){
  return [[950000, 2999999, 50000, 'đơn từ 950k đến dưới 3tr'], [3000000, 4999999, 70000, 'đơn từ 3tr đến dưới 5tr'], [5000000, 9999999, 100000, 'đơn từ 5tr đến dưới 10tr'],
    [10000000, 14999999, 150000, 'đơn từ 10tr đến dưới 15tr'], [15000000, 19999999, 200000, 'đơn từ 15tr đến dưới 20tr'], [20000000, 24999999, 250000, 'đơn từ 20tr đến dưới 25tr'],
    [25000000, '', 300000, 'đơn từ 25tr trở lên']].map(function(x){ return { min: x[0], max: x[1], amount: x[2], name: _CSKH_PREFIX_ + x[3] }; });
}
function _cskhPlan_(programs, sources){
  var plan = { adds: [], updates: [] }, srcs = (sources || []).slice();
  var mine = (programs || []).filter(function(p){ return String((p && p.name) || '').normalize('NFC').indexOf(_CSKH_PREFIX_) === 0; });
  _cskhSpecs_().forEach(function(sp){
    var p = mine.filter(function(q){ return q.revenue && Number(q.revenue.min) === sp.min; })[0];
    if (!p){ plan.adds.push(sp); return; }
    var ch = [];
    if (!(p.revenue && p.revenue.enabled && p.revenue.scope === 'order' && String(p.revenue.max == null ? '' : p.revenue.max) === String(sp.max))) ch.push('mốc doanh thu');
    if (Number(p.bonusAmount) !== sp.amount) ch.push('mức thưởng');
    if (JSON.stringify((p.sources || []).map(_bonusNormSrc_).sort()) !== JSON.stringify(srcs.map(_bonusNormSrc_).sort())) ch.push('nguồn');
    plan.updates.push({ spec: sp, program: p, changes: ch });
  });
  return plan;
}
function _cskhApplyPlan_(plan, programs, sources){
  plan.updates.forEach(function(u){
    if (!u.changes.length) return; var p = u.program;
    p.revenue = { enabled: true, scope: 'order', min: u.spec.min, max: u.spec.max }; p.bonusAmount = u.spec.amount; p.sources = (sources || []).slice();
  });
  plan.adds.forEach(function(sp, i){
    var p = _bpNewProgram(); p.id = 'bp_' + Date.now() + '_cskh' + i + '_' + Math.floor(Math.random() * 1000);
    Object.assign(p, { name: sp.name, revenue: { enabled: true, scope: 'order', min: sp.min, max: sp.max }, bonusAmount: sp.amount, sources: (sources || []).slice() }); programs.push(p);
  });
  return programs;
}
// Tên nguồn đơn CSKH Duyên trong dữ liệu (chứa "cskh", ưu tiên có cả "duyên"); không thấy thì hỏi gõ tay.
function _cskhFindSources_(opts){
  var c = (opts || []).filter(function(n){ return /cskh/.test(_ktFold_(n)); }), d = c.filter(function(n){ return /duyen/.test(_ktFold_(n)); });
  return d.length ? d : c;
}
async function _bpSeedCskhDuyen_(){
  if (typeof currentUser !== 'undefined' && currentUser.role !== 'admin'){ toast('Chỉ Admin mới cài chương trình thưởng.'); return; }
  try { if (!(_srState && _srState.nguonOptions && _srState.nguonOptions.length) && typeof _srLoadOptions === 'function') await _srLoadOptions(); } catch(e){}
  var srcs = _cskhFindSources_((_srState && _srState.nguonOptions) || []);
  if (!srcs.length){
    var typed = window.prompt('Không thấy nguồn đơn nào chứa "CSKH" trong dữ liệu. Gõ ĐÚNG tên nguồn đơn CSKH Duyên (ví dụ: CSKH Duyên):', 'CSKH Duyên');
    if (!typed || !String(typed).trim()) return; srcs = [String(typed).trim()];
  }
  var plan = _cskhPlan_(BONUS_PROGRAMS, srcs), chg = plan.updates.filter(function(u){ return u.changes.length; });
  if (!plan.adds.length && !chg.length){ toast('✓ Thưởng nguồn CSKH Duyên đã đủ 7 bậc và đúng nguồn.'); return; }
  var msg = 'Thưởng riêng nguồn CSKH Duyên (theo giá trị đơn: 950k→50k … ≥25tr→300k)\n\n• Nguồn đơn áp dụng: ' + srcs.join(', ') + '\n• Thêm mới: ' + plan.adds.length + ' CT\n• Sửa: ' + chg.length + ' CT' + (chg.length ? ' — ' + chg.map(function(u){ return u.spec.name + ' [' + u.changes.join(', ') + ']'; }).join('; ') : '') + '\n\nChương trình thường khác giữ nguyên. Tiếp tục?';
  if (!(await uiConfirm(msg))) return;
  _cskhApplyPlan_(plan, BONUS_PROGRAMS, srcs);
  await saveBonusPrograms();
  _renderBonusProgramsModal();
  toast('✓ Đã cài thưởng nguồn CSKH Duyên: thêm ' + plan.adds.length + ', sửa ' + chg.length + ' CT.');
}

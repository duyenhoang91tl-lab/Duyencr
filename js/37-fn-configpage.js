// ════════════════════════════════════════════════════════════════════
//  B2 — TRANG "⚙ CẤU HÌNH" TẬP TRUNG (docs/ROADMAP-CRM-MAU.md). Chỉ Admin.
//  Ngưỡng nhắc việc lưu ở Settings (server) để MỌI máy dùng chung, mỗi lần đổi ghi AuditLog (giá trị cũ → mới):
//    ttStageHours (GAS: đơn Base kẹt giai đoạn, gas/23_TodayTasks.gs) · hmCycle (chu kỳ tái mua) · hmIdle (cảnh báo thiếu hoạt động) — 2 key sau dùng ở js/36
//  Hiện "lần chạy tự động gần nhất" (ttLastTrackedMs) + lối tắt tới Phòng ban, Tài khoản, Mẫu hỏi thăm, Trạng thái chăm sóc, Nhật ký.
// ════════════════════════════════════════════════════════════════════
var _CFG_FIELDS = [
  { key:'ttStageHours', label:'Đơn Base kẹt 1 giai đoạn quá', unit:'giờ', def:24, min:1, max:720, hint:'Hiện trong "Việc cần làm" (khung nhắc hẹn). Cần deploy GAS có gas/23_TodayTasks.gs.' },
  { key:'hmCycle',      label:'Chu kỳ tái mua mặc định',       unit:'ngày', def:30, min:1, max:365, hint:'Chip "Khách đến hạn tái mua" ở Tổng quan: mua gần nhất cách nay ≥ số ngày này.' },
  { key:'hmIdle',       label:'Cơ hội thiếu hoạt động sau',    unit:'ngày', def:7, min:1, max:90, hint:'Chip "Cơ hội thiếu hoạt động": có trạng thái chăm sóc nhưng chưa cập nhật ≥ số ngày này.' }
];
var _cfg = { vals:{}, last:0, loaded:false };

function _cfgEnsureTab(){
  if (!currentUser || currentUser.role !== 'admin') return;
  var bar = document.querySelector('#data-view .tabs'); if (!bar || document.querySelector('[data-bar-id="config"]')) return;
  var d = document.createElement('div'); d.className = 'tab'; d.id = 'v9tab-config'; d.setAttribute('data-bar-id', 'config'); d.setAttribute('data-bar-home', '.tabs');
  d.setAttribute('onclick', "switchTab('config',this)"); d.innerHTML = '⚙ Cấu hình'; bar.appendChild(d);
}
function _cfgEnsurePanel(){
  var dv = document.getElementById('data-view'); if (!dv) return null;
  var p = document.getElementById('tab-config');
  if (!p){ p = document.createElement('div'); p.id = 'tab-config'; p.className = 'main'; p.style.cssText = 'display:none;flex:1;overflow:auto;flex-direction:column'; p.innerHTML = '<div class="dash-wrap" id="cfg-wrap"></div>'; dv.appendChild(p); }
  return p;
}
async function _cfgLoad(){
  if (!gsUrl) return;
  try {
    var keys = _CFG_FIELDS.map(function(f){ return f.key; }).concat(['ttLastTrackedMs', 'bizRules', 'reportsConfig', 'bannedWordsCfg', 'resaleNotifyLookback']).join(',');
    var r = await fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=getSettings&keys=' + keys, { redirect:'follow' });
    var d = await r.json(), v = (d && d.values) || {};
    _CFG_FIELDS.forEach(function(f){ _cfg.vals[f.key] = (v[f.key] !== undefined && v[f.key] !== null && String(v[f.key]) !== '') ? Number(v[f.key]) : f.def; });
    _cfg.last = Number(v.ttLastTrackedMs) || 0; _cfg.loaded = true;
    try { if (v.bizRules) _bizApply_(JSON.parse(v.bizRules)); } catch(eB){}   // quy tắc tính doanh thu/hoa hồng (js/06)
    try { _rcApply_(v.reportsConfig ? JSON.parse(v.reportsConfig) : {}); } catch(eR){}
    try { _cfgResaleApply_(v.resaleNotifyLookback); } catch(eS){}   // thời gian báo sale cũ khi khách mua lại (mục 🔁 bên dưới)
    try { _cfgBannedApply_(v.bannedWordsCfg ? JSON.parse(v.bannedWordsCfg) : {}); } catch(eW){}   // từ cấm cấu hình được (mục 🚫 Từ cấm bên dưới)   // danh sách báo cáo bật/tắt + tên (js/06)
  } catch(e){ _CFG_FIELDS.forEach(function(f){ if (_cfg.vals[f.key] == null) _cfg.vals[f.key] = f.def; }); }
}
function _cfgFmtTime(ms){
  if (!ms) return 'chưa có lần chạy nào';
  var d = new Date(ms), p = function(n){ return (n < 10 ? '0' : '') + n; };
  return p(d.getHours()) + ':' + p(d.getMinutes()) + ' ' + p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' (' + Math.max(0, Math.round((Date.now() - ms) / 60000)) + ' phút trước)';
}
function _cfgRender(){
  var w = document.getElementById('cfg-wrap'); if (!w) return;
  var rows = _CFG_FIELDS.map(function(f){
    return '<div style="padding:10px 0;border-top:1px solid var(--border)"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><div style="flex:1;min-width:200px;font-weight:600">' + esc(f.label) + '</div>' +
      '<input type="number" id="cfg-' + f.key + '" min="' + f.min + '" max="' + f.max + '" value="' + esc(_cfg.vals[f.key] != null ? _cfg.vals[f.key] : f.def) + '" style="width:80px;padding:5px 8px;border:1px solid var(--border);border-radius:6px"> <span>' + f.unit + '</span></div>' +
      '<div style="font-size:11.5px;color:var(--muted);margin-top:3px">' + esc(f.hint) + '</div></div>';
  }).join('');
  function sc(label, js){ return '<button class="btn" onclick="' + js + '">' + label + '</button>'; }
  var _title = '<div style="font-size:18px;font-weight:700;margin-bottom:12px">⚙ Cấu hình</div>';
  var _body =
    '<div class="dash-section"><div style="font-weight:700;margin-bottom:2px">⏱ Mốc nhắc việc</div>' + rows +
    '<div style="margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn primary" id="cfg-save" onclick="_cfgSave()">💾 Lưu cấu hình</button><span style="font-size:11.5px;color:var(--muted)">Lưu lên server — mọi máy dùng chung; mỗi thay đổi ghi vào Nhật ký.</span></div></div>' +
    _cfgBizHtml_() +
    _cfgRptHtml_() +
    _cfgResaleHtml_() +
    _cfgBannedHtml_() +
    _cfgMenhHtml_() +
    '<div class="dash-section" style="margin-top:14px"><div style="font-weight:700;margin-bottom:6px">🤖 Chạy tự động</div><div style="font-size:13px">Lần theo dõi giai đoạn đơn Base gần nhất: <b>' + esc(_cfgFmtTime(_cfg.last)) + '</b></div>' +
    '<div style="font-size:11.5px;color:var(--muted);margin-top:3px">Chạy mỗi giờ trên máy chủ (trong Apps Script chạy <code>ttCaiTrigger</code> một lần để bật). Quá 2 giờ chưa chạy nghĩa là trigger đang tắt.</div></div>';
  var _short =
    '<div class="dash-section" style="margin-top:14px"><div style="font-weight:700;margin-bottom:8px">🔗 Lối tắt cài đặt</div><div style="display:flex;flex-wrap:wrap;gap:8px">' +
    sc('🏢 Phòng ban', "_cfgGoDept()") + sc('🔑 Tài khoản & quyền', "openAcctModal()") + sc('📨 Mẫu hỏi thăm sau mua', "openFuTplModal()") +
    sc('⚙ Trạng thái chăm sóc', "openCareStatusModal()") + sc('🧾 Nhật ký', "_cfgGoTab('audit')") + '</div></div>';
  // R9a: có khung chung (js/76) + trung tâm lối tắt gom nhóm (js/78) → vẽ theo khuôn; thiếu 1 trong 2 → giao diện cũ y hệt từng ký tự.
  if (typeof uiReportFrame_ === 'function' && typeof uiSettingsHub_ === 'function'){
    var _hub = '<div style="margin-top:14px"><div style="font-weight:700;margin-bottom:8px">🔗 Lối tắt cài đặt</div>' + uiSettingsHub_(_cfgHubGroups_()) + '</div>';
    w.innerHTML = uiReportFrame_({ id:'CFG', title:'⚙ Cấu hình', desc:'Chỉnh một lần, áp cho cả công ty. Mỗi lần đổi đều ghi vào Nhật ký (giá trị cũ → mới).', stats:_cfgStats_(), bodyHtml:_body + _hub });
  } else w.innerHTML = _title + _body + _short;
}
// ── R9a: thẻ số đầu trang + trung tâm lối tắt gom nhóm (hàm vẽ: js/78-settings-hub.js). Chỉ ĐỌC trạng thái có sẵn, không đổi cách lưu. ──
function _cfgStats_(){
  var out = [], now = Date.now(), last = _cfg.last, auto;
  if (!_cfg.loaded) auto = { label:'Theo dõi giai đoạn đơn', value:'Đang tải…', tone:'neutral' };
  else if (!last) auto = { label:'Theo dõi giai đoạn đơn', value:'Chưa chạy', note:'chưa có lần chạy nào', tone:'warning' };
  else if (now - last > 2 * 3600 * 1000) auto = { label:'Theo dõi giai đoạn đơn', value:'Có thể đã tắt', note:'lần cuối ' + Math.round((now - last) / 3600000) + ' giờ trước (quá 2 giờ)', tone:'danger' };
  else auto = { label:'Theo dõi giai đoạn đơn', value:'Đang chạy', note:Math.max(0, Math.round((now - last) / 60000)) + ' phút trước', tone:'success' };
  out.push(auto);
  try { out.push({ label:'Từ cấm', value:_cfgBanned.items.length + ' từ', note:_cfgBanned.useSheet ? 'dùng thêm sheet' : 'chỉ danh sách này', tone:'brand' }); } catch(e){}
  try {
    var all = (typeof _SR_DEFAULT_ITEMS_ !== 'undefined' && _SR_DEFAULT_ITEMS_) || [], hid = all.filter(function(it){ return (REPORTS_CFG[it[0]] || {}).enabled === false; }).length;
    if (all.length) out.push({ label:'Báo cáo đang ẩn', value:hid + '/' + all.length, note:hid ? 'nhân viên không thấy' : 'tất cả đang hiện', tone:hid ? 'warning' : 'success' });
  } catch(e2){}
  return out;
}
function _cfgHubGroups_(){
  var A = window._SN_ACTS || {};
  function it(k, fb, tone){
    var a = A[k], t = fb;
    try { if (a) t = (typeof a.t === 'function' ? a.t() : a.t) || fb; } catch(e){}
    return { key:k, label:t, tone:tone };
  }
  return [
    { icon:'👥', title:'Người dùng & quyền', desc:'Ai được vào, thấy gì, thuộc phòng ban nào.', items:[ it('roles', '🛡 Phân quyền'), it('dept', '🏢 Phòng ban'), it('acct', '🔑 Tài khoản đăng nhập') ] },
    { icon:'🗂', title:'Dữ liệu khách hàng', desc:'Trạng thái, trường tự tạo, hạng khách và khuyến mãi.', items:[ it('cstatus', '⚙ Tình trạng chăm sóc'), it('khstatus', '⚙ Trạng thái KH'), it('cfield', '➕ Trường tự tạo'), it('tier', '🏅 Cấu hình hạng KH'), it('promo', '🎁 Cấu hình khuyến mãi') ] },
    { icon:'🔁', title:'Quy trình & mẫu tin', desc:'Quy trình công việc, luồng lên đơn, luồng trạng thái đơn, mẫu hỏi thăm, mẫu sinh nhật.', items:[ it('taskflow', '🧩 Quy trình công việc'), it('kenhflow', '🔀 Luồng lên đơn'), it('orderflow', '🔁 Luồng trạng thái đơn'), it('thuongsale', '🏆 Thưởng Sale'), it('thuongprog', '🏆 Chương trình thưởng'), it('futpl', '📨 Mẫu hỏi thăm tự động'), it('bday', '🎂 Mẫu sinh nhật') ] },
    { icon:'🧾', title:'Nhật ký & hệ thống', desc:'Ai đổi gì, lỗi trên máy này, dọn dữ liệu đã nạp trên máy.', items:[ { key:'audit', label:'🧾 Nhật ký thay đổi' }, it('errlog', '🐞 Nhật ký lỗi (máy này)'), it('clear', '🧹 Xóa data trên máy', 'danger') ] },
    { icon:'🎨', title:'Giao diện & trợ giúp', desc:'Chế độ sáng/tối, hiệu ứng, hướng dẫn sử dụng.', items:[ it('theme', '🌙 Chế độ tối'), it('sakura', '🌸 Cánh đào rơi'), it('mascot', '🐶 Linh vật Samoyed'), it('garden', '🌼 Vườn hoa-bướm-ong'), it('help', '❓ Hướng dẫn sử dụng') ] }
  ];
}
// Nút trong trung tâm lối tắt: giữ đúng hành vi các mục cũ (Phòng ban qua _cfgGoDept, Nhật ký qua _cfgGoTab('audit')); mục còn lại gọi đúng hàm của menu bên trái (window._SN_ACTS, js/29-sidenav.js).
function _shRun_(k){
  try {
    if (k === 'audit'){ _cfgGoTab('audit'); return; }
    if (k === 'dept'){ _cfgGoDept(); return; }
    var a = (window._SN_ACTS || {})[k], fn = a && window[a.f];
    if (typeof fn !== 'function'){ toast('Chức năng chưa sẵn sàng'); return; }
    fn(a.arg);
    if (k === 'theme' || k === 'sakura' || k === 'mascot' || k === 'garden'){   // nhãn đổi theo trạng thái (sáng/tối, bật/tắt) → cập nhật ngay đúng nút này, KHÔNG vẽ lại cả trang (tránh mất chữ đang gõ ở ô khác)
      var b = document.querySelector('.sh-item[data-sh="' + k + '"]');
      if (b) b.textContent = (typeof a.t === 'function' ? a.t() : a.t);
    }
  } catch(e){ toast('Lỗi mở: ' + (e && e.message || e)); }
}
// ── QUY TẮC TÍNH DOANH THU & HOA HỒNG (bizRules) — admin tự cài, không cần sửa code. Lưu Settings 'bizRules' (JSON); backend đọc ở gas_v13.js _bizRules_(). ──
function _cfgLines_(arr){ return (arr || []).join('\n'); }
function _cfgBizHtml_(){
  var B = BIZ_RULES, ta = 'width:100%;min-height:78px;padding:6px 8px;border:1px solid var(--border);border-radius:6px;font:inherit;box-sizing:border-box';
  function row(label, ctl, hint){ return '<div style="padding:10px 0;border-top:1px solid var(--border)"><div style="font-weight:600;margin-bottom:5px">' + label + '</div>' + ctl + '<div style="font-size:11.5px;color:var(--muted);margin-top:4px">' + hint + '</div></div>'; }
  var inp = 'width:90px;padding:5px 8px;border:1px solid var(--border);border-radius:6px';
  return '<div class="dash-section" style="margin-top:14px"><div style="font-weight:700;margin-bottom:2px">📐 Quy tắc tính doanh thu &amp; hoa hồng</div>' +
    '<div style="font-size:11.5px;color:var(--muted);margin-bottom:4px">Áp cho toàn công ty (CRM + Pancake AI). Để mặc định = cách tính hiện tại; đổi xong báo cáo tính lại theo quy tắc mới ngay lần tải sau.</div>' +
    row('Ngưỡng phân loại đơn để tính hoa hồng', '<input type="number" id="cfg-biz-thr" min="0.1" step="0.5" value="' + esc(String(B.commissionThreshold / 1e6)) + '" style="' + inp + '"> triệu đồng',
      'Đơn từ mức này trở lên dùng % "đơn ≥ ngưỡng", thấp hơn dùng % "đơn &lt; ngưỡng" (% từng người/team cài ở Báo cáo E).') +
    row('Trạng thái đơn BASE bị loại khỏi doanh số', '<textarea id="cfg-biz-base" style="' + ta + '">' + esc(_cfgLines_(B.baseExcludedStatuses)) + '</textarea>',
      'Mỗi dòng 1 trạng thái (cột Trạng thái của DT TỔNG). So khớp CẢ chuỗi, không phân biệt hoa/thường/dấu. Để trống = không loại đơn nào.') +
    row('Trạng thái đơn POS bị loại khỏi doanh số', '<textarea id="cfg-biz-pos" style="' + ta + '">' + esc(_cfgLines_(B.posExcludedStatuses)) + '</textarea>',
      'Mỗi dòng 1 trạng thái (cột Trạng thái đơn của sheet "dữ liệu đơn"). Cách so khớp như trên.') +
    row('Đơn cửa hàng/quầy có gắn thẻ sale: sale được tính', '<input type="number" id="cfg-biz-quay" min="1" max="100" step="1" value="' + esc(String(Math.round(B.quayRatio * 100))) + '" style="' + inp + '"> % doanh thu đơn',
      'Phần còn lại là của quầy (30 = chia 30/70). Cũng dùng cho đơn khách hẹn qua cửa hàng.') +
    row('Nguồn đơn được coi là cửa hàng/quầy', '<textarea id="cfg-biz-qkw" style="' + ta + '">' + esc(_cfgLines_(B.quayKeywords)) + '</textarea>',
      'Mỗi dòng 1 từ khóa; Nguồn đơn CHỨA từ khóa (không phân biệt hoa/thường/dấu) thì áp tỷ lệ trên.') +
    '<div style="margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn primary" id="cfg-biz-save" onclick="_cfgBizSave()">💾 Lưu quy tắc</button>' +
    '<button class="btn" onclick="_cfgBizSave(true)">↺ Về mặc định</button><span style="font-size:11.5px;color:var(--muted)">Chỉ Admin lưu được; ghi vào Nhật ký (giá trị cũ → mới).</span></div></div>';
}
async function _cfgBizSave(reset){
  var g = function(id){ return document.getElementById(id); }, out = {};
  if (!reset){
    var thr = Number(String((g('cfg-biz-thr') || {}).value).replace(',', '.')) * 1e6, q = Number(String((g('cfg-biz-quay') || {}).value).replace(',', '.'));
    if (!(thr >= 100000)){ toast('Ngưỡng hoa hồng: nhập số triệu đồng hợp lệ (tối thiểu 0,1)'); return; }
    if (!(q >= 1 && q <= 100)){ toast('Tỷ lệ quầy: nhập từ 1 đến 100 (%)'); return; }
    var ls = function(id){ return String((g(id) || {}).value || '').split(/\n|;/).map(function(x){ return x.trim(); }).filter(Boolean); };
    out = { commissionThreshold: Math.round(thr), baseExcludedStatuses: ls('cfg-biz-base'), posExcludedStatuses: ls('cfg-biz-pos'), quayRatio: Math.round(q) / 100, quayKeywords: ls('cfg-biz-qkw') };
    if (!out.quayKeywords.length){ toast('Cần ít nhất 1 từ khóa nguồn cửa hàng (hoặc bấm "Về mặc định")'); return; }
  }
  var oldStr = JSON.stringify(BIZ_RULES), btn = g('cfg-biz-save'); if (btn){ btn.disabled = true; btn.textContent = '⏳ Đang lưu…'; }
  try {
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'setSetting', key:'bizRules', value: JSON.stringify(out) }) });
    var d = await r.json().catch(function(){ return {}; }); if (d && d.error) throw new Error(d.error);
    _bizApply_(out); saveLS('ome_biz_rules', out);
    var newStr = JSON.stringify(BIZ_RULES);
    if (oldStr !== newStr) fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'saveAudit', rows: [{ timestamp: new Date().toISOString(), user: (currentUser && currentUser.name) || '', action: 'Cấu hình: Quy tắc tính doanh thu/hoa hồng' + (reset ? ' (về mặc định)' : ''), phone: '', oldValue: oldStr, newValue: newStr }] }) }).catch(function(){});
    toast(oldStr === newStr ? 'Không có thay đổi' : '✓ Đã lưu quy tắc — báo cáo sẽ tính theo quy tắc mới');
    if (typeof _srState !== 'undefined' && _srState.sub === 'E' && typeof renderSalesReportTab === 'function') renderSalesReportTab();
  } catch(e){ toast('Lưu lỗi: ' + (e && e.message || e)); }
  _cfgRender();
}
// ── THÔNG BÁO KHÁCH MUA LẠI Ở SALE KHÁC: thời gian báo sale cũ (Settings 'resaleNotifyLookback', 2026-10-29, Duyên yêu cầu). Backend: gas_v13.js _rbFindEvents_/rbScan_. ──
var _CFG_RESALE_DEF = 60, _CFG_RESALE_MIN = 7, _CFG_RESALE_MAX = 1500, _cfgResaleDays = _CFG_RESALE_DEF;
function _cfgResaleParse_(raw){ var n = Math.floor(Number(String(raw == null ? '' : raw).trim())); return (isFinite(n) && n >= _CFG_RESALE_MIN && n <= _CFG_RESALE_MAX) ? n : null; }
function _cfgResaleApply_(raw){ var n = _cfgResaleParse_(raw); _cfgResaleDays = n === null ? _CFG_RESALE_DEF : n; }
function _cfgResaleLabel_(n){ var m = n / 30; return n + ' ngày ≈ ' + (Math.round(m * 10) / 10).toString().replace('.', ',') + ' tháng'; }
function _cfgResaleHtml_(){
  var chips = [30, 60, 90, 180, 365].map(function(d){ return '<button class="btn sm" type="button" onclick="document.getElementById(\'cfg-rs-days\').value=' + d + '">' + d + ' ngày</button>'; }).join(' ');
  return '<div class="dash-section" style="margin-top:14px"><div style="font-weight:700;margin-bottom:2px">🔁 Thông báo khách mua lại ở sale khác</div>' +
    '<div style="font-size:11.5px;color:var(--muted);margin-bottom:6px">Khách đã có đơn của Sale A, nay mua lại do sale khác bán: nếu đơn cũ của Sale A cách đơn mới <b>không quá</b> số ngày dưới đây thì Sale A nhận thông báo (bấm vào xem được đơn đó). Đơn cũ hơn mức này thì coi như khách không còn thuộc Sale A và không báo. Áp dụng cho các lần quét mới (thông báo đã gửi giữ nguyên).</div>' +
    '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input type="number" id="cfg-rs-days" min="' + _CFG_RESALE_MIN + '" max="' + _CFG_RESALE_MAX + '" step="1" value="' + _cfgResaleDays + '" style="width:90px;padding:5px 8px;border:1px solid var(--border);border-radius:6px"> <b>ngày</b> <span style="color:var(--muted);font-size:12px">(hiện: ' + esc(_cfgResaleLabel_(_cfgResaleDays)) + ')</span> ' + chips + '</div>' +
    '<div style="margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn primary" id="cfg-rs-save" onclick="_cfgResaleSave()">💾 Lưu</button>' +
    '<button class="btn" onclick="_cfgResaleSave(true)">↺ Về mặc định (60 ngày = 2 tháng)</button><span style="font-size:11.5px;color:var(--muted)">Chỉ Admin lưu được; ghi vào Nhật ký (giá trị cũ → mới). Cho phép ' + _CFG_RESALE_MIN + '–' + _CFG_RESALE_MAX + ' ngày.</span></div></div>';
}
async function _cfgResaleSave(reset){
  var g = function(id){ return document.getElementById(id); }, n = _CFG_RESALE_DEF;
  if (!reset){
    n = _cfgResaleParse_((g('cfg-rs-days') || {}).value);
    if (n === null){ toast('Nhập số ngày nguyên từ ' + _CFG_RESALE_MIN + ' đến ' + _CFG_RESALE_MAX); return; }
  }
  var oldN = _cfgResaleDays, btn = g('cfg-rs-save'); if (btn){ btn.disabled = true; btn.textContent = '⏳ Đang lưu…'; }
  try {
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'setSetting', key:'resaleNotifyLookback', value: String(n) }) });
    var d = await r.json().catch(function(){ return {}; }); if (d && d.error) throw new Error(d.error);
    _cfgResaleApply_(n);
    if (oldN !== n) fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'saveAudit', rows: [{ timestamp: new Date().toISOString(), user: (currentUser && currentUser.name) || '', action: 'Cấu hình: Thời gian báo sale cũ khi khách mua lại' + (reset ? ' (về mặc định)' : ''), phone: '', oldValue: oldN + ' ngày', newValue: n + ' ngày' }] }) }).catch(function(){});
    toast(oldN === n ? 'Không có thay đổi' : '✓ Đã lưu: báo sale cũ khi khách mua lại trong ' + _cfgResaleLabel_(n));
  } catch(e){ toast('Lưu lỗi: ' + (e && e.message || e)); }
  _cfgRender();
}
// ── TỪ CẤM (Settings 'bannedWordsCfg') — admin thêm/bớt từ cấm ngay tại đây, không cần mở Google Sheet "Lưu ý từ cấm". ──
// Backend (gas_v13.js _bannedCfg_) HỢP NHẤT với sheet cho cả nhắc AI + quét chat + extension; từ trùng sheet → dòng ở đây ghi đè. Giới hạn phải khớp backend: 500 từ, từ ≤100 ký tự, thay thế ≤300.
var _cfgBanned = { useSheet: true, items: [] };
function _cfgBannedFold_(s){ return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim(); }
function _cfgBannedParse_(text){   // mỗi dòng: "từ cấm" hoặc "từ cấm → từ thay thế" (cũng nhận -> => |)
  var items = [], seen = {}, dup = 0;
  String(text || '').split(/\r?\n/).forEach(function(line){
    line = line.trim(); if (!line) return;
    var m = line.split(/\s*(?:→|->|=>|\|)\s*/), w = (m[0] || '').replace(/\s+/g, ' ').trim(), t = m.slice(1).join(' → ').replace(/\s+/g, ' ').trim();
    if (!w) return;
    var k = _cfgBannedFold_(w); if (seen[k]){ dup++; return; } seen[k] = 1;
    items.push({ tuCam: w, thayThe: t });
  });
  return { items: items, dup: dup };
}
function _cfgBannedLines_(items){ return (items || []).map(function(it){ return it.tuCam + (it.thayThe ? ' → ' + it.thayThe : ''); }).join('\n'); }
function _cfgBannedApply_(raw){
  var r = (raw && typeof raw === 'object') ? raw : {}, items = [];
  (Array.isArray(r.items) ? r.items : []).forEach(function(it){ if (it && typeof it === 'object' && String(it.tuCam || '').trim()) items.push({ tuCam: String(it.tuCam).replace(/\s+/g, ' ').trim(), thayThe: String(it.thayThe || '').replace(/\s+/g, ' ').trim() }); });
  _cfgBanned = { useSheet: r.useSheet !== false, items: items };
}
function _cfgBannedHtml_(){
  var B = _cfgBanned, ta = 'width:100%;min-height:150px;padding:6px 8px;border:1px solid var(--border);border-radius:6px;font:inherit;box-sizing:border-box';
  return '<div class="dash-section" style="margin-top:14px"><div style="font-weight:700;margin-bottom:2px">🚫 Từ cấm</div>' +
    '<div style="font-size:11.5px;color:var(--muted);margin-bottom:6px">Từ/cụm từ nhân viên KHÔNG được dùng khi chat với khách. Áp cho: (1) AI soạn câu trả lời — cả Zalo AI và Pancake AI, qua máy chủ; (2) quét chat Pancake báo vi phạm; (3) Pancake AI tự sửa tên sản phẩm khi sao chép đơn (extension tải danh sách mới trong tối đa ~20 phút). Zalo AI không tự sửa tên sản phẩm theo danh sách này (có chủ ý). Máy chủ áp dụng ngay sau khi lưu. <b>Tránh từ quá ngắn/quá phổ biến</b> (vd "an", "mua") vì sẽ bị cắt cả trong tên sản phẩm.</div>' +
    '<div style="font-weight:600;margin-bottom:5px">Danh sách từ cấm thêm tại đây <span style="font-weight:400;color:var(--muted)">(' + B.items.length + ' từ)</span></div>' +
    '<textarea id="cfg-ban-list" style="' + ta + '" placeholder="cam kết&#10;chắc chắn → nên cân nhắc&#10;bảo hành trọn đời → bảo hành theo chính sách">' + esc(_cfgBannedLines_(B.items)) + '</textarea>' +
    '<div style="font-size:11.5px;color:var(--muted);margin-top:4px">Mỗi dòng 1 từ hoặc cụm từ. Muốn gợi ý cách nói thay thế thì thêm <b>→</b> rồi chữ thay thế (vd <code>tài lộc → thuận lợi công việc</code>). Không phân biệt hoa/thường/dấu khi bắt trùng.</div>' +
    '<label style="display:flex;align-items:center;gap:6px;margin-top:10px;font-weight:600"><input type="checkbox" id="cfg-ban-sheet"' + (B.useSheet ? ' checked' : '') + '> Dùng thêm danh sách trong Google Sheet "Lưu ý từ cấm"</label>' +
    '<div style="font-size:11.5px;color:var(--muted);margin-top:3px">Bật (mặc định): từ ở sheet + từ ở đây cùng áp dụng; từ trùng thì dòng ở đây thắng (đổi được chữ thay thế). Tắt: CHỈ dùng danh sách ở trên — để trống nghĩa là không có từ cấm nào.</div>' +
    '<div style="margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn primary" id="cfg-ban-save" onclick="_cfgBannedSave()">💾 Lưu từ cấm</button>' +
    '<button class="btn" onclick="_cfgBannedSave(true)">↺ Về mặc định</button><span style="font-size:11.5px;color:var(--muted)">Chỉ Admin lưu được; ghi vào Nhật ký (giá trị cũ → mới).</span></div></div>';
}
async function _cfgBannedSave(reset){
  var g = function(id){ return document.getElementById(id); }, out = {};
  if (!reset){
    var P = _cfgBannedParse_((g('cfg-ban-list') || {}).value), bad = P.items.filter(function(it){ return it.tuCam.length > 100 || it.thayThe.length > 300; })[0];
    if (bad){ toast('Dòng quá dài: "' + bad.tuCam.slice(0, 30) + '…" (từ tối đa 100 ký tự, chữ thay thế tối đa 300)'); return; }
    if (P.items.length > 500){ toast('Tối đa 500 từ cấm (đang có ' + P.items.length + ')'); return; }
    out = { useSheet: !!(g('cfg-ban-sheet') || {}).checked, items: P.items };
    if (!out.useSheet && !out.items.length && !(await uiConfirm('Bạn đang TẮT sheet và để trống danh sách → sẽ KHÔNG còn từ cấm nào. Vẫn lưu?'))) return;
    if (P.dup) toast('Đã bỏ ' + P.dup + ' dòng trùng');
  }
  var oldStr = JSON.stringify(_cfgBanned), btn = g('cfg-ban-save'); if (btn){ btn.disabled = true; btn.textContent = '⏳ Đang lưu…'; }
  try {
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'setSetting', key:'bannedWordsCfg', value: JSON.stringify(out) }) });
    var d = await r.json().catch(function(){ return {}; }); if (d && d.error) throw new Error(d.error);
    _cfgBannedApply_(out);
    var newStr = JSON.stringify(_cfgBanned);
    if (oldStr !== newStr) fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'saveAudit', rows: [{ timestamp: new Date().toISOString(), user: (currentUser && currentUser.name) || '', action: 'Cấu hình: Từ cấm' + (reset ? ' (về mặc định)' : ''), phone: '', oldValue: oldStr, newValue: newStr }] }) }).catch(function(){});
    toast(oldStr === newStr ? 'Không có thay đổi' : '✓ Đã lưu từ cấm — áp dụng ngay cho AI, quét chat và extension');
  } catch(e){ toast('Lưu lỗi: ' + (e && e.message || e)); }
  _cfgRender();
}
// ── DANH SÁCH BÁO CÁO (reportsConfig): bật/tắt + đặt tên từng báo cáo cho công ty. Chỉ ẩn trên ô chọn báo cáo; admin vẫn thấy báo cáo ẩn. ──
function _cfgRptHtml_(){
  var rows = _SR_DEFAULT_ITEMS_.map(function(it){
    var c = REPORTS_CFG[it[0]] || {}, on = c.enabled !== false;
    return '<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid var(--border);flex-wrap:wrap">' +
      '<label style="display:flex;align-items:center;gap:6px;min-width:60px;font-weight:600"><input type="checkbox" id="cfg-rpt-on-' + it[0] + '"' + (on ? ' checked' : '') + '> ' + it[0] + '</label>' +
      '<input type="text" id="cfg-rpt-lb-' + it[0] + '" maxlength="60" placeholder="' + esc(it[1]) + '" value="' + esc(c.label || '') + '" style="flex:1;min-width:220px;padding:5px 8px;border:1px solid var(--border);border-radius:6px"></div>';
  }).join('');
  return '<div class="dash-section" style="margin-top:14px"><div style="font-weight:700;margin-bottom:2px">🗂 Báo cáo hiển thị</div>' +
    '<div style="font-size:11.5px;color:var(--muted);margin-bottom:6px">Bỏ tick = ẩn báo cáo khỏi ô chọn báo cáo của nhân viên (admin vẫn thấy, gắn "đang ẩn"). Để trống tên = dùng tên mặc định (chữ mờ). Quyền xem dữ liệu vẫn theo phân quyền tab.</div>' + rows +
    '<div style="margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn primary" id="cfg-rpt-save" onclick="_cfgRptSave()">💾 Lưu danh sách báo cáo</button><button class="btn" onclick="_cfgRptSave(true)">↺ Về mặc định</button></div></div>';
}
async function _cfgRptSave(reset){
  var out = {};
  if (!reset){
    _SR_DEFAULT_ITEMS_.forEach(function(it){
      var on = !!(document.getElementById('cfg-rpt-on-' + it[0]) || {}).checked, lb = String((document.getElementById('cfg-rpt-lb-' + it[0]) || {}).value || '').replace(/\s+/g, ' ').trim();
      if (!on || lb) out[it[0]] = { enabled: on, label: lb };
    });
    if (_SR_DEFAULT_ITEMS_.every(function(it){ return out[it[0]] && out[it[0]].enabled === false; })){ toast('Phải để ít nhất 1 báo cáo được bật'); return; }
  }
  var oldStr = JSON.stringify(REPORTS_CFG), btn = document.getElementById('cfg-rpt-save'); if (btn){ btn.disabled = true; btn.textContent = '⏳ Đang lưu…'; }
  try {
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'setSetting', key:'reportsConfig', value: JSON.stringify(out) }) });
    var d = await r.json().catch(function(){ return {}; }); if (d && d.error) throw new Error(d.error);
    _rcApply_(out); saveLS('ome_reports_cfg', out);
    var newStr = JSON.stringify(REPORTS_CFG);
    if (oldStr !== newStr) fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'saveAudit', rows: [{ timestamp: new Date().toISOString(), user: (currentUser && currentUser.name) || '', action: 'Cấu hình: Danh sách báo cáo' + (reset ? ' (về mặc định)' : ''), phone: '', oldValue: oldStr, newValue: newStr }] }) }).catch(function(){});
    toast(oldStr === newStr ? 'Không có thay đổi' : '✓ Đã lưu danh sách báo cáo');
  } catch(e){ toast('Lưu lỗi: ' + (e && e.message || e)); }
  _cfgRender();
}
function _cfgGoTab(id){ var el = document.querySelector('[data-bar-id="' + id + '"]') || document.createElement('div'); if (typeof switchTab === 'function') switchTab(id, el); }
function _cfgGoDept(){
  _cfgGoTab('overview');
  var tries = 0, iv = setInterval(function(){ tries++; if ((typeof _ov !== 'undefined' && _ov && _ov.data) || tries > 30){ clearInterval(iv); if (_ov && _ov.data) openDeptSettings(); else toast('Tổng quan chưa tải xong — bấm "⚙ Cài đặt phòng" ở Tổng quan.'); } }, 400);
}
async function _cfgSave(){
  var out = {}, old = Object.assign({}, _cfg.vals);
  for (var i = 0; i < _CFG_FIELDS.length; i++){
    var f = _CFG_FIELDS[i], n = Math.round(Number((document.getElementById('cfg-' + f.key) || {}).value));
    if (!(n >= f.min && n <= f.max)){ toast(f.label + ': nhập từ ' + f.min + ' đến ' + f.max); return; }
    out[f.key] = n;
  }
  var changed = _CFG_FIELDS.filter(function(f){ return old[f.key] !== out[f.key]; });
  if (!changed.length){ toast('Không có thay đổi'); return; }
  var btn = document.getElementById('cfg-save'); if (btn){ btn.disabled = true; btn.textContent = '⏳ Đang lưu…'; }
  try {
    for (var k = 0; k < changed.length; k++){
      var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'setSetting', key: changed[k].key, value: String(out[changed[k].key]) }) });
      var d = await r.json().catch(function(){ return {}; }); if (d && d.error) throw new Error(d.error);
    }
    var who = (currentUser && currentUser.name) || '', ts = new Date().toISOString();
    fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'saveAudit', rows: changed.map(function(f){
      return { timestamp: ts, user: who, action: 'Cấu hình: ' + f.label, phone: '', oldValue: String(old[f.key]) + ' ' + f.unit, newValue: String(out[f.key]) + ' ' + f.unit }; }) }) }).catch(function(){});
    _cfg.vals = out;
    try { localStorage.setItem('ome_hm_cfg', JSON.stringify({ cycle: out.hmCycle, idle: out.hmIdle })); } catch(e){}
    if (typeof hmRenderChips === 'function') hmRenderChips();
    toast('✓ Đã lưu cấu hình');
  } catch(e){ toast('Lưu lỗi: ' + (e && e.message || e)); }
  if (btn){ btn.disabled = false; btn.textContent = '💾 Lưu cấu hình'; }
}
async function renderConfigTab(){
  _cfgEnsurePanel(); _cfgRender();
  await _cfgLoad(); _cfgRender();
}
var _cfgPrevSwitch = switchTab;
switchTab = function(tab, el){
  _cfgPrevSwitch(tab, el);
  var p = _cfgEnsurePanel(); if (p) p.style.display = (tab === 'config') ? 'flex' : 'none';
  if (tab === 'config'){
    if (!currentUser || currentUser.role !== 'admin'){ p.querySelector('#cfg-wrap').innerHTML = '<div style="padding:20px;color:var(--muted)">Chỉ Admin được vào trang Cấu hình.</div>'; return; }
    renderConfigTab();
  }
};
(function(){
  function init(){ _cfgEnsureTab(); _cfgEnsurePanel(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  setInterval(_cfgEnsureTab, 4000);   // tab chỉ tạo khi đã đăng nhập admin; thử lại tới khi có
})();

// ── 🔮 NỘI DUNG MÈO AI MỆNH (Settings 'menhContentCfg') — admin sửa Ý NGHĨA từng đá/ngọc mà Mèo AI trả lời khách. ──
// Danh sách tải LƯỜI (bấm nút) từ GET menhContentGet (chỉ admin). Lưu = CHỈ các mục khác bản mặc định. Backend loại mục dính TỪ CẤM (dùng bản mặc định + báo lại ở đây).
var _cfgMenh = { state: 'idle', items: [], raw: {}, rawStr: '', err: '' };   // state: idle | loading | ready | error
var _CFG_MENH_KIND_ = { da: 'đá hợp mệnh', ngoc: 'ngọc không kén mệnh', chung: 'mệnh nào cũng đeo được' };
function _cfgMenhTok_(){ try { return localStorage.getItem('ome_sess_token') || ''; } catch(e){ return ''; } }
function _cfgMenhNorm_(s){ return String(s == null ? '' : s).replace(/\r\n?/g, '\n').trim(); }
// Các ô nhập → cfg lưu server: chỉ mục khác bản mặc định (trống / giống mặc định = dùng mặc định).
function _cfgMenhBuild_(items, values){
  var out = { da: {}, ngoc: {}, chung: {} };
  (items || []).forEach(function(it, i){
    var v = _cfgMenhNorm_((values || [])[i]);
    if (!v || v === _cfgMenhNorm_(it.macDinh) || !out[it.kind]) return;
    out[it.kind][it.ten] = v;
  });
  return out;
}
// Chữ hiển thị trong ô: bản admin đã lưu nhưng bị loại vì từ cấm (để sửa lại) > bản đang dùng.
function _cfgMenhShown_(it){
  var saved = (_cfgMenh.raw && _cfgMenh.raw[it.kind] && typeof _cfgMenh.raw[it.kind] === 'object') ? _cfgMenh.raw[it.kind][it.ten] : '';
  return (it.biCam && it.biCam.length && saved) ? String(saved) : it.hienTai;
}
function _cfgMenhHtml_(){
  var M = _cfgMenh, ta = 'width:100%;min-height:90px;padding:6px 8px;border:1px solid var(--border);border-radius:6px;font:inherit;box-sizing:border-box';
  var head = '<div class="dash-section" style="margin-top:14px"><div style="font-weight:700;margin-bottom:2px">🔮 Nội dung Mèo AI mệnh</div>' +
    '<div style="font-size:11.5px;color:var(--muted);margin-bottom:6px">Sửa phần <b>ý nghĩa</b> từng đá/ngọc mà Mèo AI (và AI soạn trả lời) nói với khách khi khách hỏi. Chỉ mục bạn sửa mới được lưu; để nguyên hoặc bấm ↺ là dùng bản mặc định. Nội dung dính <b>từ cấm</b> sẽ KHÔNG được áp dụng (hệ thống báo lại ngay dưới mục đó). Áp dụng cho AI soạn trả lời, Trợ lý AI trên CRM, Mèo AI Pancake/Zalo và app Viết tắt; nội dung mới được lấy khi mở lại trang, chậm nhất sau khoảng 30 phút (CRM trên máy vừa lưu: tải lại trang là có).</div>';
  if (M.state === 'idle') return head + '<button class="btn" onclick="_cfgMenhLoad()">📥 Mở danh sách đá/ngọc để sửa</button></div>';
  if (M.state === 'loading') return head + '<div style="font-size:13px">⏳ Đang tải…</div></div>';
  if (M.state === 'error') return head + '<div style="color:#c0392b;font-size:13px;margin-bottom:6px">⚠ ' + esc(M.err) + '</div><button class="btn" onclick="_cfgMenhLoad()">↻ Thử lại</button></div>';
  var rows = M.items.map(function(it, i){
    var tag = _CFG_MENH_KIND_[it.kind] || '', who = it.kind === 'da' ? tag + ' ' + it.hanh : tag;
    return '<div style="padding:10px 0;border-top:1px solid var(--border)"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px"><b>💎 ' + esc(it.ten) + '</b><span style="font-size:11.5px;color:var(--muted)">' + esc(who) + '</span>' +
      (it.suaTay ? '<span style="font-size:11px;background:#e8f5e9;color:#2e7d32;border-radius:10px;padding:1px 8px">đã sửa</span>' : '') +
      '<button class="btn" style="margin-left:auto;padding:2px 8px;font-size:11.5px" onclick="_cfgMenhResetOne(' + i + ')">↺ mặc định</button></div>' +
      '<textarea id="cfg-mh-' + i + '" maxlength="1500" style="' + ta + '">' + esc(_cfgMenhShown_(it)) + '</textarea>' +
      (it.biCam && it.biCam.length ? '<div style="font-size:12px;color:#c0392b;margin-top:3px">⚠ Bản đã lưu dính từ cấm: <b>' + esc(it.biCam.join(', ')) + '</b> → hiện đang dùng bản mặc định. Sửa lại câu rồi lưu.</div>' : '') + '</div>';
  }).join('');
  var nSua = M.items.filter(function(it){ return it.suaTay; }).length;
  return head + '<div style="font-size:12.5px;margin-bottom:4px">' + M.items.length + ' mục · đang dùng bản sửa: <b>' + nSua + '</b></div>' + rows +
    '<div style="margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn primary" id="cfg-mh-save" onclick="_cfgMenhSave()">💾 Lưu nội dung</button>' +
    '<button class="btn" onclick="_cfgMenhSave(true)">↺ Về mặc định (tất cả)</button><span style="font-size:11.5px;color:var(--muted)">Chỉ Admin lưu được; ghi vào Nhật ký. Mỗi mục tối đa 1500 ký tự.</span></div></div>';
}
function _cfgMenhResetOne(i){ var it = _cfgMenh.items[i], el = document.getElementById('cfg-mh-' + i); if (it && el) el.value = it.macDinh; }
async function _cfgMenhLoad(){
  _cfgMenh.state = 'loading'; _cfgRender();
  try {
    var r = await fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=menhContentGet&token=' + encodeURIComponent(_cfgMenhTok_()), { redirect: 'follow' });
    var d = await r.json(); if (!d || !d.ok) throw new Error((d && d.error) || 'Không tải được danh sách');
    _cfgMenh.items = Array.isArray(d.items) ? d.items : []; _cfgMenh.rawStr = String(d.raw || '');
    try { _cfgMenh.raw = _cfgMenh.rawStr ? JSON.parse(_cfgMenh.rawStr) : {}; } catch(e){ _cfgMenh.raw = {}; }
    if (!_cfgMenh.raw || typeof _cfgMenh.raw !== 'object') _cfgMenh.raw = {};
    _cfgMenh.state = 'ready';
  } catch(e){ _cfgMenh.state = 'error'; _cfgMenh.err = String(e && e.message || e); }
  _cfgRender();
}
async function _cfgMenhSave(reset){
  var M = _cfgMenh, out = { da: {}, ngoc: {}, chung: {} };
  if (!reset){
    var vals = M.items.map(function(it, i){ var el = document.getElementById('cfg-mh-' + i); return el ? el.value : _cfgMenhShown_(it); });
    var long = vals.map(function(v, i){ return _cfgMenhNorm_(v).length > 1500 ? M.items[i].ten : ''; }).filter(String)[0];
    if (long){ toast('"' + long + '" dài quá 1500 ký tự — rút gọn rồi lưu'); return; }
    out = _cfgMenhBuild_(M.items, vals);
  } else if (!(await uiConfirm('Đưa TẤT CẢ ý nghĩa đá/ngọc về bản mặc định? Các bản bạn đã sửa sẽ mất.'))) return;
  var btn = document.getElementById('cfg-mh-save'); if (btn){ btn.disabled = true; btn.textContent = '⏳ Đang lưu…'; }
  try {
    var newStr = JSON.stringify(out), oldStr = M.rawStr;
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'setSetting', key: 'menhContentCfg', value: newStr }) });
    var d = await r.json().catch(function(){ return {}; }); if (d && d.error) throw new Error(d.error);
    if (oldStr !== newStr) fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'saveAudit', rows: [{ timestamp: new Date().toISOString(), user: (currentUser && currentUser.name) || '', action: 'Cấu hình: Nội dung Mèo AI mệnh' + (reset ? ' (về mặc định)' : ''), phone: '', oldValue: oldStr, newValue: newStr }] }) }).catch(function(){});
    try { localStorage.removeItem('ome_menh_content'); } catch(e){}   // bỏ cache Trợ lý AI trên máy này → tải lại trang là lấy bản mới
    await _cfgMenhLoad();
    var bad = _cfgMenh.items.filter(function(it){ return it.biCam && it.biCam.length; }).length;
    toast(oldStr === newStr ? 'Không có thay đổi' : bad ? '⚠ Đã lưu, nhưng ' + bad + ' mục dính từ cấm nên CHƯA áp dụng (xem dòng đỏ)' : '✓ Đã lưu nội dung Mèo AI mệnh');
  } catch(e){ toast('Lưu lỗi: ' + (e && e.message || e)); _cfgRender(); }
}

// ════════════════════════════════════════════════════════════════════
//  LUỒNG LÊN ĐƠN — cài đặt (B1b, yêu cầu Duyên 2026-11-27): chọn BỘ PHẬN nào tham gia ở từng giai đoạn của Đơn các kênh,
//  bộ phận check tiền (B3), bộ phận in đơn (B9), bộ phận duyệt yêu cầu sửa đơn sau khi đã tạo đơn (B8; quản lý + admin luôn duyệt được).
//  Phòng ban lấy từ Settings → 🏢 Phòng ban (deptList); NGƯỜI trong phòng lấy từ saleDepts → hiện ngay để biết phòng nào còn trống người.
//  Lưu Settings `kenhFlow` = { stages:{'<giai đoạn>':{depts:[key]}}, moneyDept, printDept, approveDepts:[key] } (setSetting tự ghi Nhật ký). Chỉ Admin.
//  Backend: gas_v13.js kenhFlowRead_ / action kenhFlow. Test: tools/test-kenh-flow-ui.js.
//  Dùng lại _dpFetch/_dpPost/_dpGet (js/35) để lỗi mạng/HTML hiện nguyên văn và lưu xong ĐỌC LẠI xác nhận.
// ════════════════════════════════════════════════════════════════════
var _kf = { d: null, flow: null, dirty: false, err: '', ok: '', busy: false };

function _kfEsc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]; }); }
function _kfClone(o){ return JSON.parse(JSON.stringify(o)); }
function _kfDept(key){ var ds = (_kf.d && _kf.d.depts) || []; for (var i = 0; i < ds.length; i++) if (ds[i].key === key) return ds[i]; return null; }
function _kfHas(arr, k){ return Array.isArray(arr) && arr.indexOf(k) >= 0; }

// ── thay đổi trạng thái (thuần, không đụng DOM → test được) ──
function _kfToggleStage(si, key, on){
  var st = _kf.d.stages[si]; if (st == null || !_kf.flow) return;
  var cur = _kf.flow.stages[st] || (_kf.flow.stages[st] = []), i = cur.indexOf(key);
  if (on && i < 0) cur.push(key); else if (!on && i >= 0) cur.splice(i, 1);
  _kfMark();
}
function _kfToggleApprove(key, on){
  var cur = _kf.flow.approveDepts || (_kf.flow.approveDepts = []), i = cur.indexOf(key);
  if (on && i < 0) cur.push(key); else if (!on && i >= 0) cur.splice(i, 1);
  _kfMark();
}
function _kfSetDept(field, key){ _kf.flow[field] = String(key || ''); _kfMark(); }
function _kfMark(){
  _kf.dirty = true; _kf.ok = ''; _kf.err = '';
  try {   // chỉ cập nhật thanh trạng thái + cảnh báo (vẽ lại cả trang sẽ nhảy vị trí cuộn)
    var a = document.getElementById('kf-dirty'); if (a) a.style.display = '';
    var b = document.getElementById('kf-save'); if (b) b.disabled = false;
    var w = document.getElementById('kf-warn'); if (w) w.innerHTML = _kfWarnHtml();
  } catch (e) {}
}

// Dữ liệu gửi lên máy chủ: chỉ giữ phòng còn tồn tại, giữ thứ tự danh sách phòng, đủ mọi giai đoạn.
function _kfPayload(){
  var d = _kf.d, f = _kf.flow, valid = {}; (d.depts || []).forEach(function(x){ valid[x.key] = 1; });
  var order = (d.depts || []).map(function(x){ return x.key; });
  var keep = function(arr){ return order.filter(function(k){ return _kfHas(arr, k); }); };
  var out = { stages: {}, moneyDept: valid[f.moneyDept] ? f.moneyDept : '', printDept: valid[f.printDept] ? f.printDept : '', approveDepts: keep(f.approveDepts) };
  (d.stages || []).forEach(function(s){ out.stages[s] = { depts: keep(f.stages[s]) }; });
  return out;
}

// Cảnh báo phòng được chọn mà chưa có người nào (gán người ở 🏢 Phòng ban).
function _kfEmptyDepts(){
  var f = _kf.flow, used = {};
  Object.keys(f.stages || {}).forEach(function(s){ (f.stages[s] || []).forEach(function(k){ used[k] = 1; }); });
  [f.moneyDept, f.printDept].concat(f.approveDepts || []).forEach(function(k){ if (k) used[k] = 1; });
  return Object.keys(used).filter(function(k){ var x = _kfDept(k); return x && !(x.users && x.users.length); }).map(function(k){ return _kfDept(k).label || k; });
}

function _kfWarnHtml(){
  var empty = _kfEmptyDepts();
  return empty.length ? '<div style="background:#fffbeb;border:1px solid #fde68a;color:#92400e;border-radius:8px;padding:9px 12px;margin-bottom:10px;font-size:13px">⚠ Phòng chưa có người: <b>' + _kfEsc(empty.join(', ')) + '</b> — vào Settings → 🏢 Phòng ban gán người, nếu không việc giao cho phòng này sẽ không có ai nhận.</div>' : '';
}
function _kfHtml(){
  var d = _kf.d, f = _kf.flow, E = _kfEsc, depts = d.depts || [];
  var chk = function(on, js, label, tip){ return '<label title="' + E(tip || '') + '" style="display:inline-flex;align-items:center;gap:5px;margin:3px 12px 3px 0;font-size:13px;cursor:pointer"><input type="checkbox" ' + (on ? 'checked ' : '') + 'onchange="' + js + '">' + E(label) + '</label>'; };
  var tipOf = function(x){ return x.users && x.users.length ? x.users.map(function(u){ return u.name; }).join(', ') : 'Chưa có người trong phòng này'; };
  var rows = (d.stages || []).map(function(s, si){
    return '<div style="padding:9px 0;border-top:1px solid var(--border)"><div style="font-weight:600;margin-bottom:3px">' + (si + 1) + '. ' + E(s) + '</div>' +
      (depts.length ? depts.map(function(x){ return chk(_kfHas(f.stages[s], x.key), '_kfToggleStage(' + si + ',\'' + E(x.key) + '\',this.checked)', x.label, tipOf(x)); }).join('') : '<span style="color:var(--muted);font-size:12px">Chưa có phòng ban nào.</span>') + '</div>';
  }).join('');
  var sel = function(field, blank){
    return '<select onchange="_kfSetDept(\'' + field + '\',this.value)" style="padding:6px 8px;border:1px solid var(--border);border-radius:6px;font-size:13px;min-width:200px"><option value="">' + E(blank) + '</option>' +
      depts.map(function(x){ return '<option value="' + E(x.key) + '"' + (f[field] === x.key ? ' selected' : '') + '>' + E(x.label) + '</option>'; }).join('') + '</select>';
  };
  var people = depts.map(function(x){ return '<div style="font-size:12.5px;margin:3px 0"><b>' + E(x.label) + '</b> <span style="color:var(--muted)">(' + (x.users ? x.users.length : 0) + ')</span>: ' +
    (x.users && x.users.length ? x.users.map(function(u){ return E(u.name); }).join(', ') : '<span style="color:#b45309">chưa có người</span>') + '</div>'; }).join('');
  return '<div class="rs-head"><button class="btn secondary sm" onclick="closeKenhFlowConfig()">← Quay lại</button><div class="rs-title">🔀 Luồng lên đơn</div>' +
    '<div style="margin-left:auto;display:flex;gap:8px;align-items:center"><span id="kf-dirty" style="font-size:12px;color:#b45309;' + (_kf.dirty ? '' : 'display:none') + '">● Chưa lưu</span>' +
    '<button class="btn primary" id="kf-save" onclick="_kfSave()"' + (_kf.busy || !_kf.dirty ? ' disabled' : '') + '>' + (_kf.busy ? 'Đang lưu…' : '💾 Lưu luồng') + '</button></div></div>' +
    '<div class="rs-main" style="max-width:860px;margin:0 auto;padding:14px 16px">' +
    (_kf.err ? '<div style="background:#fef2f2;border:1px solid #fecaca;color:#991b1b;border-radius:8px;padding:9px 12px;margin-bottom:10px;font-size:13px">' + E(_kf.err) + '</div>' : '') +
    (_kf.ok ? '<div style="background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;border-radius:8px;padding:9px 12px;margin-bottom:10px;font-size:13px">' + E(_kf.ok) + '</div>' : '') +
    '<div id="kf-warn">' + _kfWarnHtml() + '</div>' +
    '<div style="font-size:13px;color:var(--muted);margin-bottom:8px">Tick các <b>phòng ban</b> tham gia ở từng giai đoạn của đơn. Khi bấm <b>Chuyển tiếp</b>, hệ thống báo đúng những phòng của giai đoạn kế tiếp. Rê chuột vào tên phòng để xem người trong phòng.</div>' +
    '<div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:6px 14px;margin-bottom:12px"><div style="font-weight:700;padding-top:6px">Bộ phận theo giai đoạn</div>' + rows + '</div>' +
    '<div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:10px 14px;margin-bottom:12px"><div style="font-weight:700;margin-bottom:8px">Vai trò đặc biệt</div>' +
    '<div style="margin:6px 0"><div style="font-size:13px;font-weight:600">💰 Phòng check tiền <span style="font-weight:400;color:var(--muted)">— nhận việc "Check tiền" khi sale thêm ảnh chuyển khoản</span></div>' + sel('moneyDept', '— Chưa chọn —') + '</div>' +
    '<div style="margin:10px 0 6px"><div style="font-size:13px;font-weight:600">🖨 Phòng in đơn <span style="font-weight:400;color:var(--muted)">— nhận thông báo khi đơn đã có thông tin để in</span></div>' + sel('printDept', '— Chưa chọn —') + '</div>' +
    '<div style="margin:10px 0 2px"><div style="font-size:13px;font-weight:600">✅ Phòng duyệt yêu cầu sửa đơn <span style="font-weight:400;color:var(--muted)">— sau khi đã tạo đơn, sale muốn sửa phải gửi yêu cầu; phòng này hoặc quản lý xác nhận mới được sửa (Admin luôn duyệt được)</span></div>' +
    (depts.length ? depts.map(function(x){ return chk(_kfHas(f.approveDepts, x.key), '_kfToggleApprove(\'' + E(x.key) + '\',this.checked)', x.label, tipOf(x)); }).join('') : '') + '</div></div>' +
    '<div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:10px 14px"><div style="font-weight:700;margin-bottom:6px">Người trong từng phòng <span style="font-weight:400;font-size:12px;color:var(--muted)">(lấy từ 🏢 Phòng ban)</span></div>' + people + '</div></div>';
}
function _kfRender(){ var ov = document.getElementById('kf-page'); if (ov && _kf.d) ov.innerHTML = _kfHtml(); }

async function openKenhFlowConfig(){
  if (!currentUser || currentUser.role !== 'admin'){ if (typeof toast === 'function') toast('Chỉ Admin mới cài đặt luồng lên đơn.'); return; }
  var ov = document.getElementById('kf-page');
  if (!ov){ ov = document.createElement('div'); ov.id = 'kf-page'; ov.className = 'rs-page'; document.body.appendChild(ov); }
  ov.classList.add('open'); document.body.classList.add('rs-open');
  _kf = { d: null, flow: null, dirty: false, err: '', ok: '', busy: false };
  ov.innerHTML = '<div class="rs-loading">Đang tải cấu hình luồng…</div>';
  try {
    var d = await _knGet('kenhFlow');
    if (!d || !d.ok) throw new Error((d && (d.error || d.message)) || 'Máy chủ chưa có action kenhFlow (workflow deploy-gas chưa chạy xong?).');
    _kf.d = d; _kf.flow = _kfClone(d.flow || { stages: {}, moneyDept: '', printDept: '', approveDepts: [] });
    (d.stages || []).forEach(function(s){ if (!Array.isArray(_kf.flow.stages[s])) _kf.flow.stages[s] = []; });
    _kfRender();
  } catch (e) {
    ov.innerHTML = '<div class="rs-head"><button class="btn secondary sm" onclick="closeKenhFlowConfig(true)">← Quay lại</button><div class="rs-title">🔀 Luồng lên đơn</div></div>' +
      '<div class="rs-main" style="padding:16px"><div style="color:#991b1b"><b>Không tải được cấu hình luồng.</b><br>' + _kfEsc(e && e.message || String(e)) + '</div><button class="btn primary" style="margin-top:10px" onclick="openKenhFlowConfig()">↻ Thử lại</button></div>';
  }
}
function closeKenhFlowConfig(force){
  if (!force && _kf.dirty && !confirm('Có thay đổi CHƯA LƯU. Đóng và bỏ thay đổi?')) return;
  var ov = document.getElementById('kf-page'); if (ov) ov.classList.remove('open');
  document.body.classList.remove('rs-open');
}
async function _kfSave(){
  if (_kf.busy || !_kf.d) return;
  _kf.busy = true; _kf.err = ''; _kf.ok = ''; _kfRender();
  var payload = _kfPayload();
  try {
    await _dpPost('kenhFlow', payload);
    var back = _dpParse(await _dpGet('kenhFlow'));   // đọc lại từ máy chủ để chắc chắn đã lưu thật
    if (!back || JSON.stringify(back) !== JSON.stringify(payload)) throw new Error('Đã gửi nhưng đọc lại thấy khác (có thể người khác vừa sửa). Tải lại trang rồi kiểm tra.');
    _kf.flow = { stages: {}, moneyDept: payload.moneyDept, printDept: payload.printDept, approveDepts: payload.approveDepts.slice() }; Object.keys(payload.stages).forEach(function(k){ _kf.flow.stages[k] = payload.stages[k].depts.slice(); }); _kf.dirty = false; _kf.ok = '✓ Đã lưu và đọc lại từ máy chủ — luồng mới có hiệu lực ngay.';
  } catch (e) { _kf.err = 'Chưa lưu được: ' + (e && e.message || e); }
  _kf.busy = false; _kfRender();
}

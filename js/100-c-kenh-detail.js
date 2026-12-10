// ════════════════════════════════════════════════════════════════════
//  ĐƠN CÁC KÊNH — bước B4/8: trang chi tiết 1 đơn (thanh giai đoạn, thông tin đơn, cột phải: mã, người tạo, người theo dõi, thời gian từng giai đoạn).
//  Backend: GAS GET kenhOrder; POST kenhMove / kenhFollow (khối 36_CrmStage). Server quyết quyền xem/sửa; nút bị khoá ở đây chỉ để đỡ bấm nhầm.
//  Công việc (B5) và thảo luận (B6) cắm vào qua _knTasksHtml(d) / _knCommentsHtml(d) nếu file tương ứng đã nạp.
//  Nạp SAU js/100-a, 100-b. Test: tools/test-kenh-detail-ui.js
// ════════════════════════════════════════════════════════════════════
var _knd = null;   // { id, data, loading, busy, err, msg, failAsk, failNote, seq }
var _kndSeq = 0;
function _knDur(ms){ ms = Number(ms) || 0; if (ms <= 0) return ''; var m = Math.floor(ms / 60000); if (m < 60) return Math.max(1, m) + ' phút'; var h = Math.floor(m / 60); if (h < 48) return h + ' giờ' + (m % 60 && h < 10 ? ' ' + (m % 60) + ' phút' : ''); var d = Math.floor(h / 24); return d + ' ngày' + (h % 24 ? ' ' + (h % 24) + ' giờ' : ''); }
// Tổng thời gian đã ở mỗi giai đoạn (đơn quay lại 1 giai đoạn thì cộng dồn); dòng chưa rời giai đoạn tính đến bây giờ — trừ giai đoạn kết thúc.
function _knStageTimes(log, now){
  var t = {};
  (log || []).forEach(function(l){
    var a = Number(l.enterAt) || 0, b = Number(l.leaveAt) || 0; if (!a) return;
    if (!b) b = (l.stage === 'Thành công' || l.stage === 'Hoàn thành' || l.stage === 'Thất bại') ? a : (now || Date.now());
    t[l.stage] = (t[l.stage] || 0) + Math.max(0, b - a);
  });
  return t;
}
function _kndFinal(stage){ return stage === 'Thành công' || stage === 'Hoàn thành' || stage === 'Thất bại'; }
function _kndCanMove(d){ return !!d.canEdit && (!_kndFinal(d.order.stage) || !!d.isAdmin); }
function _kndStageBar(d){
  var o = d.order, times = _knStageTimes(d.log), can = _kndCanMove(d) && !_knd.busy;
  return '<div style="display:flex;gap:4px;overflow-x:auto;padding-bottom:6px;margin-bottom:10px">' + d.stages.map(function(s){
    var on = s === o.stage, c = _knStageColor(s), dur = _knDur(times[s]);
    return '<button type="button"' + (can && !on ? ' onclick="_kndMove(' + _knEsc(JSON.stringify(s)) + ')"' : ' disabled') + ' style="flex:1 0 auto;min-width:104px;padding:6px 8px;border-radius:8px;border:2px solid ' + c + ';font-size:12px;font-weight:700;cursor:' + (can && !on ? 'pointer' : 'default') + ';' +
      (on ? 'background:' + c + ';color:#fff' : 'background:transparent;color:inherit') + '">' + _knEsc(s) + '<div style="font-size:10px;font-weight:500;opacity:.8">' + (dur ? _knEsc(dur) : '&nbsp;') + '</div></button>';
  }).join('') + '</div>';
}
// ── B4b: nút "Chuyển tiếp" (máy chủ quyết định ai được bấm: d.canAdvance) + dòng "đang chờ ai tiếp nhận" ──
function _kndAdvanceBox(d){
  var o = d.order, E = _knEsc, wait = '', tasks = d.tasks || [];
  for (var i = 0; i < tasks.length; i++) if (tasks[i].kind === 'stage' && tasks[i].status !== 'done'){ wait = tasks[i]; break; }
  var waitHtml = wait ? '<div style="font-size:12px;color:var(--muted);margin-bottom:4px">⏳ Đang chờ <b>' + E(wait.assigneeName || wait.dept || 'bộ phận') + '</b> tiếp nhận giai đoạn này</div>' : '';
  if (!d.nextStage || _kndFinal(o.stage)) return waitHtml ? '<div style="margin-bottom:10px">' + waitHtml + '</div>' : '';
  if (!d.canAdvance) return waitHtml ? '<div style="margin-bottom:10px">' + waitHtml + '</div>' : '';
  var dis = _knd.busy ? ' disabled' : '';
  return '<div style="border:1px solid #16a34a;background:rgba(22,163,74,.07);border-radius:10px;padding:9px 11px;margin-bottom:10px">' + waitHtml +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><input id="knd-advnote" value="' + E(_knd.advNote || '') + '" oninput="_knd.advNote=this.value" placeholder="Ghi chú cho bộ phận kế tiếp (không bắt buộc)" style="flex:1 1 200px;min-width:0;padding:6px 8px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--surface,#fff);color:inherit">' +
    '<button class="btn primary"' + dis + ' onclick="_kndAdvance()" style="font-weight:700">➡ Chuyển tiếp → ' + E(d.nextStage) + '</button></div>' +
    '<div style="font-size:11px;color:var(--muted);margin-top:4px">Bấm khi bạn đã làm xong phần của mình; hệ thống tự báo bộ phận ở giai đoạn kế tiếp.</div></div>';
}
async function _kndAdvance(){
  var s = _knd; if (!s || !s.data || s.busy) return;
  var to = s.data.nextStage; if (!to) return;
  var good = await _kndSend('kenhAdvance', { id:s.id, note:String(s.advNote || '').trim() }, '✓ Đã chuyển tiếp sang "' + to + '".');
  if (good && _knd === s){ s.advNote = ''; if (_kndOpenNow()) _kndRender(); }
}
function _kndFailBox(){
  if (!_knd.failAsk) return '';
  return '<div style="border:1px solid #dc2626;border-radius:8px;padding:10px;margin-bottom:10px"><div style="font-size:12px;font-weight:700;margin-bottom:6px">Lý do thất bại (bắt buộc)</div>' +
    '<textarea id="knd-fail" rows="2" oninput="_knd.failNote=this.value" style="width:100%;box-sizing:border-box">' + _knEsc(_knd.failNote || '') + '</textarea>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px"><button class="btn sm" onclick="_kndFailCancel()">Bỏ qua</button><button class="btn sm" style="background:#dc2626;color:#fff" onclick="_kndFailOk()">Chuyển sang Thất bại</button></div></div>';
}
function _kndField(label, value, wide){
  return '<div style="' + (wide ? 'grid-column:1/-1;' : '') + 'min-width:0"><div style="font-size:11px;color:var(--muted)">' + label + '</div><div style="font-size:13px;white-space:pre-wrap;word-break:break-word">' + (value === '' || value == null ? '—' : value) + '</div></div>';
}
function _kndInfo(d){
  var o = d.order, E = _knEsc;
  return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">' +
    _kndField('Số điện thoại', '<a href="tel:' + E(o.phone) + '">' + E(o.phone) + '</a>') + _kndField('Tên khách', E(o.custName)) +
    _kndField('Kênh bán', E(o.kenh)) + _kndField('Sale bán', E(o.saleName)) + _kndField('Sản phẩm order', E(o.product), true) +
    _kndField('Phân loại', E(o.phanLoai)) + _kndField('Giá trị cọc', _knVnd(o.deposit)) + _kndField('Tổng giá trị đơn (không ship)', '<b>' + _knVnd(o.total) + '</b>') + _kndField('Giá trị chênh đơn đổi', _knVnd(o.diffExchange)) +
    (o.description ? _kndField('Mô tả', E(o.description), true) : '') +
    (o.splitNote ? _kndField('Ghi chú chia tỷ lệ (sale ghi)', E(o.splitNote), true) : '') +
    (o.stage === 'Thất bại' && o.failReason ? _kndField('Lý do thất bại', '<span style="color:#dc2626">' + E(o.failReason) + '</span>', true) : '') + '</div>' +
    (typeof _knFilesHtml === 'function' ? _knFilesHtml(d) : '');
}
function _kndFollowHtml(d){
  var list = d.order.followers || [], can = d.canEdit && !_knd.busy;
  var chips = list.map(function(u, i){ return '<span class="btn sm" style="cursor:default">' + _knEsc(_knPersonName(u)) + (can ? ' <b style="cursor:pointer" title="Bỏ" onclick="_kndUnfollow(' + i + ')">✕</b>' : '') + '</span>'; }).join('');
  var low = list.map(function(u){ return String(u).toLowerCase(); });
  var opts = _knPeople().filter(function(p){ return low.indexOf(p.username.toLowerCase()) < 0; }).map(function(p){ return '<option value="' + _knEsc(p.username) + '">' + _knEsc(p.name) + '</option>'; }).join('');
  return '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + (chips || (can ? '' : '—')) +
    (can ? '<select onchange="_kndFollow(this.value)" style="max-width:180px;padding:4px 6px;border:1px solid var(--border);border-radius:6px;font-size:12px;background:var(--surface,#fff);color:inherit"><option value="">＋ Thêm người</option>' + opts + '</select>' : '') + '</div>';
}
function _kndSide(d){
  var o = d.order, E = _knEsc, times = _knStageTimes(d.log);
  var timeRows = d.stages.filter(function(s){ return times[s] !== undefined; }).map(function(s){
    return '<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:2px 0"><span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + _knStageColor(s) + ';margin-right:5px"></span>' + E(s) + (s === o.stage ? ' <b>(đang ở)</b>' : '') + '</span><span style="color:var(--muted);white-space:nowrap">' + E(_knDur(times[s]) || '—') + '</span></div>';
  }).join('');
  var box = function(t, body){ return '<div style="margin-bottom:12px"><div style="font-size:11px;font-weight:700;color:var(--muted);margin-bottom:4px">' + t + '</div>' + body + '</div>'; };
  return box('MÃ BỘ ĐẾM', '<div style="font-size:15px;font-weight:800">' + E(o.maBoDem) + '</div>') + box('MÃ NHIỆM VỤ', '<div style="font-size:13px">#' + E(o.id) + '</div>') +
    box('NGƯỜI TẠO', '<div style="font-size:13px">' + E(_knPersonName(o.createdBy)) + '<div style="font-size:11px;color:var(--muted)">' + E(_knDmyHm(o.createdAt)) + '</div></div>') +
    box('NGƯỜI THEO DÕI', _kndFollowHtml(d)) + box('THỜI GIAN TỪNG GIAI ĐOẠN', timeRows || '—');
}
function _kndHtml(){
  var d = _knd.data, E = _knEsc;
  var close = '<button class="btn sm" onclick="_kndClose()" style="font-weight:700">← Quay lại</button>';
  if (!d) return '<div id="knd-root" style="padding:18px"><div style="display:flex;justify-content:space-between;gap:10px"><div>' + (_knd.err ? '<span style="color:#b91c1c">' + E(_knd.err) + '</span> <button class="btn sm" onclick="_kndLoad()">Thử lại</button>' : '⏳ Đang tải đơn…') + '</div>' + close + '</div></div>';
  var o = d.order;
  return '<div id="knd-root" style="padding:16px 18px">' +
    '<div style="display:flex;gap:6px;justify-content:space-between;align-items:center;margin-bottom:10px">' + close + '<div style="display:flex;gap:6px">' + (d.canEdit ? '<button class="btn sm" onclick="_kndEdit()">✏️ Sửa</button>' : '') +
    '<button class="btn sm" title="Tải lại" onclick="_kndLoad()">↻</button></div></div>' +
    '<div style="margin-bottom:10px"><div style="min-width:0"><div style="font-size:18px;font-weight:800">' + E(o.phone) + (o.custName ? ' <span style="font-weight:500;color:var(--muted)">· ' + E(o.custName) + '</span>' : '') + '</div>' +
    '<div style="font-size:12px;color:var(--muted)">' + E(o.maBoDem) + ' · ' + E(o.kenh) + '</div></div></div>' +
    _kndStageBar(d) + _kndAdvanceBox(d) + _kndFailBox() +
    (_knd.msg ? '<div style="padding:7px 10px;border-radius:8px;background:var(--surface2,#f3f4f6);font-size:12px;margin-bottom:10px">' + E(_knd.msg) + '</div>' : '') +
    (_knd.err ? '<div style="padding:8px 10px;background:#fef2f2;color:#b91c1c;border-radius:8px;font-size:12px;margin-bottom:10px">' + E(_knd.err) + '</div>' : '') +
    '<div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start"><div style="flex:3 1 380px;min-width:0">' + _kndInfo(d) +
    (typeof _knTasksHtml === 'function' ? _knTasksHtml(d) : '') + (typeof _knCommentsHtml === 'function' ? _knCommentsHtml(d) : '') + '</div>' +
    '<div style="flex:1 1 220px;min-width:0;background:var(--surface2,#f3f4f6);border-radius:10px;padding:12px">' + _kndSide(d) + '</div></div></div>';
}
function _kndOpenNow(){ return !!document.getElementById('knd-root'); }
function _kndRender(){ if (_knd) _knModal(_kndHtml(), { wide: 940 }); }
function _kndClose(){ _knd = null; _knModalClose(); }
async function _kndLoad(){
  var s = _knd; if (!s) return;
  var my = ++_kndSeq; s.seq = my; s.loading = true; s.err = ''; if (!s.data) _kndRender();
  try {
    var d = await _knGet('kenhOrder', { id:s.id });
    if (_knd !== s || s.seq !== my) return;
    if (d && d.ok && d.order) s.data = d; else s.err = (d && (d.error || d.message)) || 'Không tải được đơn (GAS chưa deploy kenhOrder?).';
  } catch(e){ if (_knd !== s || s.seq !== my) return; s.err = 'Lỗi kết nối: ' + (e && e.message || e); }
  s.loading = false; if (_kndOpenNow()) _kndRender();   // người dùng đã đóng hộp thì không bật lại
}
function _knOpenDetail(id){
  _knd = { id:String(id), data:null, loading:false, busy:false, err:'', msg:'', failAsk:false, failNote:'', seq:0 };
  _kndRender(); return _kndLoad();
}
function _kndEdit(){ if (_knd && _knd.data && typeof _knOpenEdit === 'function') _knOpenEdit(_knd.data.order); }
// Gửi 1 thay đổi rồi tải lại đơn + bảng. Trả true nếu server nhận.
async function _kndSend(action, body, okMsg){
  var s = _knd; if (!s || s.busy) return false;
  s.busy = true; s.msg = '⏳ Đang lưu…'; s.err = ''; _kndRender();
  var d = null, err = '';
  try { d = await _knPost(action, body); } catch(e){ err = 'Lỗi kết nối: ' + (e && e.message || e); }
  s.busy = false;
  var good = !!(d && d.ok);
  if (_knd !== s){ if (good) _knLoad(); else _knToast('❌ ' + (err || (d && d.error) || 'Không lưu được.')); return good; }
  s.msg = good ? okMsg : '';
  if (!good) err = err || (d && (d.error || d.message)) || 'Không lưu được.';
  if (good){ _knLoad(); await _kndLoad(); }
  else { s.err = err; if (_kndOpenNow()) _kndRender(); else _knToast('❌ ' + err); }
  return good;
}
function _kndMove(stage){
  var s = _knd; if (!s || !s.data || s.busy || s.data.order.stage === stage) return;
  if (stage === 'Thất bại'){ s.failAsk = true; _kndRender(); var t = document.getElementById('knd-fail'); if (t && t.focus) t.focus(); return; }
  s.failAsk = false;
  return _kndSend('kenhMove', { id:s.id, stage:stage, note:'' }, '✓ Đã chuyển sang "' + stage + '".');
}
function _kndFailCancel(){ if (!_knd) return; _knd.failAsk = false; _knd.failNote = ''; _kndRender(); }
async function _kndFailOk(){
  var s = _knd; if (!s) return;
  var note = String(s.failNote || '').trim();
  if (!note){ s.err = '⚠ Phải ghi lý do thất bại.'; _kndRender(); return; }
  s.failAsk = false;
  var good = await _kndSend('kenhMove', { id:s.id, stage:'Thất bại', note:note }, '✓ Đã chuyển sang "Thất bại".');
  if (good) s.failNote = ''; else if (_knd === s){ s.failAsk = true; if (_kndOpenNow()) _kndRender(); }
}
function _kndFollow(u){
  if (!_knd || !_knd.data || !u) return;
  var l = (_knd.data.order.followers || []).slice(); if (l.indexOf(u) >= 0) return; l.push(u);
  return _kndSend('kenhFollow', { id:_knd.id, followers:l }, '✓ Đã thêm người theo dõi.');
}
function _kndUnfollow(i){
  if (!_knd || !_knd.data) return;
  var l = (_knd.data.order.followers || []).slice(); l.splice(i, 1);
  return _kndSend('kenhFollow', { id:_knd.id, followers:l }, '✓ Đã bỏ người theo dõi.');
}

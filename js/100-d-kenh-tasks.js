// ════════════════════════════════════════════════════════════════════
//  ĐƠN CÁC KÊNH — bước B5/8: công việc trong đơn (giao bộ phận check tiền, đánh dấu xong, mở lại, sửa, xoá).
//  Backend: GAS POST kenhTaskSave {id, task} / kenhTaskDone {taskId, done, note} / kenhTaskEdit {id, taskId, task} / kenhTaskDelete {id, taskId} (khối 36_CrmStage).
//  Cắm vào trang chi tiết (js/100-c) qua _knTasksHtml(d). Bản nháp nằm trong _knd nên đóng đơn là bỏ.
//  Nạp SAU js/100-c. Test: tools/test-kenh-tasks-ui.js
// ════════════════════════════════════════════════════════════════════
var KNT_DEPTS = ['Kế toán', 'Phòng sản xuất', 'Kho thành phẩm', 'Đóng hàng', 'CSKH'];
function _kntMe(d){ return String((d.me && d.me.username) || '').toLowerCase(); }
// Cùng luật với server: admin, người được giao, hoặc người tạo việc.
function _kntAsgHas(asg, me){ return !!me && String(asg || '').toLowerCase().split(',').some(function(x){ return x.trim() === me; }); }   // assignee có thể là DANH SÁCH username (việc Check tiền giao cả phòng)
function _kntCanTick(d, t){ var me = _kntMe(d); return !!d.isAdmin || (!!me && (_kntAsgHas(t.assignee, me) || (t.kind !== 'money' && String(t.createdBy || '').toLowerCase() === me))); }   // việc Check tiền: người tạo (sale) KHÔNG tự tick
// Sửa / xoá (cùng luật server): admin hoặc người tạo việc. Việc Check tiền tự động: không sửa; chỉ admin xoá khi còn chờ.
function _kntIsOwner(d, t){ var me = _kntMe(d); return !!d.isAdmin || (!!me && String(t.createdBy || '').toLowerCase() === me); }
function _kntCanEdit(d, t){ return t.status !== 'done' && t.kind !== 'money' && _kntIsOwner(d, t); }
function _kntCanDel(d, t){ return t.kind === 'money' ? !!d.isAdmin && t.status !== 'done' : _kntIsOwner(d, t); }
function _kntFind(id){ return ((_knd && _knd.data && _knd.data.tasks) || []).filter(function(t){ return String(t.id) === String(id); })[0]; }
// Mốc giờ → giá trị ô datetime-local (giờ trên máy).
function _kntLocalDt(ts){ var n = Number(ts); if (!n) return ''; var d = new Date(n); return d.getFullYear() + '-' + _knPad(d.getMonth() + 1) + '-' + _knPad(d.getDate()) + 'T' + _knPad(d.getHours()) + ':' + _knPad(d.getMinutes()); }
// Việc chưa xong lên trước (hạn gần nhất trước, không hạn sau cùng), rồi việc đã xong (mới xong trước).
function _kntSort(list){
  return (list || []).slice().sort(function(a, b){
    var da = a.status === 'done', db = b.status === 'done';
    if (da !== db) return da ? 1 : -1;
    if (da) return (Number(b.doneAt) || 0) - (Number(a.doneAt) || 0);
    return (Number(a.dueAt) || Infinity) - (Number(b.dueAt) || Infinity) || (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0);
  });
}
function _kntRow(d, t){
  var E = _knEsc, done = t.status === 'done', late = !done && Number(t.dueAt) && Number(t.dueAt) < Date.now(), can = _kntCanTick(d, t), dis = _knd.busy ? ' disabled' : '';
  var meta = [E(t.assigneeName || (t.assignee ? _knPersonName(t.assignee) : 'Chưa giao ai'))];
  if (t.kind === 'money') meta.unshift('💰 tự động từ ảnh CK');
  if (t.kind === 'stage') meta.unshift('➡ tự động theo luồng');
  if (t.dept) meta.push(E(t.dept));
  if (Number(t.dueAt)) meta.push('<span' + (late ? ' style="color:#dc2626;font-weight:700"' : '') + '>' + (late ? '⚠ Quá hạn ' : 'Hạn ') + E(_knDmyHm(t.dueAt)) + '</span>');
  var id = E(JSON.stringify(String(t.id)));
  var btn = !can ? '' : done ? '<button class="btn sm"' + dis + ' onclick="_kntReopen(' + id + ')">Mở lại</button>' : '<button class="btn sm"' + dis + ' onclick="_kntAsk(' + id + ')">✓ Xong</button>';
  var ask = (!done && can && _knd.tick && _knd.tick.id === String(t.id)) ?
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><input id="knt-note" value="' + E(_knd.tick.note) + '" oninput="_knd.tick.note=this.value" placeholder="Ghi chú (vd: đã nhận đủ tiền)" style="flex:1 1 180px;min-width:0;padding:6px 8px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--surface,#fff);color:inherit">' +
    '<button class="btn sm primary"' + dis + ' onclick="_kntDone()">Xác nhận xong</button><button class="btn sm" onclick="_kntAsk(\'\')">Bỏ qua</button></div>' : '';
  if (_kntCanEdit(d, t)) btn += '<button class="btn sm"' + dis + ' title="Sửa công việc" onclick="_kntEdit(' + id + ')">✎ Sửa</button>';
  if (_kntCanDel(d, t)) btn += '<button class="btn sm"' + dis + ' title="Xoá công việc" onclick="_kntDel(' + id + ')">🗑 Xoá</button>';
  return '<div style="border:1px solid ' + (late ? '#dc2626' : 'var(--border)') + ';border-radius:8px;padding:8px 10px;margin-bottom:6px">' +
    '<div style="display:flex;gap:8px;justify-content:space-between;align-items:flex-start;flex-wrap:wrap"><div style="flex:1 1 220px;min-width:0;word-break:break-word"><div style="font-size:13px;font-weight:700' + (done ? ';text-decoration:line-through;opacity:.7' : '') + '">' + (done ? '✅ ' : '⬜ ') + E(t.title) + '</div>' +
    '<div style="font-size:11px;color:var(--muted)">' + meta.join(' · ') + '</div>' +
    (t.note ? '<div style="font-size:12px;white-space:pre-wrap;margin-top:2px">' + E(t.note) + '</div>' : '') +
    (done ? '<div style="font-size:11px;margin-top:2px">Xong bởi ' + E(_knPersonName(t.doneBy)) + ' · ' + E(_knDmyHm(t.doneAt)) + (t.doneNote ? ' — ' + E(t.doneNote) : '') + '</div>' : '') +
    '</div>' + (btn ? '<div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;margin-left:auto">' + btn + '</div>' : '') + '</div>' + ask + '</div>';
}
function _kntForm(){
  var f = _knd.task, E = _knEsc;
  var inp = 'width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--surface,#fff);color:inherit';
  var lab = function(t, body, full){ return '<label style="display:block;font-size:12px;color:var(--muted);' + (full ? 'grid-column:1/-1' : '') + '">' + t + body + '</label>'; };
  var input = function(k, extra){ return '<input id="knt-' + k + '" value="' + E(f[k]) + '" ' + (extra || '') + ' oninput="_kntSet(\'' + k + '\',this.value)" style="' + inp + '">'; };
  var people = _knPeople();
  // Người đang được giao không còn trong danh sách (khoá tài khoản…) vẫn phải hiện đúng, không thành "Chưa giao".
  if (f.assignee && !people.some(function(p){ return p.username === f.assignee; })) people = people.concat([{ username:f.assignee, name:f.assigneeName || f.assignee }]);
  var opts = people.map(function(p){ return '<option value="' + E(p.username) + '"' + (f.assignee === p.username ? ' selected' : '') + '>' + E(p.name) + '</option>'; }).join('');
  return '<div id="knt-form" style="border:1px dashed var(--border);border-radius:8px;padding:10px">' +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px">' +
    lab('Tên công việc <b style="color:#dc2626">*</b>', input('title', 'placeholder="vd: Check tiền cọc" autocomplete="off"'), true) +
    lab('Giao cho', '<select id="knt-assignee" onchange="_kntSet(\'assignee\',this.value)" style="' + inp + '"><option value="">— Chưa giao —</option>' + opts + '</select>') +
    lab('Bộ phận', input('dept', 'list="knt-dept-list" autocomplete="off"') + '<datalist id="knt-dept-list">' + KNT_DEPTS.map(function(x){ return '<option value="' + E(x) + '">'; }).join('') + '</datalist>') +
    lab('Hạn xong', input('due', 'type="datetime-local"')) +
    lab('Ghi chú', input('note', 'autocomplete="off"'), true) + '</div>' +
    (f.err ? '<div style="color:#b91c1c;font-size:12px;margin-top:6px">' + E(f.err) + '</div>' : '') +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px"><button class="btn sm" onclick="_kntCancel()">Huỷ</button><button id="knt-save" class="btn sm primary"' + (_knd.busy ? ' disabled' : '') + ' onclick="_kntSave()">' + (_knd.busy ? '⏳ Đang lưu…' : f.editId ? 'Lưu thay đổi' : 'Giao việc') + '</button></div></div>';
}
function _knTasksHtml(d){
  var list = d.tasks || [], open = list.filter(function(t){ return t.status !== 'done'; }).length;
  var ed = _knd.task && _knd.task.editId;
  // Việc đang sửa vừa bị người khác xoá → bỏ ô sửa (không để kẹt mất nút giao việc).
  if (ed && !list.some(function(t){ return String(t.id) === ed; })){ _knd.task = null; ed = ''; }
  var add = (ed || !d.canEdit) ? '' : _knd.task ? _kntForm() :
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' + (_kntMoneyTask(d) ? '' : '<button class="btn sm" onclick="_kntNew(\'money\')">💰 Giao check tiền</button>') + '<button class="btn sm" onclick="_kntNew()">＋ Thêm công việc</button></div>';
  return _knOrderLinkHtml(d) + _knMoneyHtml(d) + '<div style="margin-top:16px"><div style="font-size:11px;font-weight:700;color:var(--muted);margin-bottom:6px">CÔNG VIỆC' + (list.length ? ' · còn ' + open + '/' + list.length + ' chưa xong' : '') + '</div>' +
    (_kntSort(list).map(function(t){ return ed === String(t.id) ? '<div style="margin-bottom:6px">' + _kntForm() + '</div>' : _kntRow(d, t); }).join('') || '<div style="font-size:12px;color:var(--muted);margin-bottom:6px">Chưa có công việc nào.</div>') + add + '</div>';
}
// ── B5b: khối "Đơn CRM" (liên kết đơn kênh ↔ đơn CRM) ──
function _knOrderLinkHtml(d){
  var o = d.order || {}, E = _knEsc, box = 'border-radius:8px;padding:9px 11px;margin-top:14px;font-size:13px';
  if (o.crmOrderId) return '<div style="' + box + ';background:#eff6ff;border:1px solid #bfdbfe"><b style="color:#1d4ed8">🧾 Đã lên đơn CRM ' + E(o.crmOrderId) + '</b>' +
    (typeof croOpen === 'function' ? ' <button class="btn sm" data-id="' + E(o.crmOrderId) + '" onclick="croOpen({orderId:this.dataset.id})">Xem đơn</button>' : '') + '</div>';
  if (d.canMakeOrder) return '<div style="' + box + ';background:#eff6ff;border:1px solid #bfdbfe"><b style="color:#1d4ed8">🧾 Bộ phận lên đơn: lập đơn CRM chi tiết</b>' +
    '<div style="font-size:12px;color:var(--muted);margin:3px 0 6px">Mở màn Tạo đơn điền sẵn khách, kênh, sale, tiền cọc; bạn chọn sản phẩm từ bảng giá.</div><button class="btn sm primary" onclick="_kndMakeOrder()">🧾 Lên đơn CRM</button></div>';
  var idx = (d.stages || []).indexOf(o.stage);
  if (idx > 0 && d.nextStage) return '<div style="' + box + ';background:var(--surface2,#f3f4f6);font-size:12px;color:var(--muted)">Chưa có đơn CRM — chờ bộ phận lên đơn lập.</div>';
  return '';
}
function _kndMakeOrder(){
  if (!_knd || !_knd.data || !_knd.data.canMakeOrder) return;
  var o = _knd.data.order;
  if (typeof _coOpenFromKenh !== 'function') { if (typeof _knToast === 'function') _knToast('❌ Chưa nạp màn Tạo đơn.'); return; }
  _kndClose();
  if (!_coOpenFromKenh(o) && typeof _knToast === 'function') _knToast('❌ Không mở được màn Tạo đơn.');
}
// ── B3b: khối "Check tiền" ở đầu mục công việc (ảnh chuyển khoản → kế toán xác nhận) ──
function _kntMoneyTask(d){ var l = d.tasks || []; for (var i = 0; i < l.length; i++) if (l[i].kind === 'money') return l[i]; return null; }
function _knMoneyCan(d){ var t = _kntMoneyTask(d); return !!t && (!!d.isAdmin || _kntAsgHas(t.assignee, _kntMe(d))); }
function _knMoneyHtml(d){
  var o = d.order || {}, E = _knEsc, t = _kntMoneyTask(d), imgs = []; try { imgs = JSON.parse(o.transferImages || '[]'); } catch(e){}
  if (!t && !(Array.isArray(imgs) && imgs.length)) return '';
  var can = _knMoneyCan(d), dis = _knd.busy ? ' disabled' : '', box = 'border-radius:8px;padding:9px 11px;margin-top:14px;font-size:13px';
  if (Number(o.moneyOkAt)) {
    return '<div style="' + box + ';background:#f0fdf4;border:1px solid #bbf7d0"><b style="color:#166534">✅ Đã check tiền chuyển khoản</b> <span style="color:var(--muted);font-size:12px">· ' + E(_knPersonName(o.moneyOkBy)) + ' · ' + E(_knDmyHm(o.moneyOkAt)) + '</span>' +
      (o.moneyNote ? '<div style="margin-top:2px;white-space:pre-wrap">' + E(o.moneyNote) + '</div>' : '') +
      (can ? '<div style="margin-top:6px"><button class="btn sm"' + dis + ' onclick="_knMoneyUndo()">Bỏ xác nhận</button></div>' : '') + '</div>';
  }
  var who = t ? E(t.assigneeName || 'phòng check tiền') : 'kế toán';
  return '<div style="' + box + ';background:#fffbeb;border:1px solid #fde68a"><b style="color:#92400e">⏳ Chờ ' + who + ' check tiền chuyển khoản</b>' +
    (can ? '<div style="font-size:12px;color:var(--muted);margin:3px 0 6px">Xem ảnh chuyển khoản ở mục Ảnh chuyển khoản bên dưới (có thể thêm ảnh), đối chiếu số tiền rồi xác nhận.</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap"><input id="knt-mnote" value="' + E((_knd.money && _knd.money.note) || '') + '" oninput="_knMoneyNote(this.value)" placeholder="Ghi chú (vd: đủ 500.000đ)" style="flex:1 1 180px;min-width:0;padding:6px 8px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--surface,#fff);color:inherit">' +
      '<button class="btn sm primary"' + dis + ' onclick="_knMoneyOk()">✅ Đã check tiền</button></div>' : '<div style="font-size:12px;color:var(--muted)">Đã tự giao việc cho phòng check tiền. Bạn vẫn chuyển tiếp đơn bình thường, không cần chờ.</div>') + '</div>';
}
function _knMoneyNote(v){ if (_knd) _knd.money = { note: v }; }
async function _knMoneyOk(){
  var s = _knd; if (!s || !s.data || s.busy) return;
  var note = String((s.money && s.money.note) || '').trim();
  var good = await _kndSend('kenhMoneyOk', { id: s.id, ok: true, note: note }, '✓ Đã xác nhận check tiền.');
  if (good && _knd === s){ s.money = null; if (_kndOpenNow()) _kndRender(); }
}
function _knMoneyUndo(){ if (!_knd || !_knd.data) return; return _kndSend('kenhMoneyOk', { id: _knd.id, ok: false }, '✓ Đã bỏ xác nhận, việc check tiền mở lại.'); }
function _kntNew(kind){
  if (!_knd || !_knd.data) return;
  var money = kind === 'money';
  _knd.task = { title:money ? 'Check tiền' : '', assignee:'', dept:money ? 'Kế toán' : '', due:'', note:'', err:'' };
  _kndRender(); var el = document.getElementById(money ? 'knt-assignee' : 'knt-title'); if (el && el.focus) el.focus();
}
function _kntEdit(id){
  var t = _kntFind(id); if (!t || _knd.busy) return;
  _knd.tick = null;
  _knd.task = { editId:String(t.id), title:String(t.title || ''), assignee:String(t.assignee || ''), assigneeName:t.assigneeName || '', dept:String(t.dept || ''), due:_kntLocalDt(t.dueAt), note:String(t.note || ''), err:'' };
  _kndRender(); var el = document.getElementById('knt-title'); if (el && el.focus) el.focus();
}
async function _kntDel(id){
  var s = _knd, t = _kntFind(id); if (!t || s.busy) return;
  if (!(await uiConfirm('Xoá công việc "' + t.title + '"? Xoá rồi không lấy lại được.', { danger:true }))) return;
  if (_knd !== s || s.busy) return;
  if (!(await _kndSend('kenhTaskDelete', { id:s.id, taskId:String(id) }, '✓ Đã xoá công việc.'))) return;
  if (s.tick && s.tick.id === String(id)) s.tick = null;
  if (s.task && s.task.editId === String(id)) s.task = null;
  if (_knd === s && _kndOpenNow()) _kndRender();
}
function _kntSet(k, v){ if (_knd && _knd.task) _knd.task[k] = v; }
function _kntCancel(){ if (!_knd) return; _knd.task = null; _kndRender(); }
async function _kntSave(){
  var s = _knd; if (!s || !s.data || !s.task || s.busy) return;
  var f = s.task, title = String(f.title).trim();
  if (!title){ f.err = '⚠ Nhập tên công việc.'; _kndRender(); return; }
  var dueAt = f.due ? new Date(f.due).getTime() : 0;
  f.err = '';
  var body = { id:s.id, task:{ title:title, assignee:f.assignee, dept:String(f.dept).trim(), dueAt:isFinite(dueAt) ? dueAt : 0, note:String(f.note).trim() } };
  if (f.editId) body.taskId = f.editId;
  var good = await _kndSend(f.editId ? 'kenhTaskEdit' : 'kenhTaskSave', body, f.editId ? '✓ Đã lưu công việc.' : '✓ Đã giao công việc.');
  if (_knd !== s || s.task !== f) return;
  if (good) s.task = null;
  // Lỗi mạng có thể xảy ra SAU khi máy chủ đã lưu → nhắc kiểm tra để không giao trùng.
  else { f.err = '❌ ' + s.err + (/kết nối/i.test(s.err) ? (f.editId ? ' — bấm ↻ kiểm tra đã lưu chưa rồi hãy lưu lại.' : ' — bấm ↻ kiểm tra đã có việc chưa rồi hãy giao lại.') : ''); s.err = ''; }
  if (_kndOpenNow()) _kndRender();
}
function _kntAsk(id){ if (!_knd) return; _knd.tick = id ? { id:String(id), note:'' } : null; _kndRender(); var el = document.getElementById('knt-note'); if (el && el.focus) el.focus(); }
async function _kntDone(){
  var s = _knd; if (!s || !s.tick || s.busy) return;
  var t = s.tick, good = await _kndSend('kenhTaskDone', { taskId:t.id, done:true, note:String(t.note).trim() }, '✓ Đã đánh dấu xong.');
  if (good && s.tick === t){ s.tick = null; if (_knd === s && _kndOpenNow()) _kndRender(); }
}
function _kntReopen(id){ if (!_knd || !_knd.data) return; return _kndSend('kenhTaskDone', { taskId:String(id), done:false, note:'' }, '✓ Đã mở lại công việc.'); }

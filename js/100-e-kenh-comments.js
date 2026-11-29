// ════════════════════════════════════════════════════════════════════
//  ĐƠN CÁC KÊNH — bước B6/8: thảo luận trong đơn (bình luận + dòng hệ thống: ai tạo, chuyển giai đoạn, giao việc…).
//  Backend: GAS POST kenhComment {id, text, attach[{name,url}]} (khối 36_CrmStage). Ai xem được đơn đều bình luận được.
//  Cắm vào trang chi tiết (js/100-c) qua _knCommentsHtml(d). Bản nháp nằm trong _knd.cmt.
//  Nạp SAU js/100-c. Test: tools/test-kenh-comments-ui.js
// ════════════════════════════════════════════════════════════════════
// Chỉ cho bấm link http/https (server không lọc giao thức → chặn javascript:, data: ở đây).
function _kncSafeUrl(u){ u = String(u || '').trim(); return /^https?:\/\//i.test(u) ? u : ''; }
function _kncText(t){
  return String(t == null ? '' : t).split(/(https?:\/\/[^\s<>"']+)/i).map(function(p, i){
    return i % 2 ? '<a href="' + _knEsc(p) + '" target="_blank" rel="noopener noreferrer">' + _knEsc(p) + '</a>' : _knEsc(p);
  }).join('');
}
function _kncAttachHtml(list){
  if (typeof _knFileTile === 'function'){ var t = (list || []).map(function(a){ return _knFileTile(a); }).join(''); return t ? '<div style="margin-top:4px;display:flex;gap:6px;flex-wrap:wrap">' + t + '</div>' : ''; }
  var l = (list || []).map(function(a){
    var url = _kncSafeUrl(typeof a === 'string' ? a : a && a.url), name = (a && a.name) || 'Tệp đính kèm';
    return url ? '<a href="' + _knEsc(url) + '" target="_blank" rel="noopener noreferrer" style="font-size:12px;margin-right:10px">📎 ' + _knEsc(name) + '</a>' : '';
  }).join('');
  return l ? '<div style="margin-top:4px;word-break:break-all">' + l + '</div>' : '';
}
function _kncRow(d, c){
  var E = _knEsc, who = c.byName || _knPersonName(c.by);
  if (c.kind === 'sys') return '<div style="font-size:11px;color:var(--muted);padding:3px 2px;word-break:break-word">• <b>' + E(who) + '</b> ' + E(c.text) + ' · ' + E(_knDmyHm(c.at)) + '</div>';
  var mine = String(c.by || '').toLowerCase() === String((d.me && d.me.username) || '').toLowerCase();
  return '<div class="knc-user" style="border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin:5px 0;word-break:break-word' + (mine ? ';background:var(--surface2,#f3f4f6)' : '') + '">' +
    '<div style="font-size:11px;color:var(--muted)"><b style="color:var(--text)">' + E(who) + '</b> · ' + E(_knDmyHm(c.at)) + '</div>' +
    (c.text ? '<div style="font-size:13px;white-space:pre-wrap">' + _kncText(c.text) + '</div>' : '') + _kncAttachHtml(c.attach) + '</div>';
}
function _kncDraft(){ return _knd.cmt || (_knd.cmt = { text:'', attach:[], err:'', onlyUser:false }); }
function _knCommentsHtml(d){
  var f = _kncDraft(), all = d.comments || [], users = all.filter(function(c){ return c.kind !== 'sys'; }).length;
  var list = f.onlyUser ? all.filter(function(c){ return c.kind !== 'sys'; }) : all;
  return '<div id="knc-root" style="margin-top:16px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:4px">' +
    '<span style="font-size:11px;font-weight:700;color:var(--muted)">THẢO LUẬN' + (users ? ' · ' + users + ' bình luận' : '') + '</span>' +
    '<label style="font-size:11px;color:var(--muted);cursor:pointer"><input type="checkbox"' + (f.onlyUser ? ' checked' : '') + ' onchange="_kncOnly(this.checked)"> Chỉ xem bình luận</label></div>' +
    (list.map(function(c){ return _kncRow(d, c); }).join('') || '<div style="font-size:12px;color:var(--muted);padding:3px 0">Chưa có bình luận nào.</div>') +
    '<textarea id="knc-text" rows="2" placeholder="Viết bình luận… (Ctrl+Enter để gửi)" oninput="_kncDraft().text=this.value" onkeydown="_kncKey(event)" onpaste="if(typeof _knPaste===\'function\')_knPaste(event,\'cmt\')" style="width:100%;box-sizing:border-box;margin-top:6px;padding:8px 10px;border:1px solid var(--border);border-radius:8px;font-size:13px;background:var(--surface,#fff);color:inherit">' + _knEsc(f.text) + '</textarea>' +
    (typeof _knPickerHtml === 'function' ? _knPickerHtml('cmt') : '') +
    (f.err ? '<div style="color:#b91c1c;font-size:12px;margin-top:4px">' + _knEsc(f.err) + '</div>' : '') +
    '<div style="display:flex;justify-content:flex-end;margin-top:6px"><button class="btn sm primary"' + (_knd.busy ? ' disabled' : '') + ' onclick="_kncSend()">' + (_knd.busy ? '⏳ Đang lưu…' : 'Gửi bình luận') + '</button></div></div>';
}
function _kncOnly(v){ if (!_knd) return; _kncDraft().onlyUser = !!v; _kndRender(); }
function _kncKey(ev){ if (ev && ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)){ if (ev.preventDefault) ev.preventDefault(); _kncSend(); } }
async function _kncSend(){
  var s = _knd; if (!s || !s.data || s.busy) return;
  var f = _kncDraft(), text = String(f.text).trim(), att = f.attach.slice();
  if (!text && !att.length){ f.err = '⚠ Viết nội dung hoặc chọn ảnh trước khi gửi.'; _kndRender(); return; }
  if (typeof _knUploading === 'function' && _knUploading('cmt')){ f.err = '⏳ Đợi tải ảnh xong rồi gửi.'; _kndRender(); return; }
  f.err = '';
  var good = await _kndSend('kenhComment', { id:s.id, text:text, attach:att }, '✓ Đã gửi bình luận.');
  if (_knd !== s) return;
  // Gõ thêm trong lúc đang gửi thì giữ phần mới gõ.
  if (good){ if (String(f.text).trim() === text) f.text = ''; f.attach = f.attach.filter(function(a){ return att.indexOf(a) < 0; }); }
  else { f.err = '❌ ' + s.err + (/kết nối/i.test(s.err) ? ' — bấm ↻ kiểm tra đã gửi chưa rồi hãy gửi lại.' : ''); s.err = ''; }
  if (_kndOpenNow()) _kndRender();
}

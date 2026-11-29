// ════════════════════════════════════════════════════════════════════
//  ĐƠN CÁC KÊNH — bước B7/8: ảnh / tệp đính kèm (hình chuyển khoản, tài liệu, ảnh trong bình luận).
//  Backend: GAS POST kenhUpload (tải lên Drive 'CRM_DonKenh') + kenhAttach (gắn / gỡ trên đơn) — khối 36_CrmStage.
//  "slot": 'cmt' = bình luận đang viết; 'f:<mục>' = hộp tạo đơn; 'd:<mục>' = trang chi tiết (tải xong gắn luôn vào đơn).
//  <mục> = transferImages | attachments. Cắm vào js/100-c (_knFilesHtml), 100-b (_knPickerHtml 'f:'), 100-e (_knPickerHtml 'cmt').
//  Nạp SAU js/100-e. Test: tools/test-kenh-files-ui.js
// ════════════════════════════════════════════════════════════════════
var KNF_FILE_MAX = 6 * 1024 * 1024;
var KNF_TITLES = { transferImages:'Hình chuyển khoản', attachments:'Tài liệu đính kèm' };
var KNF_ACCEPT = { transferImages:'image/*,.pdf', attachments:'image/*,.pdf,.doc,.docx,.xls,.xlsx', cmt:'image/*,.pdf,.doc,.docx,.xls,.xlsx' };
var KNF_EXT_MIME = { jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp', gif:'image/gif', heic:'image/heic', heif:'image/heif', pdf:'application/pdf', doc:'application/msword', xls:'application/vnd.ms-excel',
  docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
// Nơi giữ danh sách + trạng thái tải của 1 slot (đối tượng nháp). Đóng nháp thì kết quả tải muộn không rơi vào nháp khác.
function _knSlot(slot){
  var p = String(slot).split(':');
  if (slot === 'cmt') return _knd ? { owner:_kncDraft(), key:'attach', max:10, accept:KNF_ACCEPT.cmt } : null;
  var owner = p[0] === 'f' ? _knf : _knd;
  return owner && KNF_TITLES[p[1]] ? { owner:owner, key:p[1], max:20, accept:KNF_ACCEPT[p[1]], detail:p[0] === 'd' } : null;
}
function _knState(x){ var u = x.owner.up || (x.owner.up = {}); return u[x.key] || (u[x.key] = { busy:0, err:'' }); }
function _knUploading(slot){ var x = _knSlot(slot); return !!(x && _knState(x).busy); }
function _knDriveThumb(url){ var m = /^https:\/\/drive\.google\.com\/(?:file\/d\/|[^?]*\?(?:[^#]*&)?id=)([A-Za-z0-9_-]{10,})/.exec(url); return m ? 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w200' : ''; }
// 1 tệp: ảnh Drive → ô xem trước; còn lại → link tên tệp. Link không phải http/https thì không hiện.
function _knFileTile(a, removeJs){
  var url = _kncSafeUrl(typeof a === 'string' ? a : a && a.url), name = (a && a.name) || 'Tệp đính kèm';
  if (!url) return '';
  var thumb = /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(name) ? _knDriveThumb(url) : '';
  var body = thumb ? '<img src="' + _knEsc(thumb) + '" alt="' + _knEsc(name) + '" loading="lazy" onerror="this.replaceWith(document.createTextNode(\'📷 Ảnh\'))" style="width:76px;height:76px;object-fit:cover;border-radius:6px;display:block">' : '📎 ' + _knEsc(name);
  return '<span style="display:inline-flex;align-items:flex-start;gap:2px;max-width:100%;border:1px solid var(--border);border-radius:8px;padding:3px 6px;font-size:12px;word-break:break-all">' +
    '<a href="' + _knEsc(url) + '" target="_blank" rel="noopener noreferrer" title="' + _knEsc(name) + '">' + body + '</a>' +
    (removeJs ? '<b title="Gỡ" style="cursor:pointer;padding:0 2px" onclick="' + _knEsc(removeJs) + '">✕</b>' : '') + '</span>';
}
function _knAddBtn(slot, x, label){
  return '<label class="btn sm" style="cursor:pointer">' + label + '<input type="file" multiple accept="' + x.accept + '" style="display:none" onchange="_knPick(\'' + slot + '\',this)"></label>';
}
function _knPickerInner(slot){
  var x = _knSlot(slot); if (!x) return '';
  var st = _knState(x), list = x.detail ? ((x.owner.data && x.owner.data.order[x.key]) || []) : (x.owner[x.key] || []);
  var can = !x.detail || (x.owner.data && x.owner.data.canEdit);
  var tiles = list.map(function(a, i){ return _knFileTile(a, can ? '_knRemoveFile(\'' + slot + '\',' + i + ')' : ''); }).join('');
  var add = !can ? '' : st.busy ? '<span style="font-size:12px;color:var(--muted)">⏳ Đang tải ' + st.busy + ' tệp…</span>' : _knAddBtn(slot, x, slot === 'cmt' ? '📷 Đính ảnh / tệp' : '📷 Thêm');
  return '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + tiles + add + (!tiles && !can ? '<span style="font-size:12px;color:var(--muted)">—</span>' : '') + '</div>' +
    (st.err ? '<div style="color:#b91c1c;font-size:12px;margin-top:3px">' + _knEsc(st.err) + '</div>' : '');
}
function _knPickerId(slot){ var p = String(slot).split(':'); return slot === 'cmt' ? 'knc-files' : (p[0] === 'f' ? 'knf' : 'knd') + '-files-' + p[1]; }
function _knPickerHtml(slot){ return '<div id="' + _knPickerId(slot) + '" style="margin-top:4px">' + _knPickerInner(slot) + '</div>'; }
// Chỉ vẽ lại ô tệp (không vẽ lại cả hộp → không mất con trỏ đang gõ).
function _knPickerRender(slot){ var b = document.getElementById(_knPickerId(slot)); if (b) b.innerHTML = _knPickerInner(slot); }
function _knFilesHtml(){
  return Object.keys(KNF_TITLES).map(function(k){
    return '<div style="margin-top:12px"><div style="font-size:11px;font-weight:700;color:var(--muted)">' + KNF_TITLES[k].toUpperCase() + '</div>' + _knPickerHtml('d:' + k) + '</div>';
  }).join('');
}
// Đọc tệp → base64. Ảnh lớn thu về tối đa 1600px (ảnh điện thoại vài MB vẫn gửi được).
function _knReadFile(file, mime){
  var raw = function(){ return new Promise(function(ok, no){ var r = new FileReader(); r.onload = function(){ ok({ b64:String(r.result).split(',')[1] || '', mime:mime, name:file.name }); }; r.onerror = function(){ no(new Error('Không đọc được tệp.')); }; r.readAsDataURL(file); }); };
  if (!/^image\/(jpeg|png|webp)$/.test(mime) || file.size < 600 * 1024) return raw();
  return new Promise(function(ok, no){
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function(){
      var s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok({ b64:c.toDataURL('image/jpeg', 0.86).split(',')[1], mime:'image/jpeg', name:String(file.name || 'anh').replace(/\.\w+$/, '') + '.jpg' });
    };
    img.onerror = function(){ URL.revokeObjectURL(url); raw().then(ok, no); };
    img.src = url;
  });
}
async function _knUploadOne(file){
  var ext = String(file.name || '').toLowerCase().replace(/^.*\./, ''), mime = String(file.type || '').toLowerCase() || KNF_EXT_MIME[ext] || '';
  var allowed = Object.keys(KNF_EXT_MIME).some(function(k){ return KNF_EXT_MIME[k] === mime; });
  if (!allowed) throw new Error('"' + file.name + '": chỉ nhận ảnh, PDF, Word, Excel.');
  var p = await _knReadFile(file, mime);
  if (p.b64.length * 0.75 > KNF_FILE_MAX + 2) throw new Error('"' + file.name + '": quá 6MB.');
  var d = await _knPost('kenhUpload', { name:p.name || 'anh.' + (mime.split('/')[1] || 'jpg'), mimeType:p.mime, base64:p.b64 });
  if (!d || !d.ok || !d.file) throw new Error((d && (d.error || d.message)) || 'Tải lên lỗi (GAS chưa deploy kenhUpload?).');
  return d.file;
}
function _knPick(slot, input){ var f = Array.prototype.slice.call((input && input.files) || []); if (input) input.value = ''; return _knAddFiles(slot, f); }
// Dán ảnh chụp màn hình (Ctrl+V) vào ô bình luận.
function _knPaste(ev, slot){
  var items = (ev && ev.clipboardData && ev.clipboardData.files) || [], f = Array.prototype.slice.call(items);
  if (!f.length) return; if (ev.preventDefault) ev.preventDefault(); return _knAddFiles(slot, f);
}
async function _knAddFiles(slot, files){
  var x = _knSlot(slot); if (!x || !files.length) return;
  var st = _knState(x); if (st.busy) return;
  var have = x.detail ? ((x.owner.data && x.owner.data.order[x.key]) || []) : (x.owner[x.key] || []);
  if (have.length + files.length > x.max){ st.err = 'Tối đa ' + x.max + ' tệp.'; _knPickerRender(slot); return; }
  st.err = ''; st.busy = files.length;
  var orderId = x.detail ? x.owner.id : '', done = [], errs = [];
  var show = function(){ var now = _knSlot(slot); if (now && now.owner === x.owner) _knPickerRender(slot); };
  show();
  for (var i = 0; i < files.length; i++){
    try { var f = await _knUploadOne(files[i]); done.push(f); if (!x.detail) (x.owner[x.key] || (x.owner[x.key] = [])).push(f); }
    catch(e){ errs.push(String(e && e.message || e)); }
    st.busy--; show();
  }
  st.err = errs.join(' · ');
  if (x.detail && done.length){ st.busy = 1; show(); await _knAttach(x, orderId, { add:done }); st.busy = 0; }
  show();
}
// Gắn / gỡ tệp trên đơn đã có rồi tải lại trang chi tiết.
async function _knAttach(x, id, change){
  var d = null, err = '';
  try { d = await _knPost('kenhAttach', Object.assign({ id:id, slot:x.key }, change)); }
  catch(e){ err = 'Lỗi kết nối: ' + (e && e.message || e) + ' — bấm ↻ kiểm tra rồi thử lại.'; }
  if (d && d.ok){ if (_knd === x.owner) await _kndLoad(); return true; }
  err = err || (d && (d.error || d.message)) || 'Không lưu được tệp.';
  _knState(x).err = err; if (_knd !== x.owner) _knToast('❌ ' + err);
  return false;
}
async function _knRemoveFile(slot, i){
  var x = _knSlot(slot); if (!x) return;
  if (!x.detail){ (x.owner[x.key] || []).splice(i, 1); _knPickerRender(slot); return; }
  var a = x.owner.data && x.owner.data.order[x.key][i]; if (!a || _knState(x).busy) return;
  if (!(await uiConfirm('Gỡ "' + (a.name || 'tệp') + '" khỏi đơn?', { danger:true }))) return;
  if (_knd !== x.owner || _knState(x).busy) return;
  _knState(x).err = ''; _knState(x).busy = 1; _knPickerRender(slot);
  await _knAttach(x, x.owner.id, { remove:typeof a === 'string' ? a : a.url });
  _knState(x).busy = 0; if (_knd === x.owner) _knPickerRender(slot);
}

// ════════════════════════════════════════════════════════════════════
//  THƯ VIỆN SẢN PHẨM (18/11/2026, bước 2/4) — tab "🛍️ Thư viện sản phẩm" (menu Social). Backend: GAS plibList/plibUpload/plibDelete (gas_v13.js, test tools/test-plib.js).
//  Mỗi SẢN PHẨM trong bảng giá (priceCatalogFlat, gộp theo TÊN: các size/chất liệu cùng tên chung 1 thư mục) hoặc mỗi COMBO (comboList) = 1 thư mục ảnh, TỐI ĐA 50 ảnh (server chặn ảnh thứ 51).
//  Ô tìm tìm CẢ sản phẩm lẫn combo (không dấu, gõ dở, nhiều từ); bấm 1 kết quả = mở thẳng thư mục. Hàm dùng chung cho ô tìm nhanh toàn cục (bước 3): plibOpen(name, group).
//  KEY thư mục = tên bỏ dấu/thường/gọn — PHẢI giống server `_plibKey_` (đổi 1 bên là lệch thư mục). Combo: tên gửi lên "Combo: <tên>", group "Combo".
//  v3 (26/11/2026) ẢNH CÓ SẴN TRÊN GOOGLE DRIVE: thư mục gốc "Hình ảnh theo File Giá" (GAS plibDriveScan/plibFolderImages/plibLinkSave, CRM chỉ ĐỌC). Thư mục Drive TỰ KHỚP khi tên = tên SP hoặc tên thương mại (combo: tên combo); tên khác → admin 📂 gắn tay (gắn tay thắng tự khớp). Ảnh Drive hiện riêng với ảnh tải lên (giới hạn 50 chỉ áp cho ảnh tải lên).
//  Ảnh thu nhỏ ≤1600px trước khi gửi (như Thư viện cũ js/48); tải tuần tự từng ảnh, dừng khi thư mục đầy. Xóa: người tải lên hoặc admin (server kiểm).
// ════════════════════════════════════════════════════════════════════
var _pl = { prods:[], combos:[], counts:{}, q:'', cur:null, items:[], n:0, max:50, me:'', admin:false, loading:false, loadingFolder:false, err:'', up:'', loadedCat:false, timer:0, hi:0, info:{ text:'', by:'', at:'' }, editInfo:false, draft:'', infoMsg:'', savingInfo:false,
  src:{ folders:[], loaded:false, err:'', root:'', truncated:false, leaf:[] }, srcIdx:{}, srcById:{}, srcPk:{}, links:{}, srcImgs:[], srcTok:0, srcMsg:'', pick:false, pickQ:'', pickShown:[], linking:false };
var _PL_INFO_MAX = 4000;
var _PL_INFO_SECTIONS = ['Ý nghĩa', 'Điểm nổi bật', 'Cách tư vấn', 'Phù hợp tặng ai', 'Chất liệu & bảo quản'];
var _PL_SHOW_MAX = 120;
function _plKey(s){ return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 120); }
function _plTok(){ try { return localStorage.getItem('ome_sess_token') || ''; } catch(e){ return ''; } }
function _plUrl(qs){ return gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + qs + '&token=' + encodeURIComponent(_plTok()); }
function _plThumb(fileId, sz){ return fileId ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fileId) + '&sz=w' + (sz || 400) : ''; }
// Danh sách thư mục = sản phẩm bảng giá (gộp theo tên) + combo. Mỗi phần tử: {key,name,group,combo,variants}
function _plBuildList(){
  var map = {}, out = [];
  _pl.prods.forEach(function(x){
    var name = String(x.t || x.m || '').trim(); if (!name) return;
    var k = _plKey(name); if (!k) return;
    if (map[k]){ map[k].variants++; return; }
    map[k] = { key:k, name:name, group:String(x.n || '').trim(), combo:false, variants:1, info:(_pl.counts[k] || {}).info || '', alt:(function(){ var a = _plKey(x.m || ''); return a && a !== k ? a : ''; })() };
    out.push(map[k]);
  });
  _pl.combos.forEach(function(c){
    var nm = 'Combo: ' + String(c.name || '').trim(); var k = _plKey(nm);
    if (!c.name || map[k]) return;
    map[k] = { key:k, name:nm, group:'Combo', combo:true, variants:(c.items || []).length, info:(_pl.counts[k] || {}).info || '', alt:_plKey(c.name) };
    out.push(map[k]);
  });
  // Thư mục đã có ảnh nhưng SP không còn trong bảng giá (đổi tên/xóa dòng) vẫn hiện để không "mất" ảnh.
  Object.keys(_pl.counts).forEach(function(k){ if (!map[k]) out.push(map[k] = { key:k, name:_pl.counts[k].name || k, group:'', combo:/^combo /.test(k), variants:0, info:_pl.counts[k].info || '' }); });
  return out;
}
// Tìm thông minh: mọi từ gõ phải có (không dấu, thứ tự tuỳ ý). Xếp hạng: tên BẮT ĐẦU bằng cụm gõ (3) > tên/nhóm chứa đủ từ (2) > chỉ khớp trong phần THÔNG TIN sản phẩm (1). Cùng điểm giữ nguyên thứ tự gốc.
function _plSearch(list, q){
  var qk = _plKey(q), t = qk.split(' ').filter(Boolean); if (!t.length) return list;
  var out = [];
  list.forEach(function(f, i){
    var nk = _plKey(f.name), hay = ' ' + _plKey(f.name + ' ' + f.group) + ' ', sc = 0;
    if (t.every(function(w){ return hay.indexOf(w) > -1; })) sc = nk.indexOf(qk) === 0 ? 3 : 2;
    else if (f.info){ if (f._ik !== f.info){ f._ik = f.info; f._if = ' ' + _plKey(f.info) + ' '; } if (t.every(function(w){ return hay.indexOf(w) > -1 || f._if.indexOf(w) > -1; })) sc = 1; }
    if (sc) out.push({ f:f, sc:sc, i:i });
  });
  out.sort(function(a, b){ return b.sc - a.sc || a.i - b.i; });
  return out.map(function(o){ o.f._sc = o.sc; return o.f; });
}
// Kết quả cho ô tìm nhanh toàn cục (bước 3): trả mảng {name,group,combo,n} khớp q (cần đã tải danh mục — _plEnsureData).
function plibSearch(q, limit){
  return _plSearch(_plBuildList(), q).slice(0, limit || 8).map(function(f){ return { name:f.name, group:f.group, combo:f.combo, n:(_pl.counts[f.key] || {}).n || 0, hasInfo:!!f.info, viaInfo:f._sc === 1 }; });
}
// Tải ngầm danh mục (SP + combo + đếm ảnh) cho ô tìm toàn cục; xong gọi cb. An toàn khi gọi nhiều lần.
function plibPreload(cb){
  if (_pl.loadedCat || _pl.loading || typeof gsUrl === 'undefined' || !gsUrl) return;
  _plEnsureData().then(function(){ if (cb) try { cb(); } catch(e){} });
}
async function _plEnsureData(force){
  if (typeof gsUrl === 'undefined' || !gsUrl){ _pl.err = 'Chưa kết nối Google Sheets.'; return; }
  if (_pl.loading) return;
  _pl.loading = true; _pl.err = ''; _plRender();
  try {
    var jobs = [fetch(_plUrl('action=plibList'), { redirect:'follow' }).then(function(r){ return r.json(); })];
    if (force || !_pl.loadedCat){
      jobs.push(fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=priceCatalogFlat', { redirect:'follow' }).then(function(r){ return r.json(); }).catch(function(){ return null; }));
      jobs.push(fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=comboList&q=', { redirect:'follow' }).then(function(r){ return r.json(); }).catch(function(){ return null; }));
      jobs.push(fetch(_plUrl('action=plibDriveScan' + (force ? '&fresh=1' : '')), { redirect:'follow' }).then(function(r){ return r.json(); }).catch(function(){ return null; }));
    }
    var res = await Promise.all(jobs), L = res[0];
    if (!L || L.ok === false) _pl.err = (L && L.error) || 'GAS chưa có action plibList (chờ workflow deploy-gas xanh ở tab Actions rồi tải lại).';
    else { _pl.counts = L.counts || {}; _pl.max = L.max || 50; _pl.me = L.me || ''; _pl.admin = !!L.admin; _pl.links = L.links || {}; }
    if (res.length > 1){
      if (res[1] && res[1].ok && Array.isArray(res[1].items)) _pl.prods = res[1].items;
      if (res[2] && res[2].ok && Array.isArray(res[2].rows)) _pl.combos = res[2].rows;
      var S = res[3];
      if (S && S.ok){ _pl.src.err = ''; _pl.src.folders = S.folders || []; _pl.src.root = S.rootName || ''; _pl.src.truncated = !!S.truncated; if (S.links) _pl.links = S.links; _plSrcIndex(); }
      else _pl.src.err = (S && S.error) || 'GAS chưa có action plibDriveScan (chờ workflow deploy-gas xanh rồi Làm mới).';
      _pl.src.loaded = true;
      _pl.loadedCat = true;
      if (!_pl.prods.length && !_pl.combos.length && !_pl.err) _pl.err = 'Chưa tải được bảng giá / combo.';
    }
  } catch(e){ _pl.err = 'Không tải được: ' + (e && e.message || e); }
  _pl.loading = false; _plRender();
}
async function _plLoadFolder(){
  if (!_pl.cur) return;
  _pl.loadingFolder = true; _plRender();
  try {
    var r = await fetch(_plUrl('action=plibList&key=' + encodeURIComponent(_pl.cur.name)), { redirect:'follow' }), d = await r.json();
    if (d && d.ok !== false){ _pl.items = d.items || []; _pl.n = d.n || _pl.items.length; _pl.max = d.max || 50; _pl.me = d.me || _pl.me; _pl.admin = !!d.admin; _pl.err = ''; _pl.info = d.info || { text:'', by:'', at:'' }; if (!_pl.editInfo) _pl.draft = _pl.info.text; if (d.link) _pl.links[_pl.cur.key] = d.link; else delete _pl.links[_pl.cur.key]; }
    else _pl.err = (d && d.error) || 'Không tải được thư mục.';
  } catch(e){ _pl.err = 'Không tải được thư mục: ' + (e && e.message || e); }
  _pl.loadingFolder = false; _plRender(); await _plLoadSrc();
}
function _plOpenIdx(i){ var f = _pl.shown && _pl.shown[i]; if (f) _plOpenFolder(f); }
function _plResetInfo(k){ var c = _pl.counts[k] || {}; _pl.info = { text:c.info || '', by:'', at:'' }; _pl.editInfo = false; _pl.draft = _pl.info.text; _pl.infoMsg = '';
  _pl.srcImgs = []; _pl.srcMsg = ''; _pl.pick = false; _pl.pickQ = ''; _pl.srcTok++; if (_pl.cur) _pl.cur.alt = _plAltFor(k); }
function _plAltFor(k){ try { var l = _plBuildList(); for (var i = 0; i < l.length; i++) if (l[i].key === k) return l[i].alt || ''; } catch(e){} return ''; }
function _plOpenFolder(f){ _pl.cur = { key:f.key, name:f.name, group:f.group, combo:f.combo }; _pl.items = []; _pl.n = (_pl.counts[f.key] || {}).n || 0; _pl.up = ''; _plResetInfo(f.key); _plLoadFolder(); _plSpEnsure(); }
function _plBack(){ _pl.cur = null; _pl.up = ''; _plEnsureData(); }
// Mở thư mục theo tên (dùng cho ô tìm nhanh toàn cục): chuyển sang tab rồi vào thẳng thư mục.
function plibOpen(name, group){
  var f = { key:_plKey(name), name:String(name || ''), group:String(group || ''), combo:/^combo:/i.test(String(name || '')) };
  _pl.cur = { key:f.key, name:f.name, group:f.group, combo:f.combo }; _pl.items = []; _pl.n = (_pl.counts[f.key] || {}).n || 0; _pl.up = ''; _plResetInfo(f.key);
  var el = document.querySelector('[data-bar-id="plib"]');
  try { if (typeof switchTab === 'function') switchTab('plib', el); } catch(e){}
  _plSpEnsure();
  return _plLoadFolder();
}
function _plSetQ(v){ _pl.q = v || ''; _pl.hi = 0; clearTimeout(_pl.timer); _pl.timer = setTimeout(_plRender, 150); }
// Giống ô tìm khách: ↑/↓ chọn thư mục, Enter mở thẳng thư mục đang chọn (mặc định kết quả đầu tiên).
function _plKeydown(e){
  var n = (_pl.shown || []).length; if (!n) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); clearTimeout(_pl.timer); _pl.hi = (_pl.hi + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; _plRender(); }
  else if (e.key === 'Enter'){ e.preventDefault(); clearTimeout(_pl.timer); if (_pl.q) _plOpenIdx(Math.min(_pl.hi, n - 1)); }
}
// ── Tải ảnh ──
function _plShrink(file){
  return new Promise(function(ok){
    function raw(){ var r = new FileReader(); r.onload = function(){ ok({ b64:String(r.result).split(',')[1] || '', mime:file.type, name:file.name }); }; r.onerror = function(){ ok(null); }; r.readAsDataURL(file); }
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 600 * 1024){ raw(); return; }
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function(){
      var s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok({ b64:c.toDataURL('image/jpeg', 0.86).split(',')[1], mime:'image/jpeg', name:file.name.replace(/\.\w+$/, '') + '.jpg' });
    };
    img.onerror = function(){ URL.revokeObjectURL(url); raw(); };
    img.src = url;
  });
}
async function _plUpload(files){
  if (!_pl.cur || !files || !files.length) return;
  var list = Array.prototype.slice.call(files).filter(function(f){ return /^image\//.test(f.type || ''); });
  if (!list.length){ _pl.up = 'Chỉ nhận tệp ảnh.'; _plRender(); return; }
  var room = _pl.max - _pl.n;
  if (room <= 0){ _pl.up = '⚠ Thư mục đã đủ ' + _pl.max + ' ảnh — xóa bớt ảnh cũ rồi tải tiếp.'; _plRender(); return; }
  var skipped = Math.max(0, list.length - room); list = list.slice(0, room);
  var ok = 0, fail = '', full = false;
  for (var i = 0; i < list.length; i++){
    _pl.up = '⏳ Đang tải ' + (i + 1) + '/' + list.length + '…'; _plRender();
    try {
      var p = await _plShrink(list[i]); if (!p){ fail = 'Không đọc được ' + list[i].name; continue; }
      var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body:JSON.stringify({ action:'plibUpload', token:_plTok(), productName:_pl.cur.name, group:_pl.cur.group, mimeType:p.mime, name:p.name, base64:p.b64 }) });
      var d = await r.json();
      if (d && d.ok){ ok++; _pl.n = d.n; _pl.items.unshift(d.item); _pl.counts[_pl.cur.key] = { n:d.n, cover:d.item.fileId, name:_pl.cur.name }; }
      else { fail = (d && d.error) || 'Lỗi tải ảnh'; if (d && d.full){ full = true; break; } }
    } catch(e){ fail = 'Lỗi kết nối: ' + (e && e.message || e); }
  }
  _pl.up = (ok ? '✓ Đã tải ' + ok + ' ảnh. ' : '') + (skipped ? 'Bỏ ' + skipped + ' ảnh vì quá ' + _pl.max + ' ảnh/thư mục. ' : '') + (fail ? '⚠ ' + fail : '') + (full ? '' : '');
  _plRender();
}
async function _plDel(i){
  var it = _pl.items[i]; if (!it || !(await uiConfirm('Xóa ảnh này khỏi thư mục?'))) return;
  try {
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body:JSON.stringify({ action:'plibDelete', token:_plTok(), id:it.id }) }), d = await r.json();
    if (d && d.ok){ _pl.items.splice(i, 1); _pl.n = Math.max(0, _pl.n - 1); var c = _pl.counts[_pl.cur.key]; if (c){ c.n = _pl.n; if (!_pl.n) delete _pl.counts[_pl.cur.key]; } _pl.up = ''; }
    else _pl.up = '⚠ ' + ((d && d.error) || 'Không xóa được.');
  } catch(e){ _pl.up = '⚠ Lỗi kết nối.'; }
  _plRender();
}
function _plCopyLink(i){
  var it = _pl.items[i]; if (!it) return;
  var done = function(){ if (typeof toast === 'function') toast('Đã chép link ảnh'); };
  try { navigator.clipboard.writeText(it.url).then(done, done); } catch(e){ done(); }
}
// ── Ảnh có sẵn trên Google Drive (CRM chỉ đọc) ──
function _plIdFromUrl(s){
  s = String(s || '').trim(); if (!s) return '';
  var m = /\/folders\/([-\w]{10,})/.exec(s) || /[?&]id=([-\w]{10,})/.exec(s) || /^([-\w]{10,})$/.exec(s);
  return m ? m[1] : '';
}
// Chỉ mục: khoá tên thư mục (bỏ dấu) → các thư mục. Thư mục "lá" (không chứa thư mục con) mới tính là thư mục sản phẩm khi thống kê chưa khớp.
function _plSrcIndex(){
  var idx = {}, byId = {}, parents = {}, F = _pl.src.folders;
  F.forEach(function(f){ var k = _plKey(f.name); if (k) (idx[k] = idx[k] || []).push(f); byId[f.id] = f; var i = f.path.lastIndexOf(' / '); if (i > -1) parents[f.path.slice(0, i)] = 1; });
  _pl.srcIdx = idx; _pl.srcById = byId; _pl.srcPk = {};
  _pl.src.leaf = F.filter(function(f){ return !parents[f.path]; });
}
// Thư mục Drive của 1 SP/combo: gắn tay (nếu có) thắng; không thì tự khớp theo tên (tên SP, tên thương mại / tên combo), tối đa 3.
function _plSrcFor(key, alt){
  var man = _pl.links[key];
  if (man && man.folderId){ var b = _pl.srcById[man.folderId]; return [{ id:man.folderId, name:man.name || (b && b.name) || '', path:(b && b.path) || man.name || '', manual:true }]; }
  var out = [], seen = {};
  [key, alt].forEach(function(k){ (k && _pl.srcIdx[k] || []).forEach(function(x){ if (!seen[x.id]){ seen[x.id] = 1; out.push(x); } }); });
  return out.slice(0, 3);
}
async function _plLoadSrc(){
  if (!_pl.cur) return;
  var tok = ++_pl.srcTok, list = _plSrcFor(_pl.cur.key, _pl.cur.alt);
  _pl.srcImgs = list.map(function(x){ return { id:x.id, name:x.name, path:x.path, manual:!!x.manual, items:null, more:false, err:'' }; });
  _plRenderSrc();
  var groups = _pl.srcImgs;
  await Promise.all(groups.map(async function(g){
    try {
      var r = await fetch(_plUrl('action=plibFolderImages&folderId=' + encodeURIComponent(g.id)), { redirect:'follow' }), d = await r.json();
      if (d && d.ok){ g.items = d.items || []; g.more = !!d.more; } else g.err = (d && d.error) || 'Không đọc được thư mục Drive.';
    } catch(e){ g.err = 'Lỗi kết nối.'; }
  }));
  if (tok === _pl.srcTok) _plRenderSrc();
}
// Chỉ vẽ lại khối Drive (không đụng ô đang gõ thông tin / ô tìm thư mục).
function _plRenderSrc(){
  if (!_pl.cur) return;
  var el = document.getElementById('pl-src');
  if (!el){ _plRender(); return; }
  if (document.activeElement && document.activeElement.id === 'pl-pq') return;
  el.innerHTML = _plSrcHtml();
}
function _plCopySrc(gi, i){
  var g = _pl.srcImgs[gi], it = g && g.items && g.items[i]; if (!it) return;
  var done = function(){ if (typeof toast === 'function') toast('Đã chép link ảnh'); };
  try { navigator.clipboard.writeText(it.url).then(done, done); } catch(e){ done(); }
}
function _plPickOpen(){ _pl.pick = true; _pl.pickQ = ''; _pl.srcMsg = ''; _plRenderSrc(); var i = document.getElementById('pl-pq'); if (i && i.focus) i.focus(); }
function _plPickClose(){ _pl.pick = false; _pl.pickQ = ''; _plRenderSrc(); }
// Gợi ý thông minh: thư mục có nhiều từ trùng với tên sản phẩm đang mở lên trước; có gõ thì lọc (mọi từ phải có, không dấu) trên cả đường dẫn.
function _plPickCandidates(){
  var toks = _plKey(_pl.pickQ).split(' ').filter(Boolean), pt = _plKey(String(_pl.cur.name).replace(/^Combo:\s*/i, '')).split(' ').filter(Boolean), out = [];
  _pl.src.folders.forEach(function(f){
    var pk = _pl.srcPk[f.id] || (_pl.srcPk[f.id] = ' ' + _plKey(f.path) + ' ');
    if (toks.length && !toks.every(function(w){ return pk.indexOf(w) > -1; })) return;
    var sc = pt.filter(function(w){ return pk.indexOf(' ' + w) > -1; }).length;
    if (!toks.length && !sc) return;
    out.push({ f:f, sc:sc });
  });
  out.sort(function(a, b){ return b.sc - a.sc || (a.f.path < b.f.path ? -1 : 1); });
  return out.slice(0, 40).map(function(o){ return o.f; });
}
function _plPickListHtml(){
  var q = _pl.pickQ.trim();
  if (/drive\.google\.com|\/folders\//.test(q) && _plIdFromUrl(q)) { _pl.pickShown = []; return '<div class="ml-act"><button class="btn primary" onclick="_plLinkRaw()">➕ Gắn link này cho “' + esc(_pl.cur.name) + '”</button></div>'; }
  _pl.pickShown = _plPickCandidates();
  if (!_pl.pickShown.length) return '<div class="ml-m" style="padding:6px 0">' + (q ? 'Không có thư mục Drive khớp “' + esc(q) + '”.' : 'Chưa có gợi ý — gõ tên thư mục hoặc dán link.') + '</div>';
  return '<div class="ml-m" style="padding:4px 0">' + (q ? _pl.pickShown.length + ' thư mục khớp' : 'Gợi ý theo tên sản phẩm') + ':</div>' + _pl.pickShown.map(function(f, i){
    return '<div class="css-i" style="cursor:pointer;padding:6px 8px;border:1px solid var(--border);border-radius:6px;margin-bottom:4px" onclick="_plLinkIdx(' + i + ')">📁 <b>' + esc(f.name) + '</b> <span class="ml-m">' + esc(f.path) + '</span></div>';
  }).join('');
}
function _plPickHtml(){
  return '<div class="ml-form" style="margin-bottom:8px"><input id="pl-pq" class="ml-q" type="search" placeholder="🔍 Gõ tên thư mục Drive, hoặc dán link thư mục…" value="' + esc(_pl.pickQ) + '" oninput="_plPickInput(this.value)">' +
    '<div id="pl-pick-list" style="max-height:260px;overflow:auto;margin-top:6px">' + _plPickListHtml() + '</div><div class="ml-act"><button class="btn" onclick="_plPickClose()">Đóng</button></div></div>';
}
function _plPickInput(v){ _pl.pickQ = v || ''; var el = document.getElementById('pl-pick-list'); if (el) el.innerHTML = _plPickListHtml(); }
function _plLinkIdx(i){ var f = _pl.pickShown[i]; if (f) return _plLink(f.id); }
function _plLinkRaw(){ return _plLink(_pl.pickQ); }
async function _plUnlink(){ if (!(await uiConfirm('Gỡ thư mục Drive đã gắn khỏi sản phẩm này? (Ảnh trên Drive không bị xóa.)'))) return; await _plLink(''); }
async function _plLink(raw){
  if (_pl.linking || !_pl.cur) return;
  _pl.linking = true; _pl.srcMsg = '⏳ Đang lưu…'; _plRenderSrc();
  try {
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body:JSON.stringify({ action:'plibLinkSave', token:_plTok(), productName:_pl.cur.name, group:_pl.cur.group, folder:raw }) }), d = await r.json();
    if (d && d.ok){
      if (d.link) _pl.links[_pl.cur.key] = d.link; else delete _pl.links[_pl.cur.key];
      _pl.pick = false; _pl.pickQ = ''; _pl.srcMsg = d.link ? '✓ Đã gắn thư mục “' + d.link.name + '”.' : '✓ Đã gỡ gắn.';
    } else _pl.srcMsg = '⚠ ' + ((d && d.error) || 'Không lưu được.');
  } catch(e){ _pl.srcMsg = '⚠ Lỗi kết nối.'; }
  _pl.linking = false; await _plLoadSrc();
}
function _plSrcHtml(){
  var c = _pl.cur; if (!c) return '';
  var man = _pl.links[c.key], h = '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:14px 0 6px"><div style="font-weight:700;font-size:14px;flex:1">📂 Ảnh từ Google Drive</div>';
  if (_pl.admin){
    h += '<button class="btn sm" onclick="_plPickOpen()">📂 ' + (man ? 'Đổi thư mục Drive' : 'Gắn thư mục Drive') + '</button>';
    if (man) h += '<button class="btn sm" onclick="_plUnlink()">✖ Gỡ gắn</button>';
  }
  h += '</div>';
  if (_pl.srcMsg) h += '<div style="font-size:12px;margin-bottom:6px;color:' + (/^⚠/.test(_pl.srcMsg) ? '#b91c1c' : '#2b7a4b') + '">' + esc(_pl.srcMsg) + '</div>';
  if (_pl.pick) h += _plPickHtml();
  if (_pl.src.err) h += '<div class="ml-empty" style="color:#b91c1c">' + esc(_pl.src.err) + '</div>';
  else if (!_pl.src.loaded) h += '<div class="ml-m">Đang quét thư mục Drive…</div>';
  else if (!_pl.srcImgs.length) h += '<div class="ml-empty">Chưa có thư mục Drive khớp tên “' + esc(c.name) + '”' + (_pl.admin ? ' — bấm “Gắn thư mục Drive” để chọn.' : ' — nhờ admin gắn thư mục.') + '</div>';
  _pl.srcImgs.forEach(function(g, gi){
    h += '<div class="ml-m" style="margin:6px 0">📁 ' + esc(g.path) + (g.manual ? ' · gắn tay' : ' · tự khớp tên') + (g.items ? ' · ' + g.items.length + (g.more ? '+' : '') + ' ảnh' : '') + '</div>';
    if (g.err) h += '<div class="ml-empty" style="color:#b91c1c">' + esc(g.err) + '</div>';
    else if (!g.items) h += '<div class="ml-empty">Đang tải ảnh…</div>';
    else if (!g.items.length) h += '<div class="ml-empty">Thư mục Drive này chưa có ảnh.</div>';
    else h += '<div class="ml-grid">' + g.items.map(function(it, i){
      return '<div class="ml-card"><a href="' + esc(it.url) + '" target="_blank" rel="noopener"><img class="ml-th" loading="lazy" src="' + esc(_plThumb(it.fileId, 400)) + '" alt=""></a>' +
        '<div class="ml-m">' + esc(it.name) + '</div><div class="ml-act"><button class="btn sm" onclick="_plCopySrc(' + gi + ',' + i + ')">🔗 Chép link</button></div></div>';
    }).join('') + '</div>';
    if (g.more) h += '<div class="ml-m">Chỉ hiện 200 ảnh đầu — mở thư mục trên Drive để xem đủ.</div>';
  });
  return h;
}
// Thống kê cho màn danh sách: thư mục Drive (lá) đã khớp / chưa khớp sản phẩm nào.
function _plSrcStats(list){
  var used = {}; list.forEach(function(f){ _plSrcFor(f.key, f.alt).forEach(function(x){ used[x.id] = 1; }); });
  var miss = _pl.src.leaf.filter(function(f){ return !used[f.id]; });
  return { matched:_pl.src.leaf.length - miss.length, miss:miss };
}
function _plSrcStatHtml(all){
  if (!_pl.src.loaded) return '';
  if (_pl.src.err) return '<div class="ml-m" style="color:#b91c1c;margin-bottom:8px">📂 ' + esc(_pl.src.err) + '</div>';
  var st = _plSrcStats(all);
  return '<div class="ml-m" style="margin-bottom:8px">📂 Thư mục Drive “' + esc(_pl.src.root) + '”: ' + st.matched + ' đã khớp sản phẩm' + (st.miss.length ? ' · <details style="display:inline"><summary style="display:inline;cursor:pointer">' + st.miss.length + ' chưa khớp</summary><div style="margin-top:4px;max-height:160px;overflow:auto">' +
    st.miss.slice(0, 80).map(function(f){ return '📁 ' + esc(f.path); }).join('<br>') + (st.miss.length > 80 ? '<br>…' : '') + '<div>Mở sản phẩm tương ứng → “Gắn thư mục Drive” để nối.</div></div></details>' : '') + (_pl.src.truncated ? ' · ⚠ quét chưa hết' : '') + '</div>';
}
// ── Thông tin sản phẩm (văn bản; chỉ admin sửa, server kiểm) ──
function _plInfoHtml(t){
  return String(t || '').split('\n').map(function(l){
    var e = esc(l); return /^[^:]{2,40}:\s*$/.test(l.trim()) ? '<b style="display:block;margin-top:8px">' + e + '</b>' : e;
  }).join('\n');
}
function _plInfoEdit(){
  _pl.editInfo = true; _pl.infoMsg = '';
  _pl.draft = _pl.info.text || _PL_INFO_SECTIONS.slice(0, 3).map(function(x){ return x + ':\n'; }).join('\n\n');   // chưa có gì → gợi ý sẵn 3 mục đầu
  _plRender();
}
function _plInfoCancel(){ _pl.editInfo = false; _pl.draft = _pl.info.text; _pl.infoMsg = ''; _plRender(); }
function _plInfoInput(v){
  _pl.draft = v; var c = document.getElementById('pl-info-cnt');
  if (c){ c.textContent = v.length + '/' + _PL_INFO_MAX; c.style.color = v.length > _PL_INFO_MAX ? '#b91c1c' : ''; }
}
function _plInfoAdd(i){   // chèn tiêu đề mục (nếu chưa có) ở cuối nội dung đang soạn
  var h = _PL_INFO_SECTIONS[i] + ':'; if (!h) return;
  var ta = document.getElementById('pl-info'); if (ta) _pl.draft = ta.value;
  if (_pl.draft.indexOf(h) < 0) _pl.draft = _pl.draft.replace(/\s+$/, '') + (_pl.draft.trim() ? '\n\n' : '') + h + '\n';
  _plRender(); var t = document.getElementById('pl-info'); if (t){ t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
}
async function _plInfoSave(){
  if (_pl.savingInfo || !_pl.cur) return;
  var ta = document.getElementById('pl-info'); if (ta) _pl.draft = ta.value;
  if (_pl.draft.length > _PL_INFO_MAX){ _pl.infoMsg = '⚠ Quá dài (tối đa ' + _PL_INFO_MAX + ' ký tự).'; _plRender(); return; }
  _pl.savingInfo = true; _pl.infoMsg = '⏳ Đang lưu…'; _plRender();
  try {
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body:JSON.stringify({ action:'plibInfoSave', token:_plTok(), productName:_pl.cur.name, group:_pl.cur.group, info:_pl.draft }) }), d = await r.json();
    if (d && d.ok){
      _pl.info = d.info; _pl.editInfo = false; _pl.draft = d.info.text; _pl.infoMsg = d.info.text ? '✓ Đã lưu.' : '✓ Đã xóa thông tin.';
      var c = _pl.counts[_pl.cur.key];
      if (c) c.info = d.info.text; else if (d.info.text) _pl.counts[_pl.cur.key] = { n:0, cover:'', name:_pl.cur.name, info:d.info.text };
    } else _pl.infoMsg = '⚠ ' + ((d && d.error) || 'Không lưu được.');
  } catch(e){ _pl.infoMsg = '⚠ Lỗi kết nối.'; }
  _pl.savingInfo = false; _plRender();
}
function _plInfoCopy(){
  var t = (_pl.cur ? _pl.cur.name + '\n' : '') + (_pl.info.text || ''), done = function(){ if (typeof toast === 'function') toast('Đã chép thông tin sản phẩm'); };
  try { navigator.clipboard.writeText(t).then(done, done); } catch(e){ done(); }
}
function _plInfoBox(){
  var h = '<div class="ml-form" style="margin-bottom:12px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div style="font-weight:700;font-size:14px;flex:1">📝 Thông tin sản phẩm</div>';
  if (!_pl.editInfo){
    if (_pl.info.text) h += '<button class="btn sm" onclick="_plInfoCopy()">📋 Chép</button>';
    if (_pl.admin) h += '<button class="btn sm primary" onclick="_plInfoEdit()">' + (_pl.info.text ? '✏️ Sửa' : '➕ Thêm thông tin') + '</button>';
    h += '</div>';
    h += _pl.info.text ? '<div style="white-space:pre-wrap;font-size:13px;line-height:1.5;max-height:260px;overflow:auto">' + _plInfoHtml(_pl.info.text) + '</div>'
      : '<div class="ml-m">Chưa có thông tin' + (_pl.admin ? ' — bấm “➕ Thêm thông tin” để ghi ý nghĩa, điểm nổi bật, cách tư vấn…' : ' (chỉ admin cập nhật).') + '</div>';
    if (_pl.info.at) h += '<div class="ml-m">Cập nhật ' + esc(_pl.info.by) + ' · ' + esc(String(_pl.info.at).slice(0, 10).split('-').reverse().join('/')) + '</div>';
  } else {
    h += '</div><div class="ml-act">' + _PL_INFO_SECTIONS.map(function(x, i){ return '<button class="btn sm" onclick="_plInfoAdd(' + i + ')">+ ' + esc(x) + '</button>'; }).join('') + '</div>' +
      '<textarea id="pl-info" rows="10" oninput="_plInfoInput(this.value)" placeholder="Viết kiến thức về sản phẩm (ý nghĩa, câu chuyện, điểm bán hàng…). Tiêu đề mục: một dòng kết thúc bằng dấu hai chấm.">' + esc(_pl.draft) + '</textarea>' +
      '<div class="ml-act"><button class="btn primary"' + (_pl.savingInfo ? ' disabled' : '') + ' onclick="_plInfoSave()">Lưu</button><button class="btn" onclick="_plInfoCancel()">Huỷ</button>' +
      '<span id="pl-info-cnt" class="ml-m" style="align-self:center">' + _pl.draft.length + '/' + _PL_INFO_MAX + '</span></div>';
  }
  if (_pl.infoMsg) h += '<div style="font-size:12px;color:' + (/^⚠/.test(_pl.infoMsg) ? '#b91c1c' : '#2b7a4b') + '">' + esc(_pl.infoMsg) + '</div>';
  return h + '</div>';
}
// ── 🛍️ Thông tin từ SHEET sản phẩm (Duyên 2026-12-17): tab "thông tin sản phẩm" trong file bảng giá → GAS spInfo / spInfoImage (không cần đăng nhập).
//    Hiện cạnh khung 📝: TÊN, GIÁ, ẢNH, 💬 Ý nghĩa nên nói, ❓ Câu hỏi gợi mở, ✉️ Tin nhắn mẫu (mỗi khối có nút Chép). Khớp dòng sheet với sản phẩm đang mở:
//    "Khóa ẩn" (phần trước dấu |) = tên SP, hoặc tên dòng = tên SP / tên thương mại, hoặc mọi từ của tên SP có trong tên dòng+khóa (≥2 từ). Không khớp → ô tìm tay. Không dùng DOM ngoài getElementById (test chạy trong vm).
var _plSp = { items:null, loading:false, err:'', img:{}, sel:{}, q:'' };
function _plSpUrl(qs){ return gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + qs; }
function _plSpVnd(k){ var n = Math.round(Number(k) || 0); if (n > 0 && n < 100000) n *= 1000; return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; }
function _plSpFind(row){ var it = (_plSp.items || []); for (var i = 0; i < it.length; i++) if (it[i].row === row) return it[i]; return null; }
function _plSpMatch(){
  var f = _pl.cur, items = _plSp.items || [], out = [], seen = {};
  if (!f) return out;
  var k = _plKey(f.name), alt = _plKey(f.alt || ''), toks = k.split(' ').filter(Boolean);
  items.forEach(function(x){
    var hk = _plKey(String(x.hid || '').split('|')[0]), nk = _plKey(x.name), hay = ' ' + nk + ' ' + hk + ' ';
    var hit = (hk && (hk === k || (alt && hk === alt))) || nk === k || (alt && nk === alt) || (toks.length >= 2 && toks.every(function(t){ return hay.indexOf(' ' + t + ' ') >= 0; }));
    if (hit && !seen[x.row]){ seen[x.row] = 1; out.push(x); }
  });
  out = out.slice(0, 3);
  (_plSp.sel[f.key] || []).forEach(function(r){ var x = _plSpFind(r); if (x && !seen[r]){ seen[r] = 1; out.push(x); } });
  return out;
}
function _plSpSearch(q){
  var toks = _plKey(q).split(' ').filter(Boolean), out = [];
  if (!toks.length) return out;
  (_plSp.items || []).forEach(function(x){ var hay = ' ' + _plKey(x.name + ' ' + x.group + ' ' + String(x.hid || '').split('|')[0]) + ' '; if (out.length < 8 && toks.every(function(t){ return hay.indexOf(' ' + t + ' ') >= 0; })) out.push(x); });
  return out;
}
async function _plSpEnsure(){
  if (!_plSp.items && !_plSp.loading){
    _plSp.loading = true; _plSp.err = ''; _plRender();
    try {
      var d = await (await fetch(_plSpUrl('action=spInfo'), { redirect:'follow' })).json();
      if (d && d.ok && Array.isArray(d.items)) _plSp.items = d.items; else _plSp.err = (d && d.error) || 'Chưa tải được thông tin sản phẩm.';
    } catch(e){ _plSp.err = 'Không tải được thông tin sản phẩm.'; }
    _plSp.loading = false; _plRender();
  }
  _plSpMatch().forEach(function(x){ _plSpImg(x.row, (_plSp.img[x.row] || {}).k || 0); });
}
async function _plSpImg(row, k){
  var st = _plSp.img[row];
  if (st && st.k === k && (st.state === 'ok' || st.state === 'loading' || st.state === 'none')) return;
  _plSp.img[row] = { state:'loading', k:k, n:(st && st.n) || 0, src:'' };
  try {
    var d = await (await fetch(_plSpUrl('action=spInfoImage&row=' + row + '&k=' + k + '&w=500'), { redirect:'follow' })).json();
    if (d && d.ok) _plSp.img[row] = { state:'ok', k:k, n:d.n || 1, src:'data:' + d.mimeType + ';base64,' + d.base64 };
    else _plSp.img[row] = { state:(d && d.code === 'NOIMG') ? 'none' : 'err', k:k, n:(d && d.n) || 0, src:'', err:(d && d.error) || '' };
  } catch(e){ _plSp.img[row] = { state:'err', k:k, n:0, src:'', err:'Chưa tải được ảnh.' }; }
  if (_pl.cur) _plRender();
}
function _plSpNav(row, dir){ var st = _plSp.img[row]; if (!st || !(st.n > 1)) return; _plSpImg(row, (st.k + dir + st.n) % st.n); }
function _plSpPick(row){ var f = _pl.cur; if (!f) return; var l = _plSp.sel[f.key] = _plSp.sel[f.key] || []; if (l.indexOf(row) < 0) l.push(row); _plSp.q = ''; _plRender(); _plSpImg(row, 0); }
function _plSpQ(v){
  _plSp.q = v || ''; var el = document.getElementById('pl-sp-res'); if (el) el.innerHTML = _plSpResHtml();
}
function _plSpResHtml(){
  return _plSpSearch(_plSp.q).map(function(x){ return '<button class="btn sm" style="display:block;margin:4px 0;text-align:left" onclick="_plSpPick(' + x.row + ')">' + esc(x.name) + '</button>'; }).join('');
}
function _plSpCopy(row, key){
  var x = _plSpFind(row), t = x ? String(x[key] || '') : ''; if (!t) return;
  var done = function(){ if (typeof toast === 'function') toast('Đã chép — dán vào ô chat'); };
  try { navigator.clipboard.writeText(t).then(done, done); } catch(e){ done(); }
}
function _plSpSec(x, icon, title, key){
  if (!x[key]) return '';
  return '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px"><b style="font-size:13px">' + icon + ' ' + title + '</b><button class="btn sm" onclick="_plSpCopy(' + x.row + ',\'' + key + '\')">📋 Chép</button></div>' +
    '<div style="white-space:pre-wrap;font-size:13px;line-height:1.5;padding:6px 8px;border-radius:8px;background:var(--bar,#f3f4f6)">' + esc(x[key]) + '</div>';
}
function _plSpCard(x){
  var st = _plSp.img[x.row] || {}, price = x.priceK > 0 ? _plSpVnd(x.priceK) : String(x.priceText || '').split('\n')[0];
  var h = '<div style="border:1px solid var(--line,#e5e7eb);border-radius:10px;padding:10px;margin-top:8px"><div style="display:flex;justify-content:space-between;gap:8px"><b>' + esc(x.name) + '</b><span style="color:#c03960;font-weight:700;white-space:nowrap">' + esc(price) + '</span></div>';
  if (x.group) h += '<div class="ml-m">' + esc(x.group) + '</div>';
  if (st.state === 'ok') h += '<div style="text-align:center;margin:8px 0"><img alt="" style="max-width:100%;max-height:260px;border-radius:8px" src="' + esc(st.src) + '">' +
    (st.n > 1 ? '<div><button class="btn sm" onclick="_plSpNav(' + x.row + ',-1)">‹</button> ' + (st.k + 1) + '/' + st.n + ' <button class="btn sm" onclick="_plSpNav(' + x.row + ',1)">›</button></div>' : '') + '</div>';
  else if (st.state === 'loading') h += '<div class="ml-m">⏳ Đang tải ảnh…</div>';
  else if (st.state === 'err') h += '<div class="ml-m">' + esc(st.err || 'Chưa tải được ảnh.') + '</div>';
  var body = _plSpSec(x, '💬', 'Ý nghĩa nên nói', 'mean') + _plSpSec(x, '❓', 'Câu hỏi gợi mở', 'ask') + _plSpSec(x, '✉️', 'Tin nhắn mẫu', 'msg');
  return h + (body || '<div class="ml-m">Dòng này chưa có nội dung tư vấn trong sheet.</div>') + '</div>';
}
function _plSpBox(){
  var h = '<div class="ml-form" style="margin-bottom:12px"><div style="font-weight:700;font-size:14px">🛍️ Thông tin từ bảng sản phẩm (sheet)</div>';
  if (_plSp.loading) return h + '<div class="ml-m">⏳ Đang tải…</div></div>';
  if (_plSp.err) return h + '<div class="ml-m" style="color:#b91c1c">⚠ ' + esc(_plSp.err) + ' <button class="btn sm" onclick="_plSp.err=\'\';_plSpEnsure()">Tải lại</button></div></div>';
  if (!_plSp.items) return h + '</div>';
  var rows = _plSpMatch();
  rows.forEach(function(x){ h += _plSpCard(x); });
  if (!rows.length) h += '<div class="ml-m">Chưa có dòng nào khớp tên sản phẩm này trong sheet.</div>';
  h += '<div style="margin-top:8px"><input id="pl-sp-q" class="ml-q" type="search" style="max-width:360px" placeholder="🔍 ' + (rows.length ? 'Xem thêm dòng khác trong sheet…' : 'Tìm dòng trong sheet…') + '" value="' + esc(_plSp.q) + '" oninput="_plSpQ(this.value)"><div id="pl-sp-res">' + _plSpResHtml() + '</div></div>';
  return h + '</div>';
}
// ── Giao diện ──
function _plFolderCard(f, i){
  var c = _pl.counts[f.key] || {}, n = c.n || 0;
  var th = c.cover ? '<img loading="lazy" src="' + esc(_plThumb(c.cover, 300)) + '" alt="" style="width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:8px;background:#eef6f0">'
    : '<div style="width:100%;aspect-ratio:1/1;border-radius:8px;background:#f3f4f6;display:flex;align-items:center;justify-content:center;font-size:34px;color:#9ca3af">📁</div>';
  return '<div class="ml-card pick" onclick="_plOpenIdx(' + i + ')" title="Mở thư mục"' + (_pl.q && i === _pl.hi ? ' style="border-color:#2b7a4b;box-shadow:0 0 0 2px #cfe9d8"' : '') + '>' + th +
    '<div class="ml-n">' + (f.combo ? '🎁 ' : '') + esc(f.name) + '</div>' +
    '<div class="ml-m">' + esc(f.group || '') + (f.variants > 1 && !f.combo ? ' · ' + f.variants + ' size/chất liệu' : '') + '</div>' +
    '<div class="ml-m" style="color:' + (n ? '#2b7a4b' : '#9ca3af') + ';font-weight:600">' + n + '/' + _pl.max + ' ảnh' + (f.info ? ' · 📝' : '') + (_plSrcFor(f.key, f.alt).length ? ' · 📂' : '') + (_pl.q && f._sc === 1 ? ' · khớp trong thông tin' : '') + '</div></div>';
}
function _plRenderFolder(){
  var f = _pl.cur, full = _pl.n >= _pl.max;
  var h = '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><button class="btn sm" onclick="_plBack()">← Thư viện sản phẩm</button>' +
    '<div style="font-size:17px;font-weight:700">' + (f.combo ? '🎁 ' : '📁 ') + esc(f.name) + '</div>' +
    '<span class="ml-m" style="font-weight:600">' + _pl.n + '/' + _pl.max + ' ảnh</span></div>';
  h += _plInfoBox();
  h += _plSpBox();
  h += '<div class="ml-bar"><button class="btn primary"' + (full ? ' disabled title="Đã đủ ' + _pl.max + ' ảnh"' : '') + ' onclick="document.getElementById(\'pl-file\').click()">⬆ Tải ảnh lên</button>' +
    '<input id="pl-file" type="file" multiple accept="image/*" style="display:none" onchange="_plUpload(this.files);this.value=\'\'">' +
    '<button class="btn sm" onclick="_plLoadFolder()">↻</button>' +
    (full ? '<span style="color:#b45309;font-size:12px">Thư mục đã đủ ' + _pl.max + ' ảnh — xóa bớt để tải thêm.</span>' : '') + '</div>';
  if (_pl.up) h += '<div style="font-size:13px;margin-bottom:8px;color:' + (/^⚠/.test(_pl.up) ? '#b91c1c' : '#2b7a4b') + '">' + esc(_pl.up) + '</div>';
  if (_pl.err) h += '<div class="ml-empty" style="color:#b91c1c">' + esc(_pl.err) + '</div>';
  h += '<div style="font-weight:700;font-size:14px;margin:10px 0 6px">📷 Ảnh tải lên CRM</div>';
  if (_pl.loadingFolder && !_pl.items.length) h += '<div class="ml-empty">Đang tải…</div>';
  else if (!_pl.items.length) h += '<div class="ml-empty">Thư mục trống — bấm “⬆ Tải ảnh lên” (chọn được nhiều ảnh).</div>';
  else h += '<div class="ml-grid">' + _pl.items.map(function(it, i){
    var mine = _pl.admin || it.by === _pl.me;
    return '<div class="ml-card"><a href="' + esc(it.url) + '" target="_blank" rel="noopener"><img class="ml-th" loading="lazy" src="' + esc(_plThumb(it.fileId, 400)) + '" alt=""></a>' +
      '<div class="ml-m">' + esc(it.name) + ' · ' + esc(it.by) + '</div><div class="ml-act"><button class="btn sm" onclick="_plCopyLink(' + i + ')">🔗 Chép link</button>' +
      (mine ? '<button class="btn sm" onclick="_plDel(' + i + ')">🗑</button>' : '') + '</div></div>';
  }).join('') + '</div>';
  h += '<div id="pl-src">' + _plSrcHtml() + '</div>';
  return h;
}
function _plRender(){
  var w = document.getElementById('xt-wrap-plib'); if (!w) return;
  if (_pl.cur){ w.innerHTML = '<div style="padding:14px 18px">' + _plRenderFolder() + '</div>'; return; }
  var all = _plBuildList(), list = _plSearch(all, _pl.q), shown = list.slice(0, _PL_SHOW_MAX);
  _pl.shown = shown;
  var focus = document.activeElement && document.activeElement.id === 'pl-q';
  w.innerHTML = '<div style="padding:14px 18px"><div style="font-size:18px;font-weight:700;margin-bottom:4px">🛍️ Thư viện sản phẩm</div>' +
    '<div style="font-size:12px;color:var(--muted);margin-bottom:10px">Mỗi sản phẩm trong bảng giá và mỗi combo có 1 thư mục ảnh (tối đa ' + _pl.max + ' ảnh). Gõ tên sản phẩm hoặc combo (không cần dấu) rồi bấm để mở thư mục. Trong thư mục có ảnh và phần Thông tin sản phẩm (ý nghĩa, điểm bán hàng…); ô tìm cũng tìm cả trong thông tin.</div>' +
    '<div class="ml-bar"><input id="pl-q" class="ml-q" type="search" style="max-width:420px" placeholder="🔍 Tìm sản phẩm / combo…" value="' + esc(_pl.q) + '" oninput="_plSetQ(this.value)" onkeydown="_plKeydown(event)">' +
    '<button class="btn sm" onclick="_plEnsureData(true)">↻ Làm mới</button></div>' +
    _plSrcStatHtml(all) +
    (_pl.loading ? '<div class="ml-empty">Đang tải…</div>' : '') +
    (_pl.err ? '<div class="ml-empty" style="color:#b91c1c">' + esc(_pl.err) + '</div>' : '') +
    (!_pl.loading ? '<div class="ml-m" style="margin-bottom:8px">' + list.length + ' thư mục' + (list.length > shown.length ? ' · hiện ' + shown.length + ' đầu, gõ thêm để lọc' : '') + '</div>' : '') +
    '<div class="ml-grid">' + shown.map(_plFolderCard).join('') + '</div>' +
    (!_pl.loading && !shown.length && !_pl.err ? '<div class="ml-empty">Không có sản phẩm / combo khớp.</div>' : '') + '</div>';
  if (focus || !_pl._focused){ var i = document.getElementById('pl-q'); if (i){ _pl._focused = true; i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
}
registerExtraTab('plib', '🛍️ Thư viện sản phẩm', function(){ _pl._focused = false; if (_pl.cur) _plRender(); else _plEnsureData(); });

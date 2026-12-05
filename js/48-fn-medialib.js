// ═══════════════════════════════════════════════════════
//  THƯ VIỆN ẢNH / GHI ÂM / MẪU TIN (menu Social > Thư viện) — backend: gas mlib* (gas/29_MediaLib.gs).
//  Tải lên từ máy (ảnh tự thu nhỏ ≤1600px), ghi âm ngay trong trình duyệt (MediaRecorder), thêm từ Google Drive bằng link,
//  soạn mẫu tin. Dùng chung cho chat: MLIB.pick('image'|'audio'|'template', function(item){...}) mở hộp chọn (chat Pancake / chat nội bộ).
//  Mọi chuỗi người dùng qua esc(); gọi GAS kèm token phiên (localStorage ome_sess_token).
// ═══════════════════════════════════════════════════════
var MLIB = (function () {
  var S = { type: 'image', items: [], q: '', loaded: false, loading: false, me: '', admin: false, rec: null, edit: null, err: '' };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tok() { try { return localStorage.getItem('ome_sess_token') || ''; } catch (e) { return ''; } }
  function say(m) { if (typeof toast === 'function') toast(m); }
  function gs() { return (typeof gsUrl !== 'undefined' && gsUrl) ? gsUrl : ''; }
  async function get(qs) { var u = gs(); var r = await fetch(u + (u.indexOf('?') > -1 ? '&' : '?') + qs + '&token=' + encodeURIComponent(tok()), { redirect: 'follow' }); return r.json(); }
  async function post(o) { o.token = tok(); var r = await fetch(gs(), { method: 'POST', redirect: 'follow', body: JSON.stringify(o) }); return r.json(); }
  function thumb(it) { return it.fileId ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(it.fileId) + '&sz=w400' : ''; }
  function kb(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function canEdit(it) { return S.admin || it.by === S.me; }

  async function load(force) {
    if (S.loading || (S.loaded && !force)) return; S.loading = true;
    try {
      var j = await get('action=mlibList');
      if (!j || j.ok === false) { S.err = (j && j.error) || 'Không tải được thư viện.'; }
      else { S.err = ''; S.items = j.items || []; S.me = j.me || ''; S.admin = !!j.admin; S.loaded = true; }
    } catch (e) { S.err = 'Không kết nối được máy chủ.'; }
    S.loading = false;
  }
  function visible(type) {
    var q = S.q.toLowerCase();
    return S.items.filter(function (i) { return i.type === type && (!q || (i.name + ' ' + i.tags + ' ' + i.text).toLowerCase().indexOf(q) > -1); });
  }
  function cardHtml(it, pick) {
    var h = '<div class="ml-card' + (pick ? ' pick' : '') + '" data-id="' + esc(it.id) + '"' + (pick ? ' onclick="MLIB._pickId(this.getAttribute(\'data-id\'))"' : '') + '>';
    if (it.type === 'image') h += '<img class="ml-th" loading="lazy" src="' + esc(thumb(it)) + '" alt="">';
    else if (it.type === 'audio') h += '<audio controls preload="none" src="' + esc(it.url) + '" onclick="event.stopPropagation()"></audio>';
    else h += '<div class="ml-tpl">' + esc(it.text) + '</div>';
    h += '<div class="ml-n">' + esc(it.name) + '</div><div class="ml-m">' + esc(it.tags) + (it.size ? ' · ' + kb(it.size) : '') + ' · ' + esc(it.by) + '</div>';
    if (!pick) {
      h += '<div class="ml-act">';
      if (it.type === 'template') h += '<button class="btn sm" onclick="MLIB.copy(\'' + esc(it.id) + '\')">📋 Chép</button>';
      else h += '<button class="btn sm" onclick="MLIB.copy(\'' + esc(it.id) + '\')">🔗 Chép link</button>';
      if (canEdit(it)) {
        if (it.type === 'template') h += '<button class="btn sm" onclick="MLIB.editTpl(\'' + esc(it.id) + '\')">✎ Sửa</button>';
        h += '<button class="btn sm" onclick="MLIB.del(\'' + esc(it.id) + '\')">🗑</button>';
      }
      h += '</div>';
    }
    return h + '</div>';
  }
  // 2026-11-13: tải lên / ghi âm dùng được cả trong hộp chọn của chat (trước chỉ ở menu Social > Thư viện) -> vẽ lại đúng nơi đang mở.
  function refresh() { if ($('ml-pick')) pickRender(); else render(); }
  function curType() { return $('ml-pick') ? S.pickType : S.type; }
  function byId(id) { return S.items.filter(function (i) { return i.id === id; })[0]; }

  function tplFormHtml() {
    var e = S.edit;
    return '<div class="ml-form"><input id="mt-name" placeholder="Tên mẫu (vd: Chào khách mới)" value="' + esc(e.name) + '"><textarea id="mt-text" rows="5" placeholder="Nội dung tin nhắn…">' + esc(e.text) + '</textarea>'
      + '<input id="mt-tags" placeholder="Thẻ (tuỳ chọn, cách nhau bằng dấu phẩy)" value="' + esc(e.tags) + '"><div class="ml-act"><button class="btn primary" onclick="MLIB.saveTpl()">Lưu</button><button class="btn" onclick="MLIB.cancelTpl()">Huỷ</button></div></div>';
  }
  function render() {
    var w = $('mlib-wrap'); if (!w) return;
    var T = S.type, list = visible(T);
    var h = '<div class="ml-bar"><div class="ml-seg">'
      + [['image', '🖼️ Ảnh'], ['audio', '🎙️ Ghi âm'], ['template', '💬 Mẫu tin']].map(function (t) { return '<button class="' + (T === t[0] ? 'on' : '') + '" onclick="MLIB.tab(\'' + t[0] + '\')">' + t[1] + '</button>'; }).join('')
      + '</div><input class="ml-q" type="search" placeholder="🔍 Tìm theo tên / thẻ…" value="' + esc(S.q) + '" oninput="MLIB.search(this.value)">';
    if (T === 'template') h += '<button class="btn primary" onclick="MLIB.editTpl(\'\')">+ Mẫu tin mới</button>';
    else {
      h += '<button class="btn primary" onclick="document.getElementById(\'ml-file\').click()">⬆ Tải lên</button>'
        + '<button class="btn" onclick="MLIB.fromDrive()">📁 Từ Google Drive</button>';
      if (T === 'audio') h += S.rec ? '<button class="btn ml-rec" onclick="MLIB.recStop()">⏹ Dừng & lưu (đang ghi…)</button>' : '<button class="btn" onclick="MLIB.recStart()">🔴 Ghi âm</button>';
      h += '<input id="ml-file" type="file" multiple style="display:none" accept="' + (T === 'image' ? 'image/*' : 'audio/*') + '" onchange="MLIB.upload(this.files);this.value=\'\'">';
    }
    h += '<button class="btn sm" onclick="MLIB.reload()">↻</button></div>';
    if (S.err) h += '<div class="ml-empty" style="color:#b91c1c">' + esc(S.err) + '</div>';
    if (T === 'template' && S.edit) h += tplFormHtml();
    h += '<div id="ml-out">' + gridHtml(list, false) + '</div>';
    w.innerHTML = h;
  }
  function gridHtml(list, pick) {
    var T = pick ? S.pickType : S.type;
    return list.length ? '<div class="ml-grid">' + list.map(function (i) { return cardHtml(i, pick); }).join('') + '</div>' : (!pick && S.loading ? '<div class="ml-empty">Đang tải…</div>' : '<div class="ml-empty">' + (pick ? (S.pickType === 'template' ? 'Chưa có mẫu tin nào — thêm ở menu Social → Thư viện.' : 'Thư viện chưa có mục nào — bấm ⬆ Tải lên để thêm ' + (S.pickType === 'image' ? 'ảnh' : 'ghi âm') + '.') : 'Chưa có mục nào. ' + (T === 'template' ? 'Bấm "+ Mẫu tin mới".' : 'Bấm "Tải lên" hoặc "Từ Google Drive".')) + '</div>');
  }

  // ── Ảnh: thu nhỏ trước khi gửi (nhẹ, nhanh, khỏi vượt giới hạn 6MB) ──
  function fileToB64(file) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1] || ''); }; r.onerror = no; r.readAsDataURL(file); }); }
  function shrinkImage(file) {
    return new Promise(function (ok) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 600 * 1024) { fileToB64(file).then(function (b) { ok({ b64: b, mime: file.type, name: file.name }); }); return; }
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok({ b64: c.toDataURL('image/jpeg', 0.86).split(',')[1], mime: 'image/jpeg', name: file.name.replace(/\.\w+$/, '') + '.jpg' });
      };
      img.onerror = function () { URL.revokeObjectURL(url); fileToB64(file).then(function (b) { ok({ b64: b, mime: file.type, name: file.name }); }); };
      img.src = url;
    });
  }
  async function upload(files) {
    var T = curType();
    for (var i = 0; i < files.length; i++) {
      var f = files[i]; say('⏳ Đang tải lên ' + f.name + '…');
      try {
        var p = T === 'image' ? await shrinkImage(f) : { b64: await fileToB64(f), mime: f.type || 'audio/mpeg', name: f.name };
        var j = await post({ action: 'mlibUpload', type: T, name: p.name, mimeType: p.mime, base64: p.b64 });
        if (!j || !j.ok) { say('✕ ' + ((j && j.error) || 'Tải lên lỗi')); continue; }
        S.items.unshift(j.item); say('✓ Đã thêm ' + p.name); refresh();
      } catch (e) { say('✕ Tải lên lỗi: ' + (e && e.message || e)); }
    }
  }
  // Tải 1 ảnh (vd ảnh dán Ctrl+V) lên thư viện rồi trả mục vừa tạo (null nếu lỗi) — dùng cho dán ảnh vào khung chat.
  async function uploadImageFile(f) {
    say('⏳ Đang tải ảnh lên…');
    try {
      var p = await shrinkImage(f);
      var j = await post({ action: 'mlibUpload', type: 'image', name: p.name, mimeType: p.mime, base64: p.b64 });
      if (!j || !j.ok) { say('✕ ' + ((j && j.error) || 'Tải lên lỗi')); return null; }
      S.items.unshift(j.item); say('✓ Đã thêm ảnh vào thư viện'); return j.item;
    } catch (e) { say('✕ Tải lên lỗi: ' + (e && e.message || e)); return null; }
  }
  // Tải 1 tệp ảnh HOẶC âm thanh (kéo-thả vào khung chat) lên thư viện; loại theo MIME của tệp. Trả mục vừa tạo, null nếu lỗi.
  async function uploadMediaFile(f) {
    if (/^audio\//.test(f.type || '')) {
      say('⏳ Đang tải ' + f.name + '…');
      try {
        var j = await post({ action: 'mlibUpload', type: 'audio', name: f.name, mimeType: f.type, base64: await fileToB64(f) });
        if (!j || !j.ok) { say('✕ ' + ((j && j.error) || 'Tải lên lỗi')); return null; }
        S.items.unshift(j.item); say('✓ Đã thêm ' + f.name); return j.item;
      } catch (e) { say('✕ Tải lên lỗi: ' + (e && e.message || e)); return null; }
    }
    if (/^image\//.test(f.type || '')) return uploadImageFile(f);
    say('✕ Chỉ nhận ảnh hoặc file ghi âm: ' + f.name); return null;
  }
  // 2026-12-04: tab ẢNH không hỏi link nữa — mở thẳng thư mục ảnh sản phẩm CỐ ĐỊNH của Duyên (cùng thư mục gốc GAS PLIB_SRC_DEFAULT_,
  // action plibDriveScan liệt kê thư mục con, plibFolderImages liệt kê ảnh). Bấm 1 ảnh = mlibAddDrive (sao chép vào thư viện). Ghi âm vẫn dán link.
  var DRV_ROOT = '1Do-SdTTHKORNYBumpJYNUzl_H1u_x8rh';
  var D = { open: false, root: DRV_ROOT, folders: null, cur: '', curName: '', imgs: null, q: '', err: '', busy: '' };
  function drvClose() { var el = $('ml-drv'); if (el) el.remove(); D.open = false; }
  function drvSearch(v) { D.q = v || ''; drvRender(); var q = $('ml-drv-q'); if (q) { q.focus(); try { q.setSelectionRange(q.value.length, q.value.length); } catch (e) {} } }
  function drvRender() {
    var el = $('ml-drv'); if (!el) return;
    var q = D.q.toLowerCase(), h = '<div class="ml-box" style="max-height:88vh;overflow:auto"><div class="ml-bar"><b>📁 Ảnh sản phẩm trên Drive</b>'
      + (D.cur ? '<button class="btn sm" onclick="MLIB.drvBack()">← Danh sách</button>' : '<input id="ml-drv-q" class="ml-q" placeholder="🔍 Tìm thư mục sản phẩm…" value="' + esc(D.q) + '" oninput="MLIB.drvSearch(this.value)">')
      + '<button class="btn sm" onclick="MLIB.drvClose()">✕</button></div>';
    if (D.err) h += '<div class="ml-empty">' + esc(D.err) + '</div>';
    else if (D.cur) {
      h += '<div class="ml-n" style="padding:6px 2px">' + esc(D.curName) + '</div>';
      if (!D.imgs) h += '<div class="ml-empty">Đang tải ảnh…</div>';
      else if (!D.imgs.length) h += '<div class="ml-empty">Thư mục này chưa có ảnh trực tiếp (thử thư mục con).</div>';
      else h += '<div class="ml-grid">' + D.imgs.map(function (it, i) { return '<div class="ml-card pick" onclick="MLIB.drvAdd(' + i + ')"><img class="ml-th" loading="lazy" src="' + esc(thumb(it)) + '" alt=""><div class="ml-n">' + esc(it.name) + '</div></div>'; }).join('') + '</div>';
    } else if (!D.folders) h += '<div class="ml-empty">Đang tải thư mục…</div>';
    else {
      var list = D.folders.filter(function (f) { return !q || (f.path || f.name).toLowerCase().indexOf(q) > -1; }).slice(0, 300);
      h += '<div class="ml-act" style="flex-wrap:wrap"><button class="btn sm" onclick="MLIB.drvOpen(\'' + esc(D.root) + '\',\'Thư mục gốc\')">📂 Thư mục gốc</button></div>';
      h += list.length ? '<div style="display:flex;flex-direction:column;gap:4px;margin-top:6px">' + list.map(function (f) { return '<button class="btn" style="text-align:left" onclick="MLIB.drvOpen(\'' + esc(f.id) + '\',\'' + esc(String(f.path || f.name).replace(/\\/g, '').replace(/'/g, '')) + '\')">📁 ' + esc(f.path || f.name) + '</button>'; }).join('') + '</div>' : '<div class="ml-empty">Không có thư mục khớp.</div>';
    }
    el.innerHTML = h + '</div>';
  }
  async function drvOpen(id, name) {
    D.cur = id; D.curName = name || ''; D.imgs = null; D.err = ''; drvRender();
    try {
      var j = await get('action=plibFolderImages&folderId=' + encodeURIComponent(id));
      if (!j || !j.ok) { D.err = (j && j.error) || 'Không đọc được thư mục.'; D.cur = ''; } else { D.imgs = j.items || []; D.curName = j.name || D.curName; }
    } catch (e) { D.err = 'Không kết nối được máy chủ.'; D.cur = ''; }
    drvRender();
  }
  function drvBack() { D.cur = ''; D.imgs = null; D.err = ''; drvRender(); }
  async function drvAdd(i) {
    var it = D.imgs && D.imgs[i]; if (!it || D.busy) return; D.busy = it.fileId; say('⏳ Đang thêm ' + it.name + '…');
    try {
      var j = await post({ action: 'mlibAddDrive', type: 'image', link: it.fileId, name: it.name });
      if (!j || !j.ok) say('✕ ' + ((j && j.error) || 'Lỗi')); else { S.items.unshift(j.item); say('✓ Đã thêm ' + it.name); refresh(); }
    } catch (e) { say('✕ Không kết nối được máy chủ'); }
    D.busy = '';
  }
  async function drvStart() {
    drvClose(); var d = document.createElement('div'); d.id = 'ml-drv';
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:10px';
    d.onclick = function (e) { if (e.target === d) drvClose(); };
    document.body.appendChild(d); D.open = true; D.cur = ''; D.imgs = null; D.q = ''; D.err = ''; drvRender();
    if (D.folders) return;
    try {
      var j = await get('action=plibDriveScan');
      if (!j || !j.ok) D.err = (j && j.error) || 'Không đọc được thư mục ảnh trên Drive.'; else { D.folders = j.folders || []; if (j.rootId) D.root = j.rootId; }
    } catch (e) { D.err = 'Không kết nối được máy chủ.'; }
    drvRender();
  }
  async function fromDrive() {
    if (curType() === 'image') return drvStart();
    var link = prompt('Dán link (hoặc ID) tệp Google Drive.\nTệp phải được chia sẻ cho tài khoản chạy GAS hoặc "Bất kỳ ai có link":'); if (!link) return;
    say('⏳ Đang lấy từ Drive…');
    try { var j = await post({ action: 'mlibAddDrive', type: curType(), link: link }); if (!j || !j.ok) { say('✕ ' + ((j && j.error) || 'Lỗi')); return; } S.items.unshift(j.item); say('✓ Đã thêm từ Drive'); refresh(); }
    catch (e) { say('✕ Không kết nối được máy chủ'); }
  }
  // ── Ghi âm ──
  async function recStart() {
    if (!navigator.mediaDevices || !window.MediaRecorder) { say('Trình duyệt này không hỗ trợ ghi âm'); return; }
    try {
      var stream = await navigator.mediaDevices.getUserMedia({ audio: true }), chunks = [], mr = new MediaRecorder(stream);
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = async function () {
        stream.getTracks().forEach(function (t) { t.stop(); }); S.rec = null; refresh();
        var blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
        var name = prompt('Đặt tên cho bản ghi âm:', 'Ghi âm ' + new Date().toLocaleString('vi-VN')); if (!name) return;
        say('⏳ Đang lưu ghi âm…');
        try { var j = await post({ action: 'mlibUpload', type: 'audio', name: name, mimeType: blob.type, base64: await fileToB64(blob) }); if (!j || !j.ok) { say('✕ ' + ((j && j.error) || 'Lỗi')); return; } S.items.unshift(j.item); say('✓ Đã lưu ghi âm'); refresh(); }
        catch (e) { say('✕ Lưu ghi âm lỗi'); }
      };
      mr.start(); S.rec = mr; refresh();
    } catch (e) { say('Không bật được micro: cần cho phép quyền micro.'); }
  }
  function recStop() { if (S.rec && S.rec.state !== 'inactive') S.rec.stop(); }
  // ── Mẫu tin ──
  function editTpl(id) { var it = id ? byId(id) : null; S.edit = { id: id, name: it ? it.name : '', text: it ? it.text : '', tags: it ? it.tags : '' }; refresh(); }
  function cancelTpl() { S.edit = null; refresh(); }
  async function saveTpl() {
    var e = S.edit; if (!e) return;
    var j = await post({ action: 'mlibSaveTpl', id: e.id, name: ($('mt-name') || {}).value, text: ($('mt-text') || {}).value, tags: ($('mt-tags') || {}).value });
    if (!j || !j.ok) { say('✕ ' + ((j && j.error) || 'Lưu lỗi')); return; }
    S.items = S.items.filter(function (i) { return i.id !== j.item.id; }); S.items.unshift(j.item); S.edit = null; say('✓ Đã lưu mẫu tin'); refresh();
  }
  async function del(id) {
    if (!(await uiConfirm('Xoá mục này khỏi thư viện?'))) return;
    var j = await post({ action: 'mlibDelete', id: id }); if (!j || !j.ok) { say('✕ ' + ((j && j.error) || 'Xoá lỗi')); return; }
    S.items = S.items.filter(function (i) { return i.id !== id; }); render();
  }
  function copy(id) {
    var it = byId(id); if (!it) return; var t = it.type === 'template' ? it.text : it.url;
    try { navigator.clipboard.writeText(t).then(function () { say('✓ Đã chép'); }); } catch (e) { say(t); }
  }
  // ── Hộp chọn dùng trong chat ──
  var _cb = null;
  async function pick(type, cb) {
    _cb = cb; await load(false);
    var old = $('ml-pick'); if (old) old.remove();
    var d = document.createElement('div'); d.id = 'ml-pick';
    d.onclick = function (e) { if (e.target === d) d.remove(); };
    document.body.appendChild(d); S.pickType = type; pickRender();
  }
  function pickRender() {
    var d = $('ml-pick'); if (!d) return; var type = S.pickType, list = visible(type);
    d.innerHTML = '<div class="ml-box"><div class="ml-bar"><div class="ml-seg">' + [['image', '🖼️ Ảnh'], ['audio', '🎙️ Ghi âm'], ['template', '💬 Mẫu tin']].map(function (t) { return '<button class="' + (type === t[0] ? 'on' : '') + '" onclick="MLIB.pickTab(\'' + t[0] + '\')">' + t[1] + '</button>'; }).join('') + '</div><input class="ml-q" placeholder="🔍 Tìm…" value="' + esc(S.q) + '" oninput="MLIB.search(this.value)">'
      + (type === 'template' ? '' : '<button class="btn primary sm" onclick="document.getElementById(\'ml-pfile\').click()">⬆ Tải lên</button><input id="ml-pfile" type="file" multiple style="display:none" accept="' + (type === 'image' ? 'image/*' : 'audio/*') + '" onchange="MLIB.upload(this.files);this.value=\'\'">')
      + (type === 'template' ? '<button class="btn primary sm" onclick="MLIB.editTpl(\'\')">+ Mẫu tin mới</button>' : '<button class="btn sm" onclick="MLIB.fromDrive()">📁 Từ Google Drive</button>')
      + (type === 'audio' ? (S.rec ? '<button class="btn sm ml-rec" onclick="MLIB.recStop()">⏹ Dừng & lưu</button>' : '<button class="btn sm" onclick="MLIB.recStart()">🔴 Ghi âm</button>') : '')
      + '<button class="btn sm" onclick="document.getElementById(\'ml-pick\').remove()">✕ Đóng</button></div>'
      + (type === 'template' && S.edit ? tplFormHtml() : '')
      + '<div id="ml-pick-out">' + gridHtml(list, true) + '</div></div>';
  }
  function _pickId(id) { var it = byId(id), d = $('ml-pick'); if (d) d.remove(); if (it && _cb) _cb(it); }

  return {
    tab: function (t) { S.type = t; S.edit = null; render(); }, reload: async function () { await load(true); render(); },
    search: function (v) {
      S.q = v;
      if ($('ml-pick')) { var po = $('ml-pick-out'); if (po) po.innerHTML = gridHtml(visible(S.pickType), true); }
      else { var o = $('ml-out'); if (o) o.innerHTML = gridHtml(visible(S.type), false); }
    },
    upload: upload, uploadImageFile: uploadImageFile, uploadMediaFile: uploadMediaFile, fromDrive: fromDrive, drvOpen: drvOpen, drvBack: drvBack, drvAdd: drvAdd, drvClose: drvClose, drvSearch: drvSearch, recStart: recStart, recStop: recStop, editTpl: editTpl, cancelTpl: cancelTpl, saveTpl: saveTpl, del: del, copy: copy,
    pickTab: function (t) { S.pickType = t; pickRender(); },
    pick: pick, _pickId: _pickId, _render: render, _load: load
  };
})();
async function renderMediaLibTab() { MLIB._render(); await MLIB._load(false); MLIB._render(); }

// Nút 📎 trong khung soạn tin của chat: chọn ảnh/ghi âm/mẫu tin từ thư viện rồi chèn vào ô soạn (chưa gửi — người dùng bấm Gửi).
// Ảnh/ghi âm chèn dạng LINK (Pancake API đang gửi văn bản); mẫu tin chèn nội dung.
function mlibInsertToChat_(inputId, it, asMarker) {
  var ta = document.getElementById(inputId); if (!ta || !it) return;
  var add = it.type === 'template' ? it.text : asMarker ? '[[ml:' + it.type + '|' + it.url + '|' + String(it.name || '').replace(/[\]|\n]/g, ' ').slice(0, 80) + ']]' : (it.name ? it.name + ': ' : '') + it.url;
  ta.value = ta.value ? ta.value.replace(/\s+$/, '') + '\n' + add : add; ta.focus();
}
function mlibChatPick(inputId, type, asMarker) {
  MLIB.pick(type || 'template', function (it) { mlibInsertToChat_(inputId, it, asMarker); });
}
// Dán ảnh (Ctrl+V, vd ảnh chụp màn hình) vào khung soạn tin của chat: tự tải lên Thư viện rồi chèn y như chọn từ 📎 (chưa gửi — bấm Gửi).
// Chat nội bộ (tc-input) chèn dạng dấu hiệu [[ml:image|URL|tên]] để vẽ ảnh; Pancake/Social chèn link. Dán chữ bình thường KHÔNG bị ảnh hưởng.
var MLIB_PASTE_INPUTS_ = { 'tc-input': true, 'pkc-input': false, 'sc-input': false };
// Nhận 1 hay NHIỀU tệp ảnh: tải lên lần lượt (không song song để khỏi quá tải GAS), mỗi ảnh chèn 1 dòng vào ô soạn theo đúng thứ tự dán.
async function mlibAddImagesToChat_(inputId, files) {
  for (var i = 0; i < files.length; i++) {
    var it = await MLIB.uploadMediaFile(files[i]);
    if (it) mlibInsertToChat_(inputId, it, MLIB_PASTE_INPUTS_[inputId]);
  }
}
function mlibOnPaste_(e) {
  var t = e.target; if (!t || !t.id || !Object.prototype.hasOwnProperty.call(MLIB_PASTE_INPUTS_, t.id)) return;
  var items = (e.clipboardData && e.clipboardData.items) || [], files = [];
  for (var i = 0; i < items.length; i++) if (items[i].kind === 'file' && /^image\//.test(items[i].type || '')) { var f = items[i].getAsFile(); if (f) files.push(f); }
  if (!files.length) return;
  e.preventDefault();
  mlibAddImagesToChat_(t.id, files.slice(0, 10));   // tối đa 10 ảnh / lần dán
}
// Kéo-thả tệp ảnh / ghi âm từ máy vào khung soạn tin (cùng 3 ô như dán ảnh): tải lên Thư viện rồi chèn, chờ bấm Gửi. Kéo chữ/tệp khác loại không bị chặn.
function mlibDragHasMedia_(e) {
  var it = (e.dataTransfer && e.dataTransfer.items) || [];
  for (var i = 0; i < it.length; i++) if (it[i].kind === 'file' && /^(image|audio)\//.test(it[i].type || '')) return true;
  return false;
}
function mlibOnDragOver_(e) { var t = e.target; if (t && t.id && Object.prototype.hasOwnProperty.call(MLIB_PASTE_INPUTS_, t.id) && mlibDragHasMedia_(e)) e.preventDefault(); }
function mlibOnDrop_(e) {
  var t = e.target; if (!t || !t.id || !Object.prototype.hasOwnProperty.call(MLIB_PASTE_INPUTS_, t.id)) return;
  var fl = (e.dataTransfer && e.dataTransfer.files) || [], files = [];
  for (var i = 0; i < fl.length; i++) if (/^(image|audio)\//.test(fl[i].type || '')) files.push(fl[i]);
  if (!files.length) return;
  e.preventDefault();
  mlibAddImagesToChat_(t.id, files.slice(0, 10));
}
if (typeof document !== 'undefined' && !window.__mlibDropBound) { window.__mlibDropBound = true; document.addEventListener('dragover', mlibOnDragOver_, true); document.addEventListener('drop', mlibOnDrop_, true); }
if (typeof document !== 'undefined' && !window.__mlibPasteBound) { window.__mlibPasteBound = true; document.addEventListener('paste', mlibOnPaste_, true); }

// ═══════════════════════════════════════════════════════
//  MÀN CHỌN ẢNH TOÀN MÀN HÌNH (2026-12-05, Duyên: "hiện full màn hình cho dễ chọn").
//  IMGPICK.open({ room, have, onDone(list[{id,name}]), onLocal() }) — chọn NHIỀU ảnh một lúc, giữ lựa chọn khi đổi thư mục / tab.
//  Nguồn: thư mục ảnh sản phẩm trên Drive (plibDriveScan / plibFolderImages) và Thư viện ảnh CRM (mlibList). Chỉ trả ID Drive, không tải lên lại.
//  Ảnh > 3MB bị khoá vì máy chủ viết tắt không nhận (VIETTAT_UPLOAD_MAX_BYTES) — chọn vào là cả lần Lưu bị lỗi.
// ═══════════════════════════════════════════════════════
var IMGPICK = (function () {
  var MAX_BYTES = 3 * 1024 * 1024, S = null, seq = 0;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fold(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase(); }
  async function get(qs) {
    var t = ''; try { t = localStorage.getItem('ome_sess_token') || ''; } catch (e) {}
    var r = await fetch(gsUrl + (gsUrl.indexOf('?') > -1 ? '&' : '?') + qs + '&token=' + encodeURIComponent(t), { redirect: 'follow' });
    var j = await r.json(); if (!j || j.ok === false || j.error) throw new Error((j && j.error) || 'Không tải được.'); return j;
  }
  var cache = { folders: null };
  function close() { seq++; S = null; var el = $('imgpick'); if (el) el.remove(); }
  function open(o) {
    close();
    S = { o: o || {}, tab: 'drive', folder: null, imgs: null, lib: null, q: '', err: '', sel: [] };
    var d = document.createElement('div'); d.id = 'imgpick';
    d.innerHTML = '<div class="ip-head"><b>🖼 Chọn ảnh</b><div class="ml-seg"><button type="button" data-tab="drive">📁 Ảnh sản phẩm</button><button type="button" data-tab="lib">🗂 Thư viện</button></div>'
      + '<button type="button" class="btn sm" data-a="local">📷 Từ máy / điện thoại</button><input id="ip-q" type="search" data-vt="off" placeholder="🔍 Tìm theo tên…"><button type="button" class="btn sm" data-a="close">✕ Đóng</button></div>'
      + '<div class="ip-body" id="ip-body"></div>'
      + '<div class="ip-foot"><span id="ip-n"></span><span style="flex:1"></span><button type="button" class="btn sm" data-a="all">Chọn hết đang hiện</button><button type="button" class="btn sm" data-a="none">Bỏ chọn</button><button type="button" class="btn primary" data-a="done" id="ip-done">Thêm ảnh</button></div>';
    d.addEventListener('click', onClick);
    document.body.appendChild(d);
    $('ip-q').addEventListener('input', function () { S.q = this.value; render(); });
    render(); loadFolders();
  }
  async function run(fn) {
    var my = ++seq; S.err = ''; render();
    try { await fn(function () { return my === seq && S; }); }
    catch (e) { if (my === seq && S) S.err = String((e && e.message) || e); }
    if (my === seq && S) render();
  }
  function loadFolders() { if (cache.folders) return; run(async function (alive) { var j = await get('action=plibDriveScan'); if (alive()) cache.folders = { list: j.folders || [], root: j.rootId || '1Do-SdTTHKORNYBumpJYNUzl_H1u_x8rh' }; }); }
  function openFolder(id, name) {
    S.folder = { id: id, name: name }; S.imgs = null; S.q = ''; $('ip-q').value = '';
    run(async function (alive) { var j = await get('action=plibFolderImages&folderId=' + encodeURIComponent(id)); if (alive()) S.imgs = j.items || []; });
  }
  function loadLib() { run(async function (alive) { var j = await get('action=mlibList'); if (alive()) S.lib = (j.items || []).filter(function (i) { return i.type === 'image' && i.fileId; }); }); }
  // Ảnh đang hiện (đã lọc theo ô tìm)
  function shown() {
    var list = S.tab === 'lib' ? S.lib : (S.folder ? S.imgs : null), q = fold(S.q);
    return (list || []).filter(function (i) { return !q || fold(i.name + ' ' + (i.tags || '')).indexOf(q) > -1; });
  }
  function why(it) { return (S.o.have || {})[it.fileId] ? 'Đã có' : (Number(it.size) > MAX_BYTES ? 'Quá 3MB' : ''); }
  function idx(id) { for (var i = 0; i < S.sel.length; i++) if (S.sel[i].id === id) return i; return -1; }
  function pick(it) {
    if (why(it)) return true;
    var at = idx(it.fileId);
    if (at > -1) S.sel.splice(at, 1);
    else if (S.sel.length >= (S.o.room == null ? 50 : S.o.room)) return false;
    else S.sel.push({ id: it.fileId, name: it.name });
    return true;
  }
  function full() { var n = $('ip-n'); if (n) n.textContent = 'Đã đủ số ảnh cho phép (còn nhận được ' + S.o.room + ' ảnh).'; }
  function render() {
    var b = $('ip-body'); if (!b || !S) return;
    var d = $('imgpick');
    Array.prototype.forEach.call(d.querySelectorAll('[data-tab]'), function (x) { x.className = x.getAttribute('data-tab') === S.tab ? 'on' : ''; });
    var h = '';
    if (S.tab === 'drive' && S.folder) h += '<div class="ip-path"><button type="button" class="btn sm" data-a="back">← Thư mục</button> <b>' + esc(S.folder.name) + '</b></div>';
    if (S.err) h += '<div class="ml-empty" style="color:#b91c1c">' + esc(S.err) + '</div>';
    else if (S.tab === 'drive' && !S.folder) {
      if (!cache.folders) h += '<div class="ml-empty">Đang tải thư mục…</div>';
      else {
        var q = fold(S.q), fs = cache.folders.list.filter(function (f) { return !q || fold(f.path || f.name).indexOf(q) > -1; }).slice(0, 300);
        h += '<div class="ip-folders"><button type="button" class="btn" data-f="' + esc(cache.folders.root) + '" data-name="Thư mục gốc">📂 Thư mục gốc</button>'
          + fs.map(function (f) { return '<button type="button" class="btn" data-f="' + esc(f.id) + '" data-name="' + esc(f.path || f.name) + '">📁 ' + esc(f.path || f.name) + '</button>'; }).join('') + '</div>';
      }
    } else if ((S.tab === 'lib' ? S.lib : S.imgs) == null) h += '<div class="ml-empty">Đang tải ảnh…</div>';
    else {
      var list = shown();
      h += list.length ? '<div class="ip-grid">' + list.map(function (it) {
        var no = why(it), at = idx(it.fileId);
        return '<div class="ip-card' + (at > -1 ? ' on' : '') + (no ? ' off' : '') + '" data-id="' + esc(it.fileId) + '"><img loading="lazy" referrerpolicy="no-referrer" alt="" src="https://drive.google.com/thumbnail?id=' + encodeURIComponent(it.fileId) + '&sz=w400">'
          + (at > -1 ? '<span class="ip-k">' + (at + 1) + '</span>' : '') + (no ? '<span class="ip-no">' + no + '</span>' : '') + '<div>' + esc(it.name) + '</div></div>';
      }).join('') + '</div>' : '<div class="ml-empty">Không có ảnh nào ở đây.</div>';
    }
    b.innerHTML = h;
    $('ip-n').textContent = 'Đã chọn ' + S.sel.length + ' ảnh';
    $('ip-done').disabled = !S.sel.length;
    $('ip-done').textContent = S.sel.length ? 'Thêm ' + S.sel.length + ' ảnh' : 'Thêm ảnh';
  }
  function onClick(e) {
    if (!S) return;
    var t = e.target.closest('[data-tab],[data-a],[data-f],[data-id]'); if (!t) return;
    if (t.hasAttribute('data-tab')) { S.tab = t.getAttribute('data-tab'); S.q = ''; $('ip-q').value = ''; S.err = ''; seq++; if (S.tab === 'lib' && !S.lib) loadLib(); else if (S.tab === 'drive' && !cache.folders) loadFolders(); else if (S.tab === 'drive' && S.folder && !S.imgs) openFolder(S.folder.id, S.folder.name); else render(); return; }
    if (t.hasAttribute('data-f')) { openFolder(t.getAttribute('data-f'), t.getAttribute('data-name')); return; }
    if (t.hasAttribute('data-id')) { var id = t.getAttribute('data-id'), it = shown().filter(function (x) { return x.fileId === id; })[0]; if (it) { var ok = pick(it); render(); if (!ok) full(); } return; }
    var a = t.getAttribute('data-a'), o = S.o;
    if (a === 'close') close();
    else if (a === 'back') { seq++; S.folder = null; S.imgs = null; S.err = ''; S.q = ''; $('ip-q').value = ''; render(); loadFolders(); }
    else if (a === 'none') { S.sel = []; render(); }
    else if (a === 'all') { var over = false; shown().forEach(function (x) { if (idx(x.fileId) < 0 && !pick(x)) over = true; }); render(); if (over) full(); }
    else if (a === 'local') { var sel = S.sel; close(); if (sel.length && o.onDone) o.onDone(sel); if (o.onLocal) o.onLocal(); }
    else if (a === 'done') { var out = S.sel; close(); if (o.onDone) o.onDone(out); }
  }
  (function () {
    if (typeof document === 'undefined') return;
    var st = document.createElement('style'); st.id = 'imgpick-css';
    st.textContent = '#imgpick{position:fixed;inset:0;z-index:2147483000;background:var(--surface,#fff);display:flex;flex-direction:column}'
      + '.ip-head,.ip-foot{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 14px;border-bottom:1px solid var(--border,#ddd)}.ip-foot{border-bottom:0;border-top:1px solid var(--border,#ddd);padding-bottom:calc(10px + env(safe-area-inset-bottom,0px))}'
      + '#ip-q{flex:1;min-width:140px;padding:8px 10px;border:1px solid var(--border,#ddd);border-radius:8px;background:var(--surface,#fff);color:inherit}'
      + '.ip-body{flex:1;overflow:auto;padding:12px 14px}.ip-path{margin-bottom:10px}.ip-folders{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px}.ip-folders .btn{text-align:left;justify-content:flex-start;min-height:44px}'
      + '.ip-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.ip-card{position:relative;border:2px solid var(--border,#ddd);border-radius:10px;padding:4px;cursor:pointer;font-size:12px;overflow:hidden}'
      + '.ip-card img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:7px;background:var(--surface2,#eee)}.ip-card div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-top:4px}'
      + '.ip-card.on{border-color:#1e66f5;box-shadow:0 0 0 2px #1e66f5}.ip-card.off{opacity:.45;cursor:default}.ip-k,.ip-no{position:absolute;top:8px;right:8px;background:#1e66f5;color:#fff;border-radius:999px;min-width:24px;height:24px;line-height:24px;text-align:center;font-weight:700;padding:0 6px}.ip-no{background:#555;font-size:11px}'
      + '@media (max-width:600px){.ip-grid{grid-template-columns:repeat(3,1fr);gap:6px}.ip-folders{grid-template-columns:1fr}}';
    document.head.appendChild(st);
  })();
  return { open: open, close: close };
})();

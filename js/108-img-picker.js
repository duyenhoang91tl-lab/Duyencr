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

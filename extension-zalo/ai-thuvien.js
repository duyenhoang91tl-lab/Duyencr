// ai-thuvien.js — khối "📚 Thư viện sản phẩm" trong mục 🖼 Tìm ảnh sản phẩm của Pancake AI và Zalo AI (Duyên 30/11/2026).
// HAI BẢN GIỐNG HỆT (extension-pancake/ và extension-zalo/): sửa một bên thì chép sang bên kia — tools/test-ai-thuvien.js kiểm.
// Dữ liệu từ GAS: plibProduct (nội dung tư vấn + danh sách ảnh) và plibImage (byte ảnh). Mỗi extension truyền vào cách gọi riêng:
//   api = { product(q) -> Promise<{products, srcError?}>, image(id, w) -> Promise<{base64, mimeType}> }
(function (root) {
  'use strict';
  var PAGE = 6, THUMB = 300, FULL = 1600, TTL = 5 * 60000, PARALLEL = 3;
  var cache = {}, thumbs = {}, queue = [], running = 0;

  function fold(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim(); }
  // Tên đang chọn (tên sản phẩm hoặc tên thương mại) -> [[tên sản phẩm, tên thương mại], ...] (thư viện CRM đặt thư mục theo tên sản phẩm).
  function pairs(items, ten) {
    var f = fold(ten), out = [], seen = {};
    if (!f) return out;
    (items || []).forEach(function (it) {
      if (fold(it.t) !== f && fold(it.m) !== f) return;
      var p = [String(it.t || it.m || ''), String(it.m || '')], k = fold(p[0]);
      if (k && !seen[k] && out.length < 5) { seen[k] = 1; out.push(p); }
    });
    return out;
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(label, fn) {
    var b = el('button', 'aiplib-btn', label); b.type = 'button';
    b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); fn(b); });
    return b;
  }
  function errText(e) { return String((e && e.message) || e || 'Lỗi API'); }
  // Báo kết quả ngay trên nút vừa bấm (dòng trạng thái cuối panel CS không nhìn thấy).
  function flash(b, label, text) { b.textContent = text; setTimeout(function () { b.textContent = label; b.disabled = false; }, 2500); }

  function pump() { while (running < PARALLEL && queue.length) { running++; queue.shift()(function () { running--; pump(); }); } }
  function loadThumb(api, host, key, id, box) {
    queue.push(function (done) {
      if (host._aiplibKey !== key) return done();
      Promise.resolve().then(function () { return thumbs[id] || api.image(id, THUMB); }).then(function (img) {
        thumbs[id] = img;
        var i = el('img'); i.alt = ''; i.src = 'data:' + img.mimeType + ';base64,' + img.base64;
        box.textContent = ''; box.appendChild(i);
      }).catch(function (e) { box.textContent = errText(e); }).then(done);
    });
    pump();
  }

  // Clipboard chỉ nhận image/png ổn định -> đổi ảnh khác sang PNG qua canvas.
  function toPng(img) {
    var raw = atob(img.base64), bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    var blob = new Blob([bytes], { type: img.mimeType });
    if (img.mimeType === 'image/png') return Promise.resolve(blob);
    return createImageBitmap(blob).then(function (bmp) {
      var c = el('canvas'); c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0);
      return new Promise(function (ok, no) { c.toBlob(function (p) { if (p) ok(p); else no(new Error('Không tạo được PNG từ ảnh.')); }, 'image/png'); });
    });
  }
  function copyImage(api, id, b) {
    var label = '📷 Copy ảnh', cause = null;
    b.disabled = true; b.textContent = 'Đang lấy ảnh...';
    var fail = function (e) { b.title = errText(cause || e); flash(b, label, '⚠️ Chưa copy được'); };
    try {
      // Đưa Promise vào ClipboardItem và gọi write NGAY trong cú bấm: tải ảnh lâu vài giây vẫn không mất quyền ghi clipboard.
      var png = Promise.resolve().then(function () { return api.image(id, FULL); }).then(toPng);
      png.catch(function (e) { cause = e; });
      navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]).then(function () { b.title = ''; flash(b, label, '✅ Đã copy — Ctrl+V'); }, fail);
    } catch (e) { fail(e); }
  }
  function copyText(text, b) {
    var label = b.textContent;
    b.disabled = true;
    Promise.resolve().then(function () { return navigator.clipboard.writeText(text); })
      .then(function () { flash(b, label, '✅ Đã copy — Ctrl+V'); }, function () { flash(b, label, '⚠️ Chưa copy được'); });
  }

  function drawProduct(body, p, many, api, host, key) {
    var sec = el('div', 'aiplib-prod');
    if (many) sec.appendChild(el('div', 'aiplib-name', p.name));
    if (p.info) {
      sec.appendChild(el('div', 'aiplib-info', p.info));
      sec.appendChild(btn('📋 Copy nội dung tư vấn', function (b) { copyText(p.info, b); }));
    }
    var imgs = p.images || [], shown = 0, grid = el('div', 'aiplib-grid');
    var more = btn('', function () { page(); });
    function page() {
      imgs.slice(shown, shown + PAGE).forEach(function (x) {
        var card = el('div', 'aiplib-card'), box = el('div', 'aiplib-thumb', 'Đang tải...');
        var open = el('a', 'aiplib-open', 'Mở trên Drive'); open.target = '_blank'; open.rel = 'noopener'; open.href = 'https://drive.google.com/file/d/' + encodeURIComponent(x.id) + '/view';
        box.title = x.name || '';
        card.appendChild(box); card.appendChild(btn('📷 Copy ảnh', function (b) { copyImage(api, x.id, b); })); card.appendChild(open);
        grid.appendChild(card);
        loadThumb(api, host, key, x.id, box);
      });
      shown = Math.min(imgs.length, shown + PAGE);
      more.textContent = 'Xem thêm ảnh (còn ' + (imgs.length - shown) + ')';
      more.style.display = shown < imgs.length ? '' : 'none';
    }
    if (imgs.length) { sec.appendChild(grid); page(); sec.appendChild(more); }
    if (p.more) sec.appendChild(el('div', 'aiplib-note', 'Còn ảnh khác — xem trên CRM > Thư viện sản phẩm.'));
    body.appendChild(sec);
  }

  function fetchProducts(api, key) {
    var c = cache[key];
    if (c && Date.now() - c.t < TTL) return c.p;
    var p = Promise.resolve().then(function () { return api.product(key); });
    cache[key] = { t: Date.now(), p: p };
    p.then(function (d) { if (d && d.srcError) delete cache[key]; }, function () { delete cache[key]; });
    return p;
  }

  // Gọi lại nhiều lần được: cùng sản phẩm thì giữ nguyên khối đang hiện; list rỗng thì xoá khối.
  function show(host, list, api) {
    if (!host) return;
    var key = list && list.length ? JSON.stringify(list) : '';
    if ((host._aiplibKey || '') === key) return;
    host._aiplibKey = key; host.textContent = '';
    if (!key) return;
    var wrap = el('div', 'aiplib'), body = el('div', 'aiplib-body', 'Đang tải...');
    wrap.appendChild(el('div', 'aiplib-title', '📚 Thư viện sản phẩm')); wrap.appendChild(body); host.appendChild(wrap);
    fetchProducts(api, key).then(function (data) {
      if (host._aiplibKey !== key) return;
      body.textContent = '';
      var found = ((data && data.products) || []).filter(function (p) { return p.info || (p.images && p.images.length); });
      if (data && data.srcError) body.appendChild(el('div', 'aiplib-note', '⚠️ ' + data.srcError));
      if (!found.length) body.appendChild(el('div', 'aiplib-note', 'Sản phẩm này chưa có ảnh hay nội dung tư vấn trong Thư viện sản phẩm.'));
      found.forEach(function (p) { drawProduct(body, p, found.length > 1, api, host, key); });
    }).catch(function (e) {
      if (host._aiplibKey !== key) return;
      body.textContent = errText(e) + ' ';
      body.appendChild(btn('Thử lại', function () { host._aiplibKey = ''; show(host, list, api); }));
    });
  }

  root.AiPlib = { show: show, pairs: pairs };
})(typeof window !== 'undefined' ? window : this);

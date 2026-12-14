/* NẠP KHI CẦN (lazy-load) cho các module riêng của 1 chức năng (đối soát kế toán, đơn các kênh, kho, AMIS, thư viện SP…).
 * Vì sao: tổng JS nén đã 896/900 KB (cổng cứng tools/measure-load.js chặn deploy); trang nạp ngay mọi file dù phần lớn người dùng không mở các chức năng này.
 * Cách dùng (xem docs/crm-kb/15-toc-do-va-on-dinh.md):
 *   1) index.html: đổi <script src="js/x.js"> của module thành <script type="text/lazy" data-lazy="TEN" src="js/x.js"> — trình duyệt KHÔNG tải thẻ type lạ;
 *      tools/build-dist.js vẫn đóng dấu ?v=<băm nội dung> cho src nên file nạp sau vẫn cache immutable đúng.
 *   2) file stub nhỏ (nạp ngay) gọi LazyJs.stub('TEN', ['hàmVàoCửa1', 'hàmVàoCửa2']): mỗi tên thành hàm giả → lần gọi đầu nạp module (đúng thứ tự thẻ) rồi gọi hàm THẬT với cùng tham số.
 *   Tab (registerExtraTab) nạp khi cần: LazyJs.tab('TEN', 'idTab', 'nhãn') ở file stub; module gọi lại registerExtraTab('idTab', …) như cũ.
 *   LƯU Ý: hàm giả trả Promise → CHỈ stub hàm "mở màn/xuất file" (không ai dùng giá trị trả về). Hàm trả giá trị dùng ngay (vd _ktAllowed_) phải giữ ở file nạp ngay.
 * Hàm thật phải khai báo dạng `function tên(){}` ở cấp file (ghi đè được hàm giả). Lỗi mạng: báo toast, lần bấm sau tự thử lại. */
(function () {
  'use strict';
  var mods = {};
  function tagsOf(name) {
    return Array.prototype.slice.call(document.querySelectorAll('script[type="text/lazy"][data-lazy="' + name + '"]'));
  }
  function warn(msg) { try { if (typeof window.toast === 'function') window.toast(msg); else console.error(msg); } catch (e) { console.error(msg); } }
  // Nạp tất cả file của module, ĐÚNG THỨ TỰ thẻ trong index.html (async=false giữ thứ tự thực thi). Gọi nhiều lần → chỉ nạp 1 lần.
  function load(name) {
    var m = mods[name];
    if (m && m.p) return m.p;
    m = mods[name] = { p: null, done: false };
    var tags = tagsOf(name);
    if (!tags.length) { m.p = Promise.reject(new Error('Không có module nạp-khi-cần: ' + name)); m.p.catch(function () { mods[name] = null; }); return m.p; }
    m.p = tags.reduce(function (chain, t) {
      return chain.then(function () {
        return new Promise(function (res, rej) {
          var s = document.createElement('script');
          s.src = t.getAttribute('src'); s.async = false;
          s.onload = function () { res(); };
          s.onerror = function () { rej(new Error('Không tải được ' + s.src)); };
          document.head.appendChild(s);
        });
      });
    }, Promise.resolve()).then(function () { m.done = true; });
    m.p.catch(function () { mods[name] = null; });   // lỗi → cho phép thử lại ở lần bấm sau (file nửa chừng đã chạy sẽ chạy lại: chỉ khai báo hàm nên vô hại)
    return m.p;
  }
  function stub(name, fns) {
    fns.forEach(function (fn) {
      var s = function () {
        var self = this, args = arguments;
        return load(name).then(function () {
          var real = window[fn];
          if (typeof real !== 'function' || real === s) throw new Error('Module ' + name + ' không định nghĩa lại hàm ' + fn);
          return real.apply(self, args);
        }).catch(function (e) { warn('Không mở được chức năng (' + name + '): ' + (e && e.message || e) + ' — kiểm tra mạng rồi bấm lại.'); });
      };
      s.__lazyStub = name;
      window[fn] = s;
    });
  }
  // Tab bổ sung (registerExtraTab, js/40) nạp khi cần: đăng ký tab NGAY (nút ở thanh tab + khung) với hàm vẽ giả; lần mở đầu nạp module — module phải gọi lại
  // registerExtraTab(tabId, …) (như trước khi tách) để thay hàm vẽ thật — rồi chạy hàm vẽ thật. Các lần mở sau gọi thẳng hàm thật (không qua đây).
  function tab(name, tabId, label) {
    if (typeof registerExtraTab !== 'function') { console.error('LazyJs.tab: js/40 (registerExtraTab) chưa nạp'); return; }
    var stubRender = function () {
      var before = _EXTRA_TABS[tabId];
      return load(name).then(function () {
        var t = _EXTRA_TABS[tabId];
        if (!t || t === before || t.render === stubRender) throw new Error('Module ' + name + ' không đăng ký lại tab ' + tabId);
        try { t.render(); } catch (e) { console.warn('[tab ' + tabId + ']', e); }
      }).catch(function (e) { warn('Không mở được chức năng (' + name + '): ' + (e && e.message || e) + ' — kiểm tra mạng rồi bấm lại.'); });
    };
    stubRender.__lazyStub = name;
    registerExtraTab(tabId, label, stubRender);
  }
  window.LazyJs = { load: load, stub: stub, tab: tab, isLoaded: function (name) { return !!(mods[name] && mods[name].done); } };
})();

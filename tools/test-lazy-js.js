// Test js/00-lazy.js (nạp-khi-cần) — cần jsdom: NODE_PATH=<nơi cài jsdom> node tools/test-lazy-js.js  -> "ALL LAZY-JS TESTS PASSED"
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } else console.log('ok  ', m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LAZY = fs.readFileSync(path.join(__dirname, '..', 'js', '00-lazy.js'), 'utf8');
const _tabIsStub = (w, id) => !!(w._EXTRA_TABS[id] && w._EXTRA_TABS[id].render && w._EXTRA_TABS[id].render.__lazyStub);
(async () => {
  const served = {};                                   // đường dẫn → nội dung (thiếu = 404)
  const hits = {};                                     // đường dẫn → số lần tải
  // Không dùng mạng/ResourceLoader (khác nhau giữa các bản jsdom): chặn việc chèn <script src> vào <head>, tự chạy nội dung từ `served` rồi bắn onload/onerror như trình duyệt.
  const fakeFetch = (w, s) => { const p = new URL(s.src, 'http://x.test/').pathname; hits[p] = (hits[p] || 0) + 1; setTimeout(() => { if (served[p] != null) { w.eval(served[p]); s.onload && s.onload(); } else s.onerror && s.onerror(new Error('404')); }, 5); };
  served['/js/a.js'] = "window.__log = window.__log || []; window.__order = (window.__order || []).concat('a'); function realOpen(x, y) { window.__log.push('open:' + x + ',' + y + ':' + (this && this.tag)); return 'ignored'; }";
  served['/js/b.js'] = "window.__order = window.__order.concat('b'); function realExport(n) { window.__log.push('export:' + n + ':' + typeof realOpen); }";
  const dom = new JSDOM('<!doctype html><html><head></head><body>' +
    '<script type="text/lazy" data-lazy="m1" src="js/a.js?v=111"></script><script type="text/lazy" data-lazy="m1" src="js/b.js?v=222"></script>' +
    '<script type="text/lazy" data-lazy="bad" src="js/zz.js?v=333"></script><script type="text/lazy" data-lazy="noreal" src="js/n.js"></script></body></html>',
    { url: 'http://x.test/', runScripts: 'outside-only' });
  const w = dom.window; const toasts = []; w.toast = m => toasts.push(m);
  const realAppend = w.HTMLHeadElement.prototype.appendChild;
  w.HTMLHeadElement.prototype.appendChild = function (n) { if (n && n.tagName === 'SCRIPT' && n.src) { fakeFetch(w, n); return n; } return realAppend.call(this, n); };
  served['/js/n.js'] = 'window.__noreal = 1;';
  w.eval(LAZY);
  // 1) thẻ type="text/lazy" KHÔNG được tải lúc mở trang
  await sleep(50);
  ok(Object.keys(hits).length === 0, 'khởi tạo bộ nạp: chưa tải file nào (trình duyệt thật cũng bỏ qua thẻ type="text/lazy" nên không tải lúc mở trang)');
  w.LazyJs.stub('m1', ['realOpen', 'realExport']);
  ok(w.realOpen.__lazyStub === 'm1' && !w.LazyJs.isLoaded('m1'), 'stub hiện hàm giả, module chưa nạp');
  // 2) gọi 2 lần liền (đồng thời): nạp 1 lần, gọi hàm THẬT với đúng tham số + this, đúng thứ tự file
  const obj = { tag: 'T' };
  const p1 = w.realOpen.call(obj, 1, 'z'), p2 = w.realOpen.call(obj, 2, 'y');
  await Promise.all([p1, p2]); await sleep(20);
  ok(hits['/js/a.js'] === 1 && hits['/js/b.js'] === 1, 'gọi 2 lần liền: mỗi file chỉ tải 1 lần: ' + JSON.stringify(hits));
  ok(JSON.stringify(w.__order) === '["a","b"]', 'file chạy đúng thứ tự thẻ (a rồi b): ' + JSON.stringify(w.__order));
  ok(JSON.stringify(w.__log) === JSON.stringify(['open:1,z:T', 'open:2,y:T']), 'hàm thật được gọi đủ 2 lần, đúng tham số + this: ' + JSON.stringify(w.__log));
  ok(w.LazyJs.isLoaded('m1') && w.realOpen.__lazyStub === undefined, 'sau khi nạp: isLoaded=true và hàm giả đã bị hàm thật ghi đè');
  // 3) hàm export (stub thứ 2 của cùng module) → nay là hàm thật, thấy được hàm của file trước
  w.realExport('N'); ok(w.__log[2] === 'export:N:function', 'stub thứ 2 của cùng module chạy hàm thật, thấy hàm của file a: ' + w.__log[2]);
  // 4) lần gọi sau không tải lại
  await w.realOpen(3, 'q'); ok(hits['/js/a.js'] === 1, 'gọi tiếp: không tải lại');
  // 5) lỗi mạng: báo toast, lần bấm sau thử lại và chạy được
  w.LazyJs.stub('bad', ['badFn']); await w.badFn();
  ok(toasts.length === 1 && /Không mở được chức năng \(bad\)/.test(toasts[0]) && /zz\.js/.test(toasts[0]), 'lỗi mạng → toast có tên file: ' + toasts[0]);
  served['/js/zz.js'] = "function badFn() { window.__bad = 'chạy'; }";
  await w.badFn(); await sleep(20);
  ok(w.__bad === 'chạy' && toasts.length === 1, 'sau khi mạng ổn: bấm lại tự thử lại và chạy hàm thật, không báo lỗi thêm');
  // 6) module không có thẻ → toast, không ném lỗi chưa bắt
  w.LazyJs.stub('khong-co', ['ghost']); await w.ghost(); ok(toasts.length === 2 && /khong-co/.test(toasts[1]), 'module không có thẻ lazy → toast: ' + toasts[1]);
  // 7) module nạp xong nhưng KHÔNG định nghĩa lại hàm → báo rõ, không lặp vô hạn
  w.LazyJs.stub('noreal', ['needReal']); await w.needReal(); ok(toasts.length === 3 && /không định nghĩa lại hàm needReal/.test(toasts[2]), 'thiếu hàm thật → báo rõ, không lặp vô hạn: ' + toasts[2]);
  // 9) LazyJs.tab: đăng ký tab ngay bằng hàm vẽ giả; mở lần đầu nạp module, module gọi lại registerExtraTab → chạy hàm vẽ THẬT đúng 1 lần
  w.eval("var _EXTRA_TABS = {}; function registerExtraTab(id, label, fn) { _EXTRA_TABS[id] = { label: label, render: fn }; window.__reg = (window.__reg || []).concat(id + ':' + label); }");
  w.toast = m => toasts.push(m);
  served['/js/tabm.js'] = "window.__renders = 0; registerExtraTab('tb1', 'Tab Một', function () { window.__renders++; });";
  w.document.body.insertAdjacentHTML('beforeend', '<script type="text/lazy" data-lazy="tabm" src="js/tabm.js?v=1"></script><script type="text/lazy" data-lazy="tabbad" src="js/tabbad.js"></script>');
  w.LazyJs.tab('tabm', 'tb1', 'Tab Một');
  ok(JSON.stringify(w.__reg) === '["tb1:Tab Một"]' && _tabIsStub(w, 'tb1'), 'tab(): đăng ký tab ngay (nhãn đúng) bằng hàm vẽ giả, chưa tải file');
  const r1 = w._EXTRA_TABS.tb1.render(), r2 = w._EXTRA_TABS.tb1.render(); await Promise.all([r1, r2]); await sleep(20);
  ok(w.__renders >= 1 && !_tabIsStub(w, 'tb1') && hits['/js/tabm.js'] === 1, 'tab(): mở lần đầu (2 lần liền) nạp module 1 lần, tab đã được module đăng ký lại bằng hàm vẽ THẬT, hàm vẽ thật đã chạy: renders=' + w.__renders);
  const before = w.__renders; w._EXTRA_TABS.tb1.render(); ok(w.__renders === before + 1 && hits['/js/tabm.js'] === 1, 'tab(): lần mở sau gọi thẳng hàm thật, không nạp lại');
  served['/js/tabbad.js'] = 'window.__x = 1;';   // nạp xong nhưng KHÔNG đăng ký lại tab
  const nt = toasts.length; w.LazyJs.tab('tabbad', 'tb2', 'Tab Hai'); await w._EXTRA_TABS.tb2.render(); await sleep(20);
  ok(toasts.length === nt + 1 && /không đăng ký lại tab tb2/.test(toasts[nt]), 'tab(): module không đăng ký lại tab → báo rõ: ' + toasts[nt]);
  // 8) không có window.toast → không sập
  delete w.toast; w.LazyJs.stub('khong-co2', ['ghost2']); let threw = false; try { await w.ghost2(); } catch (e) { threw = true; } ok(!threw, 'không có toast → chỉ ghi console, không ném lỗi');
  console.log(bad ? '\n' + bad + ' FAIL' : '\nALL LAZY-JS TESTS PASSED'); process.exit(bad ? 1 : 0);
})();

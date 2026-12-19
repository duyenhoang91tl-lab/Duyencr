// Test js/113-kh-export-stub.js: nút "📗 Xuất Excel KH" CHỈ hiện cho duyenht (admin), tự ẩn/hiện khi đổi tài khoản; thẻ trong index.html.
// Chạy: NODE_PATH=<nơi cài jsdom> node tools/test-kh-export-ui.js -> "ALL KH-EXPORT-UI TESTS PASSED"
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..'); const R = f => fs.readFileSync(path.join(root, f), 'utf8');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } else console.log('ok  ', m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
function page(acct) {
  const dom = new JSDOM('<!doctype html><html><body><div class="bar"><button id="quick-add-btn">➕ Thêm</button></div></body></html>', { url: 'http://x.test/', runScripts: 'outside-only' });
  const w = dom.window; w.eval('var _authAccount = ' + JSON.stringify(acct) + '; function _applyAuthIdentity(a) { window.__ident = a; }');
  w.eval(R('js/00-lazy.js')); w.eval(R('js/113-kh-export-stub.js')); return w;
}
(async () => {
  let w = page({ username: 'duyenht', role: 'admin' }); await sleep(30);
  let b = w.document.getElementById('kh-xlsx-btn');
  ok(b && b.style.display !== 'none' && b.previousElementSibling && b.previousElementSibling.id === 'quick-add-btn' && /Xuất Excel KH/.test(b.textContent), 'duyenht (admin): nút hiện, nằm ngay sau nút "Thêm KH"');
  let n = 0; w.exportKhExcel_ = () => { n++; }; b.click(); ok(n === 1, 'bấm nút → gọi exportKhExcel_');
  ok(w.eval('_khxOwnerOk_()') === true, '_khxOwnerOk_ = true cho duyenht admin');
  w = page({ username: 'ngoc', role: 'admin' }); await sleep(30); b = w.document.getElementById('kh-xlsx-btn');
  ok(b && b.style.display === 'none' && w.eval('_khxOwnerOk_()') === false, 'admin KHÁC (ngoc): nút ẨN');
  w = page({ username: 'duyenht', role: 'sale' }); await sleep(30); ok(w.document.getElementById('kh-xlsx-btn').style.display === 'none', 'tên duyenht nhưng role sale: nút ẨN');
  w = page({ username: 'duyenht2', role: 'admin' }); await sleep(30); ok(w.document.getElementById('kh-xlsx-btn').style.display === 'none', 'tên gần giống (duyenht2): nút ẨN');
  w = page(null); await sleep(30); ok(w.document.getElementById('kh-xlsx-btn').style.display === 'none' && w.eval('_khxOwnerOk_()') === false, 'chưa đăng nhập: nút ẨN');
  w = page({ username: '  DuyenHT ', role: 'admin' }); await sleep(30); ok(w.document.getElementById('kh-xlsx-btn').style.display !== 'none', 'duyenht viết hoa/thừa khoảng trắng: vẫn hiện');
  // đổi tài khoản sau khi trang đã chạy (đăng nhập lại): _applyAuthIdentity được bọc → nút ẩn/hiện theo
  w = page({ username: 'ngoc', role: 'admin' }); await sleep(30); b = w.document.getElementById('kh-xlsx-btn');
  w.eval("_authAccount = { username: 'duyenht', role: 'admin' }; _applyAuthIdentity({ username: 'duyenht' });");
  ok(b.style.display !== 'none' && w.__ident && w.__ident.username === 'duyenht', 'đăng nhập đổi sang duyenht → nút HIỆN ngay, hàm gốc _applyAuthIdentity vẫn chạy');
  w.eval("_authAccount = { username: 'ngoc', role: 'admin' }; _applyAuthIdentity({ username: 'ngoc' });"); ok(b.style.display === 'none', 'đổi lại sang admin khác → nút ẨN lại');
  ok(w.document.querySelectorAll('#kh-xlsx-btn').length === 1, 'chỉ có 1 nút (không tạo lặp)');
  // nút "Xuất CSV (đang lọc)" cũ: cũng chỉ duyenht thấy
  const csvPage = acct => { const dom = new JSDOM('<!doctype html><html><body><div><button id="quick-add-btn">➕</button></div><button id="kh-csv-btn" style="display:none">Xuất CSV (đang lọc)</button></body></html>', { url: 'http://x.test/', runScripts: 'outside-only' }); const x = dom.window; x.eval('var _authAccount = ' + JSON.stringify(acct) + '; function _applyAuthIdentity(a) {}'); x.eval(R('js/00-lazy.js')); x.eval(R('js/113-kh-export-stub.js')); return x; };
  w = csvPage({ username: 'duyenht', role: 'admin' }); await sleep(30); ok(w.document.getElementById('kh-csv-btn').style.display !== 'none', 'nút CSV cũ: duyenht thấy');
  w = csvPage({ username: 'ngoc', role: 'admin' }); await sleep(30); ok(w.document.getElementById('kh-csv-btn').style.display === 'none', 'nút CSV cũ: admin khác KHÔNG thấy');
  // exportCSV (js/05) tự khoá: người khác gọi từ console cũng không chạy; duyenht thì chạy tiếp (tới phần dựng file)
  const j05 = R('js/05-fn-saveeditphone.js'), i0 = j05.indexOf('function exportCSV() {'), i1 = j05.indexOf('\nasync function clearData', i0);
  const run = owner => { const vm = require('vm'), t = []; const ctx = { toast: m => t.push(m), _khxOwnerOk_: () => owner, get document() { throw new Error('CHAM_VAO_DOM'); } }; vm.createContext(ctx); vm.runInContext(j05.slice(i0, i1), ctx); let err = ''; try { ctx.exportCSV(); } catch (e) { err = e.message; } return { err, t }; };
  let rr = run(false); ok(rr.err === '' && /duyenht/.test(rr.t[0] || ''), 'exportCSV: người không phải duyenht gọi → báo, dừng ngay (chưa đụng dữ liệu/DOM)');
  rr = run(true); ok(rr.err !== '' && !rr.t.length, 'exportCSV: duyenht gọi → KHÔNG bị chặn, chạy tiếp vào phần dựng file (ở đây dừng vì sandbox thiếu dữ liệu: ' + rr.err + ')');
  ok(/id="kh-csv-btn" style="display:none"/.test(R('index.html')) && !/onclick="exportCSV\(\)"[^>]*>\s*<svg[^>]*>[^<]*<path[^>]*><\/svg>\s*Xuất CSV\s*</.test(R('index.html')), 'index.html: nút CSV cũ mặc định ẨN (không còn nút "Xuất CSV" hiện cho mọi người)');
  // index.html
  const idx = R('index.html');
  const iStub = idx.indexOf('js/113-kh-export-stub.js'), iLazy = idx.indexOf('<script type="text/lazy" data-lazy="khexport" src="js/114-kh-export.js');
  ok(iStub > 0 && iLazy > iStub && idx.indexOf('js/00-lazy.js') < iStub, 'index.html: stub nạp ngay (sau 00-lazy) rồi tới thẻ lazy js/114');
  console.log(bad ? '\n' + bad + ' FAIL' : '\nALL KH-EXPORT-UI TESTS PASSED'); process.exit(bad ? 1 : 0);
})();

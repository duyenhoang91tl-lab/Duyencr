// Test: bộ lọc "⏰ Giờ" gom sau nút (js/05 toggleHourBar, css/16, index.html). Ẩn mặc định; tự mở khi đang lọc; đóng = xoá lọc giờ.
const fs = require('fs'), vm = require('vm');
const js5 = fs.readFileSync('js/05-fn-saveeditphone.js', 'utf8'), css16 = fs.readFileSync('css/16-mobile-list.css', 'utf8'), html = fs.readFileSync('index.html', 'utf8'), js2 = fs.readFileSync('js/02-fn-showrowerrorbanner.js', 'utf8');
function fn(src, name){ const i = src.search(new RegExp('function ' + name + '\\s*\\(')); let j = src.indexOf('{', i), d = 0; for (let k = j; k < src.length; k++){ if (src[k] == '{') d++; else if (src[k] == '}'){ d--; if (!d) return src.slice(i, k + 1); } } }
function env(store, hf, ht){
  const cls = new Set(), btn = { textContent: '' }, calls = { apply: 0 }, a = { value: hf || '' }, b = { value: ht || '' };
  const els = { 'ymf-hour-from': a, 'ymf-hour-to': b, 'hour-toggle-btn': btn, 'tab-list': { style: { display: 'flex' } } };
  const ctx = { localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } }, _lovSum_: () => {}, applyFilters: () => calls.apply++,
    document: { body: { classList: { toggle: (c, on) => on ? cls.add(c) : cls.delete(c) } }, getElementById: id => els[id] || null } };
  vm.createContext(ctx); vm.runInContext(['_hourVal_', '_hourIsOpen_', 'toggleHourBar', '_lovIsOpen_', '_colsIsOpen_', '_lovSync_'].map(n => fn(js5, n)).join('\n'), ctx); ctx._lovSync_();
  return { ctx, cls, btn, calls, a, b, store };
}
let fail = 0; function ok(c, m){ if (!c){ fail++; console.log('FAIL', m); } else console.log('ok  ', m); }
let e = env({});
ok(!e.cls.has('hour-open') && e.btn.textContent === '⏰ Lọc theo giờ ▾', 'mặc định: bộ lọc giờ ẨN, nút ▾');
e.ctx.toggleHourBar();
ok(e.cls.has('hour-open') && e.store.ome_list_hour_open === '1' && e.btn.textContent === '⏰ Lọc theo giờ ▴' && e.calls.apply === 0, 'bấm nút → mở, nhớ lựa chọn, KHÔNG lọc lại khi chưa có giờ');
e = env({}, '8', '12');
ok(e.cls.has('hour-open'), 'đang có lọc giờ (đã khôi phục) → TỰ MỞ, không giấu bộ lọc đang chạy');
e.ctx.toggleHourBar();
ok(!e.cls.has('hour-open') && e.a.value === '' && e.b.value === '' && e.calls.apply === 1, 'bấm đóng khi đang lọc → xoá cả 2 ô giờ và lọc lại 1 lần');
e = env({ ome_list_hour_open: '1' });
ok(e.cls.has('hour-open'), 'đã chọn mở từ trước (không có giá trị giờ) → giữ mở');
e.ctx.toggleHourBar();
ok(!e.cls.has('hour-open') && e.calls.apply === 0, 'đóng khi không có giá trị giờ → không lọc lại');
// HTML / CSS / js02
const g = html.match(/<span class="ymf-hour-grp" id="ymf-hour-grp">([\s\S]*?)<\/span><button|<span class="ymf-hour-grp" id="ymf-hour-grp">([\s\S]*?id="ymf-hour-to"[\s\S]*?<\/select>)<\/span>/);
ok(!!g && /ymf-hour-from/.test(g[0]) && /ymf-hour-to/.test(g[0]) && /⏰ Giờ/.test(g[0]), 'index.html: nhóm Giờ (nhãn + 2 ô chọn) nằm TRONG #ymf-hour-grp');
ok(/id="ymf-hour-from" onchange="applyFilters\(\)"/.test(html) && /id="ymf-hour-to" onchange="applyFilters\(\)"/.test(html), 'id + onchange applyFilters của 2 ô giờ giữ nguyên (viewstate/applyFilters không đổi)');
ok(/id="hour-toggle-btn" onclick="toggleHourBar\(\)"/.test(html), 'có nút ⏰ Lọc theo giờ');
ok(/#ymf-hour-grp\{display:none;\}\s*\nbody\.hour-open #ymf-hour-grp\{display:contents;\}/.test(css16), 'css: ẩn mặc định, hiện (display:contents) khi body.hour-open');
ok(/if \(\(hourFrom \|\| hourTo\) && !document\.body\.classList\.contains\('hour-open'\)\)/.test(js2), 'js/02 applyFilters: có lọc giờ → tự mở nhóm (kể cả khi khôi phục bộ lọc đã lưu)');
console.log(fail ? fail + ' lỗi' : 'TẤT CẢ OK'); process.exit(fail ? 1 : 0);

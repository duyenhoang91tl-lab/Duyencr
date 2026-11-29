// Test: hàng 6 ô thống kê khách (.stats-row) chỉ hiện ở Lịch gọi / Quá hạn / Danh sách KH (khi mở thanh Tổng quan).
const fs = require('fs'), vm = require('vm');
const js5 = fs.readFileSync('js/05-fn-saveeditphone.js', 'utf8'), css16 = fs.readFileSync('css/16-mobile-list.css', 'utf8');
function fn(src, name){ const i = src.search(new RegExp('function ' + name + '\\s*\\(')); let j = src.indexOf('{', i), d = 0; for (let k = j; k < src.length; k++){ if (src[k] == '{') d++; else if (src[k] == '}'){ d--; if (!d) return src.slice(i, k + 1); } } }
function run(display, store){
  const cls = new Set();
  const els = {}; Object.keys(display).forEach(k => els[k] = { style: { display: display[k] } });
  const ctx = { localStorage: { getItem: k => (k in (store || {}) ? store[k] : null) }, _lovSum_: () => {},
    document: { body: { classList: { toggle: (c, on) => on ? cls.add(c) : cls.delete(c) } }, getElementById: id => els[id] || null } };
  vm.createContext(ctx); vm.runInContext(['_lovIsOpen_', '_colsIsOpen_', '_hourVal_', '_hourIsOpen_', '_lovSync_'].map(n => fn(js5, n)).join('\n'), ctx); ctx._lovSync_(); return cls;
}
let fail = 0; function ok(c, m){ if (!c){ fail++; console.log('FAIL', m); } else console.log('ok  ', m); }
const T = (on) => ({ 'tab-list': on === 'list' ? 'flex' : 'none', 'tab-schedule': on === 'schedule' ? 'flex' : 'none', 'tab-overdue': on === 'overdue' ? 'flex' : 'none', 'tab-task': on === 'task' ? 'flex' : 'none' });
ok(run(T('schedule')).has('stats-ok'), 'Lịch gọi khách → stats-ok (hiện thống kê)');
ok(run(T('overdue')).has('stats-ok'), 'Quá hạn → stats-ok');
ok(!run(T('task')).has('stats-ok'), 'Công việc → ẩn thống kê');
ok(!run(T('list')).has('stats-ok'), 'Danh sách KH: không dùng stats-ok (do thanh Tổng quan quyết định)');
ok(!run({ 'tab-list': 'none', 'tab-schedule': 'none', 'tab-overdue': 'none', 'tab-task': 'none' }).has('stats-ok'), 'Cấu hình/màn khác (4 tab đều ẩn) → ẩn thống kê');
ok(!run({ 'tab-schedule': '' }).has('stats-ok'), 'display rỗng (chưa từng hiện) không tính là đang hiện');
ok(/\n\.stats-row\{display:none;\}\s*\nbody\.stats-ok \.stats-row,body\.lov-on-list\.lov-open \.stats-row\{display:flex;\}/.test(css16), 'css: ẩn mặc định; hiện khi stats-ok hoặc (Danh sách KH + mở Tổng quan)');
ok(/body\.rpt-mode[^{]*\.stats-row[^{]*\{display:none !important\}/.test(fs.readFileSync('css/02-style.css', 'utf8')), 'luật ẩn ở Báo cáo (rpt-mode, !important) còn nguyên');
console.log(fail ? fail + ' lỗi' : 'TẤT CẢ OK'); process.exit(fail ? 1 : 0);

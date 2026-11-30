// Test: hồ sơ khách (panel chi tiết) có nút ⛶ phóng to toàn màn hình; mặc định thu nhỏ; đóng thì lần mở sau lại thu nhỏ.
const fs = require('fs'), vm = require('vm');
const js4 = fs.readFileSync('js/04-fn-synczalophonesettingsfromgas.js', 'utf8'), css = fs.readFileSync('css/01-base.css', 'utf8'), html = fs.readFileSync('index.html', 'utf8');
function fn(src, name){ const i = src.search(new RegExp('function ' + name + '\\s*\\(')); let j = src.indexOf('{', i), d = 0; for (let k = j; k < src.length; k++){ if (src[k] == '{') d++; else if (src[k] == '}'){ d--; if (!d) return src.slice(i, k + 1); } } }
function env(){
  const cls = new Set(['open']), btn = { textContent: '⛶', title: '', ariaLabel: '' }, flushes = [];
  const ov = { classList: { contains: c => cls.has(c), toggle: c => cls.has(c) ? cls.delete(c) : cls.add(c), remove: (...a) => a.forEach(c => cls.delete(c)), add: c => cls.add(c) } };
  const ctx = { window: {}, document: { getElementById: id => id === 'dp-overlay' ? ov : id === 'dp-full-btn' ? btn : null }, _dpAutoFlush_: x => flushes.push(x) };
  vm.createContext(ctx); vm.runInContext(['_dpFullSync_', 'toggleDpFull', 'closeDp'].map(n => fn(js4, n)).join('\n'), ctx); return { ctx, cls, btn, flushes, ov };
}
let fail = 0; function ok(c, m){ if (!c){ fail++; console.log('FAIL', m); } else console.log('ok  ', m); }
let e = env();
ok(!e.cls.has('dp-full') && e.btn.textContent === '⛶', 'mặc định THU NHỎ (không có dp-full), nút hiện ⛶');
e.ctx.toggleDpFull();
ok(e.cls.has('dp-full') && e.btn.textContent === '🗗' && e.btn.title === 'Thu nhỏ', 'bấm → toàn màn hình, nút đổi 🗗 "Thu nhỏ"');
e.ctx.toggleDpFull();
ok(!e.cls.has('dp-full') && e.btn.textContent === '⛶' && /Phóng to/.test(e.btn.title), 'bấm lại → thu nhỏ, nút về ⛶ "Phóng to toàn màn hình"');
e.ctx.toggleDpFull(); e.ctx.closeDp();
ok(!e.cls.has('open') && !e.cls.has('dp-full'), 'đóng khi đang toàn màn hình → bỏ cả open lẫn dp-full (lần mở sau thu nhỏ)');
ok(e.btn.textContent === '⛶' && e.flushes.length === 1, 'nút về ⛶ và vẫn lưu nốt thay đổi chờ lưu khi đóng (_dpAutoFlush_)');
// click lên nền mờ (e.target khác overlay) không được đóng / reset
e = env(); e.ctx.toggleDpFull(); e.ctx.closeDp({ target: {} });
ok(e.cls.has('open') && e.cls.has('dp-full'), 'bấm vào bên trong panel (không phải nền mờ) → KHÔNG đóng, vẫn toàn màn hình');
// HTML + CSS
ok(/<button class="close-btn" id="dp-full-btn" onclick="toggleDpFull\(\)"[^>]*>⛶<\/button>\s*<button class="close-btn" onclick="closeDp\(\)">✕<\/button>/.test(html), 'index.html: nút ⛶ nằm ngay trước nút ✕ trong đầu panel');
ok(/\.dp-overlay\.dp-full \.dp\{width:100%;box-shadow:none;\}/.test(css), 'css: toàn màn hình → .dp rộng 100%');
ok(/\.dp-overlay\.dp-full \.dp > \*\{width:100%;max-width:1000px;margin-left:auto !important;margin-right:auto !important/.test(css), 'css: mọi khối con căn giữa, tối đa 1000px');
ok(/\.dp\{width:500px;/.test(css), 'css: mặc định vẫn 500px (như cũ)');
ok(/\.sc-dock #dp-full-btn\{display:none;\}/.test(css) && /@media \(max-width:640px\)\{#dp-full-btn\{display:none;\}\}/.test(css), 'nút ẩn khi gắn cạnh chat và trên điện thoại (đã full sẵn)');
console.log(fail ? fail + ' lỗi' : 'TẤT CẢ OK'); process.exit(fail ? 1 : 0);

#!/usr/bin/env node
// Test chân phân trang dùng chung (js/11 _pg*) áp cho bảng "🗂️ Công việc" (js/26-loadtasks.js) + nhãn "Quá hạn" đỏ.
// Chạy: node tools/test-task-pager.js -> "ALL PASS"
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const js11 = fs.readFileSync(path.join(root, 'js/11-fn-srload.js'), 'utf8');
const a = js11.indexOf('// ── CHÂN PHÂN TRANG DÙNG CHUNG'), b = js11.indexOf('// Báo cáo D: phần nội dung tách riêng');
ok(a > 0 && b > a, 'tìm thấy khối phân trang dùng chung trong js/11');
const tbody = { innerHTML: '' }, els = { 'task-manage-tbody': tbody, 'task-search': { value: '' } };
const ctx = { console, Date, JSON, Math, Number, String, Object, Array, setTimeout, Set,
  document: { getElementById: id => els[id] || null, querySelectorAll: () => [] },
  esc: s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),
  txt: () => {}, currentUser: { name: 'Hoa' } };
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(js11.slice(a, b), ctx); vm.runInContext(fs.readFileSync(path.join(root, 'js/26-loadtasks.js'), 'utf8'), ctx);
const run = s => vm.runInContext(s, ctx);
const rows = () => (tbody.innerHTML.match(/<tr style="cursor:pointer"/g) || []).length;
const mk = (n, extra) => Array.from({ length: n }, (_, i) => Object.assign({ id: 't' + i, title: 'Việc ' + (i + 1), status: 'Đang làm', csAssigned: ['Hoa'], createdBy: 'Hoa', deadline: '' }, extra && extra(i)));
// hàm thuần
const pi = (t, p, s) => run('_pgInfo_(' + t + ',' + p + ',' + s + ')');
ok(pi(26, 1, 10).pages === 3 && pi(26, 3, 10).from === 21 && pi(26, 3, 10).to === 26, '26 dòng/10: 3 trang, trang cuối 21–26');
ok(pi(26, 99, 10).page === 3 && pi(26, -1, 10).page === 1 && pi(0, 1, 10).from === 0 && pi(30, 1, 7).size === 20, 'kẹp trang, rỗng 0–0, cỡ lạ → 20');
// bảng Công việc
run('allTasks = ' + JSON.stringify(mk(26)) + '; _taskScope = "all"; _taskStatusFilter = "all"');
run('renderTaskTables()');
ok(rows() === 20 && /1–20 trên 26 công việc/.test(tbody.innerHTML) && /Trang <b>1<\/b> \/ 2/.test(tbody.innerHTML), 'mặc định 20 việc/trang + chân "1–20 trên 26 công việc"');
ok(/<tr><td colspan="6" style="padding:0"><div class="pg-bar"/.test(tbody.innerHTML), 'chân trang nằm trong 1 hàng colspan=6 cuối bảng');
ok(!/Xem thêm/.test(tbody.innerHTML), 'không còn nút "Xem thêm" cũ ở bảng này');
run('_pgGo_("taskManage", 2, "renderTaskTables")'); ok(rows() === 6 && /21–26 trên 26/.test(tbody.innerHTML) && /title="Trang sau" onclick="_pgGo_\('taskManage',3,'renderTaskTables'\)" disabled/.test(tbody.innerHTML), 'sang trang 2: 6 việc, nút › » khoá');
run('_pgSize_("taskManage", "10", "renderTaskTables")'); ok(rows() === 10 && /Trang <b>1<\/b> \/ 3/.test(tbody.innerHTML) && /<option value="10" selected>/.test(tbody.innerHTML), 'đổi 10 dòng/trang → về trang 1, 3 trang');
run('_pgGo_("taskManage", 3, "renderTaskTables")');
// đổi bộ lọc → về trang 1
run('setTaskStatusFilter("Đang làm", { classList: { add() {} } })'); ok(run('_pg_.taskManage.page') === 1, 'đổi lọc trạng thái → về trang 1');
run('_pgGo_("taskManage", 3, "renderTaskTables"); setTaskScope("mine", { classList: { add() {} } })'); ok(run('_pg_.taskManage.page') === 1, 'đổi phạm vi (Giao cho tôi…) → về trang 1');
// tìm: input gọi _pgReset_ (kiểm trong HTML) rồi lọc
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
ok(/id="task-search"[^>]*oninput="_pgReset_\('taskManage'\);renderTaskTables\(\)"/.test(html), 'ô tìm công việc reset về trang 1 rồi vẽ lại');
run('_pgGo_("taskManage", 3, "renderTaskTables")'); els['task-search'].value = 'Việc 2'; run('_pgReset_("taskManage"); renderTaskTables()');
ok(rows() === 8 && /1–8 trên 8 công việc/.test(tbody.innerHTML), 'tìm "Việc 2": 8 kết quả (2, 20–26), gói 1 trang');
els['task-search'].value = '';
// rỗng
run('allTasks = []; renderTaskTables()'); ok(!/pg-bar/.test(tbody.innerHTML) && /Không có công việc nào/.test(tbody.innerHTML), 'không có việc → thông báo rỗng, không chân trang');
// nhãn Quá hạn đỏ
run('allTasks = ' + JSON.stringify(mk(2, i => i === 0 ? { deadline: '2020-01-01' } : {})) + '; _taskStatusFilter = "all"; renderTaskTables()');
ok(/assign-badge-pill is-overdue">Quá hạn/.test(tbody.innerHTML) && (tbody.innerHTML.match(/Quá hạn/g) || []).length === 1, 'việc quá hạn có nhãn "Quá hạn" (class is-overdue), việc khác không');
ok(/\.assign-badge-pill\.is-overdue\{background:var\(--red-bg\);color:var\(--red\)/.test(fs.readFileSync(path.join(root, 'css/01-base.css'), 'utf8')), 'CSS is-overdue dùng biến đỏ theo giao diện sáng/tối');
// nhãn trạng thái giữ nguyên
ok(/Hoàn thành/.test(run('_taskStatusBadge("Hoàn thành")')) && /border-radius:20px/.test(run('_taskStatusBadge("Đang làm")')), 'nhãn trạng thái việc vẫn là viên thuốc');
console.log('ALL PASS');

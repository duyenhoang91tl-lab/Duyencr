#!/usr/bin/env node
// Test Node (không cần jsdom): trang "Luồng lên đơn" (js/101-kenh-flow-config.js) — chọn bộ phận từng giai đoạn, cảnh báo phòng trống người, dữ liệu gửi lên, lưu + đọc lại.
// Chạy: node tools/test-kenh-flow-ui.js -> "ALL KENH FLOW UI TESTS PASSED"
const fs = require('fs'), vm = require('vm'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('  ok  ' + m); };
const els = {}; const posts = []; let stored = null;
const mkEl = id => (els[id] = els[id] || { id, style: {}, innerHTML: '', disabled: false, classList: { add() {}, remove() {} } });
const ctx = {
  console, JSON, Object, Array, String, Date, Promise, Error,
  document: { getElementById: id => els[id] || null, createElement: () => ({ classList: { add() {}, remove() {} }, style: {} }), body: { appendChild() {}, classList: { add() {}, remove() {} } } },
  currentUser: { role: 'admin' }, toast() {}, confirm: () => true,
  _knGet: async () => ({ ok: true, canEdit: true, stages: ['Tiếp nhận đơn', 'Tạo đơn POS', 'Phòng sản xuất'],
    depts: [{ key: 'sale', label: 'Sale', users: [{ username: 'a', name: 'An' }] }, { key: 'ketoan', label: 'Kế toán', users: [{ username: 'k', name: 'Oanh' }] }, { key: 'lenden', label: 'Lên đơn', users: [] }],
    flow: { stages: { 'Tiếp nhận đơn': ['sale'], 'Tạo đơn POS': [], 'Phòng sản xuất': [] }, moneyDept: 'ketoan', printDept: '', approveDepts: [] } }),
  _dpPost: async (k, v) => { posts.push([k, v]); stored = JSON.stringify(v); },
  _dpGet: async () => ({ value: stored }), _dpParse: j => (j && j.value ? JSON.parse(j.value) : null)
};
['kf-page', 'kf-dirty', 'kf-save', 'kf-warn'].forEach(mkEl);
vm.createContext(ctx); vm.runInContext(rd('js/101-kenh-flow-config.js'), ctx);
(async () => {
  await ctx.openKenhFlowConfig();
  const html = () => els['kf-page'].innerHTML;
  ok(/Luồng lên đơn/.test(html()) && /Tiếp nhận đơn/.test(html()) && /Phòng sản xuất/.test(html()), 'mở trang: hiện tiêu đề + đủ giai đoạn');
  ok(/Phòng check tiền/.test(html()) && /Phòng in đơn/.test(html()) && /Phòng duyệt yêu cầu sửa đơn/.test(html()), 'có 3 vai trò đặc biệt (check tiền / in / duyệt sửa)');
  ok(/Lên đơn[^<]*<\/b> <span[^>]*>\(0\)/.test(html()) && /chưa có người/.test(html()), 'liệt kê người từng phòng, phòng Lên đơn báo "chưa có người"');
  ok(/checked onchange="_kfToggleStage\(0,'sale'/.test(html()), 'giai đoạn 1 đang tick phòng Sale theo cấu hình');
  // không có cảnh báo khi các phòng đã chọn đều có người
  ok(ctx._kfEmptyDepts().length === 0, 'chưa chọn phòng trống người → không cảnh báo');
  ctx._kfToggleStage(1, 'lenden', true);
  ok(JSON.stringify(ctx._kfEmptyDepts()) === '["Lên đơn"]', 'tick phòng Lên đơn (0 người) → cảnh báo đúng phòng');
  ok(els['kf-dirty'].style.display === '' && els['kf-save'].disabled === false && /Lên đơn/.test(els['kf-warn'].innerHTML), 'đánh dấu chưa lưu, bật nút Lưu, cập nhật cảnh báo mà KHÔNG vẽ lại cả trang');
  ctx._kfToggleStage(1, 'ketoan', true); ctx._kfToggleStage(1, 'lenden', false);
  ctx._kfToggleStage(1, 'ketoan', true);   // tick lặp không nhân đôi
  ctx._kfSetDept('printDept', 'ketoan'); ctx._kfToggleApprove('lenden', true); ctx._kfToggleApprove('sale', true); ctx._kfToggleApprove('sale', false);
  const pl = ctx._kfPayload();
  ok(JSON.stringify(pl.stages['Tạo đơn POS']) === '{"depts":["ketoan"]}', 'payload: Tạo đơn POS = [ketoan] (không trùng, đã bỏ lenden)');
  ok(JSON.stringify(pl.stages['Tiếp nhận đơn']) === '{"depts":["sale"]}' && JSON.stringify(pl.stages['Phòng sản xuất']) === '{"depts":[]}', 'payload: đủ mọi giai đoạn, giữ cấu hình cũ');
  ok(pl.moneyDept === 'ketoan' && pl.printDept === 'ketoan' && JSON.stringify(pl.approveDepts) === '["lenden"]', 'payload: check tiền, in, duyệt đúng');
  ctx._kfSetDept('moneyDept', 'phong_da_xoa');
  ok(ctx._kfPayload().moneyDept === '', 'payload: phòng không còn tồn tại bị bỏ (không lưu key mồ côi)');
  ctx._kfSetDept('moneyDept', 'ketoan');
  await ctx._kfSave();
  ok(posts.length === 1 && posts[0][0] === 'kenhFlow', 'lưu: gửi setSetting kenhFlow');
  ok(ctx._kf.dirty === false && /đọc lại/.test(ctx._kf.ok) && !ctx._kf.err, 'lưu xong: đọc lại khớp → báo OK, hết "chưa lưu"');
  ok(ctx._kf.flow.stages['Tạo đơn POS'].length === 1 && ctx._kf.flow.stages['Tạo đơn POS'][0] === 'ketoan', 'sau lưu: trạng thái trong bộ nhớ về dạng mảng phòng');
  // đọc lại thấy khác -> báo lỗi, vẫn "chưa lưu"
  ctx._dpGet = async () => ({ value: JSON.stringify({ stages: {}, moneyDept: 'x' }) });
  ctx._kfToggleApprove('sale', true); await ctx._kfSave();
  ok(!!ctx._kf.err && ctx._kf.dirty === true, 'đọc lại thấy khác → báo lỗi, vẫn giữ trạng thái chưa lưu');
  // lỗi mạng
  ctx._dpPost = async () => { throw new Error('Quá thời gian chờ'); };
  await ctx._kfSave();
  ok(/Chưa lưu được: Quá thời gian chờ/.test(ctx._kf.err), 'lỗi mạng hiện nguyên văn');
  // không phải admin
  ctx.currentUser = { role: 'cs' }; els['kf-page'].innerHTML = 'x'; await ctx.openKenhFlowConfig();
  ok(els['kf-page'].innerHTML === 'x', 'tài khoản không phải admin: không mở được trang');
  // XSS: tên phòng
  ctx.currentUser = { role: 'admin' };
  ctx._knGet = async () => ({ ok: true, stages: ['Tiếp nhận đơn'], depts: [{ key: 'x', label: '<img src=x onerror=1>', users: [] }], flow: { stages: {}, moneyDept: '', printDept: '', approveDepts: [] } });
  await ctx.openKenhFlowConfig();
  ok(html().indexOf('<img src=x') < 0 && /&lt;img/.test(html()), 'tên phòng chứa HTML được escape');
  // GAS chưa deploy
  ctx._knGet = async () => ({ ok: false, error: 'Unknown action' });
  await ctx.openKenhFlowConfig();
  ok(/Không tải được cấu hình luồng/.test(html()) && /Unknown action/.test(html()), 'máy chủ lỗi: hiện lý do + nút thử lại');
  // nối menu + index
  const sn = rd('js/29-sidenav.js'), idx = rd('index.html');
  ok(/kenhflow:\s*\{ t:'🔀 Luồng lên đơn', f:'openKenhFlowConfig', admin:true \}/.test(sn) && /'act:taskflow','act:kenhflow'(,'act:orderflow')?(,'act:thuongsale')?(,'act:thuongprog')?\]/.test(sn), 'menu Settings có 🔀 Luồng lên đơn (chỉ admin)');
  ok(/js\/101-kenh-flow-config\.js\?v=/.test(idx) && idx.indexOf('js/101-kenh-flow-config.js') > idx.indexOf('js/35-fn-deptsettings.js') && idx.indexOf('js/101-kenh-flow-config.js') > idx.indexOf('js/100-a-kenh-board.js'), 'index.html nạp file SAU js/35 (_dp*) và js/100-a (_knGet)');
  console.log(fails ? '\n' + fails + ' TEST FAIL' : '\nALL KENH FLOW UI TESTS PASSED'); process.exit(fails ? 1 : 0);
})();

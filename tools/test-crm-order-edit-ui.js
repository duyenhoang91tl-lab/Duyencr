#!/usr/bin/env node
// Test giao diện SỬA ĐƠN CRM (js/99-m-crm-order-edit.js, bước 3/3): nút Sửa đơn theo cờ server, form thêm/bớt SP + sale, gửi đúng crmOrderEdit,
// lịch sử sửa, Đồng ý / Không đồng ý (bắt buộc lý do), Giữ / Hoàn lại, chuông nhận loại thông báo mới. Chạy: node tools/test-crm-order-edit-ui.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const gets = [], posts = [], list = { innerHTML: '' }; let getReply = null, postReply = null;
const ctx = { console, Date, JSON, Math, Number, String, Object, Array, RegExp, setTimeout, encodeURIComponent, Error, Promise,
  gsUrl: 'https://x/exec', currentUser: { role: 'admin' }, localStorage: { getItem: () => 'T' }, registerExtraTab: () => {}, uiConfirm: async () => true,
  document: { getElementById: id => id === 'cro-list' ? list : (id === 'croed-reason' ? { value: ctx.__reason || '', focus() {} } : null) },
  fetch: async (u, o) => { if (o && o.method === 'POST') { posts.push(JSON.parse(o.body)); const r = typeof postReply === 'function' ? postReply(posts[posts.length - 1]) : postReply; return { json: async () => r }; } gets.push(u); const r = typeof getReply === 'function' ? getReply(u) : getReply; return { json: async () => r }; } };
vm.createContext(ctx);
for (const f of ['js/99-d-crm-orders.js', 'js/99-m-crm-order-edit.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx);
const tick = () => new Promise(r => setTimeout(r, 5));
const O = { orderId: 'CRM-1', status: 'Mới', phone: '0943028399', custName: 'An', saleName: 'Hoa', careName: '', marketer: '', shipFee: 0, surcharge: 0, orderDiscount: 0, paid: 0, total: 200000, due: 200000, createdAt: 1, items: [{ code: 'A', name: 'SP A', qty: 2, price: 100000 }] };
const E = (id, st, extra) => Object.assign({ editId: id, orderId: 'CRM-1', createdAt: 1700000000000, byUser: 'lead1', byName: 'Lead1', summary: 'Thêm SP: SP B ×1', note: '', status: st, responses: [], decidedBy: '', decideNote: '', earnBefore: 2, earnAfter: 2, canRespond: false, canDecide: false, myResponse: null }, extra || {});
ctx._cro.data = { total: 1, orders: [Object.assign({}, O)] }; ctx._cro.sel = 'CRM-1';
(async () => {
  // 1) mở đơn → tự tải lịch sử sửa (GET crmOrderEdits) rồi mới hiện nút theo cờ canEdit của SERVER
  getReply = { ok: true, orderId: 'CRM-1', canEdit: false, edits: [] };
  ctx._croRenderList(); await tick();
  ok(gets.length === 1 && /action=crmOrderEdits&orderId=CRM-1&token=T/.test(gets[0]), 'mở đơn → gọi crmOrderEdits đúng đơn + token');
  ok(/Sửa đơn &amp; lịch sử sửa/.test(list.innerHTML) && !/✏️ Sửa đơn<\/button>/.test(list.innerHTML) && /chưa có lần sửa nào/.test(list.innerHTML), 'canEdit=false → KHÔNG có nút Sửa đơn; báo chưa có lần sửa');
  ctx._croRender = ctx._croRender; ctx._croRenderList(); await tick(); ok(gets.length === 1, 'vẽ lại không tải lại (không lặp vô hạn)');
  // 2) canEdit=true → có nút; mở form: đủ SP + sale
  ctx._croEd.edits['CRM-1'] = { loading: false, data: { ok: true, canEdit: true, edits: [] }, err: '', tried: true }; ctx._croRenderList();
  ok(/✏️ Sửa đơn<\/button>/.test(list.innerHTML), 'canEdit=true → có nút Sửa đơn');
  ctx._croEdOpen('CRM-1');
  ok(/value="SP A"/.test(list.innerHTML) && /value="Hoa"/.test(list.innerHTML) && /Thêm sản phẩm/.test(list.innerHTML) && /thêm\/bớt sale/.test(list.innerHTML) && /Không đổi được SĐT/.test(list.innerHTML), 'form: SP hiện có, sale hiện có, thêm SP, gợi ý thêm/bớt sale');
  // 3) kiểm tra trước khi gửi: không gửi nếu thiếu SP/SL
  ctx._croEdDelItem(0); posts.length = 0; await ctx._croEdSubmit(); ok(posts.length === 0 && /ít nhất 1 sản phẩm/.test(ctx._croEd.msg['CRM-1']), 'xoá hết SP → chặn, không gửi');
  ctx._croEdAddItem(); ctx._croEdItem(0, 'name', 'SP B'); ctx._croEdItem(0, 'qty', '0'); await ctx._croEdSubmit(); ok(posts.length === 0 && /số lượng/.test(ctx._croEd.msg['CRM-1']), 'SL 0 → chặn, không gửi');
  // 4) thêm SP + thêm sale → gửi đúng, cập nhật đơn trong danh sách, báo số người, tải lại lịch sử
  ctx._croEdOpen('CRM-1'); ctx._croEdAddItem(); ctx._croEdItem(1, 'name', 'SP B'); ctx._croEdItem(1, 'qty', '1'); ctx._croEdItem(1, 'price', '50.000'); ctx._croEdSet('saleName', 'Hoa, Lan'); ctx._croEdSet('reason', 'Khách thêm B'); ctx._croEdSetNum('shipFee', '30000');
  postReply = { ok: true, unchanged: false, order: Object.assign({}, O, { total: 280000, saleName: 'Hoa, Lan', items: [{ code: 'A', name: 'SP A', qty: 2, price: 100000 }, { name: 'SP B', qty: 1, price: 50000 }] }), notified: 2, edit: { editId: 'ed1' } };
  getReply = { ok: true, canEdit: true, edits: [E('ed1', 'applied', { summary: 'Thêm SP: SP B ×1 · Sale: Hoa → Hoa, Lan' })] };
  const g0 = gets.length; await ctx._croEdSubmit(); await tick();
  const p = posts[posts.length - 1];
  ok(p.action === 'crmOrderEdit' && p.token === 'T' && p.orderId === 'CRM-1' && p.note === 'Khách thêm B' && p.order.saleName === 'Hoa, Lan' && p.order.items.length === 2 && p.order.items[1].name === 'SP B' && p.order.items[1].price === 50000 && p.order.shipFee === 30000 && p.order.discType === 'amt', 'gửi đúng crmOrderEdit: 2 SP, sale mới, ship 30.000, lý do: ' + JSON.stringify(p).slice(0, 160));
  ok(p.order.items[0].code === 'A', 'SP cũ giữ nguyên mã kho (để trừ kho đúng)');
  ok(ctx._cro.data.orders[0].total === 280000 && ctx._cro.data.orders[0].saleName === 'Hoa, Lan' && ctx._croEd.form === null && /báo 2 người liên quan/.test(ctx._croEd.msg['CRM-1']), 'đơn trong danh sách cập nhật, form đóng, báo 2 người');
  ok(gets.length === g0 + 1 && /Thêm SP: SP B ×1 · Sale: Hoa → Hoa, Lan/.test(list.innerHTML) && /Đã áp dụng/.test(list.innerHTML), 'tải lại lịch sử và hiện lần sửa vừa rồi');
  // 5) lỗi server hiện nguyên văn, form giữ nguyên, hết bận
  ctx._croEdOpen('CRM-1'); postReply = { ok: false, error: 'Chi admin, truong phong hoac truong nhom moi duoc sua don.' }; await ctx._croEdSubmit();
  ok(/Chi admin, truong phong/.test(list.innerHTML) && ctx._croEd.form && !ctx._croEd.busy, 'server từ chối → hiện lỗi, giữ form, hết bận');
  postReply = { ok: true, unchanged: true, order: O }; await ctx._croEdSubmit(); ok(/Không có thay đổi/.test(list.innerHTML), 'không đổi gì → báo không có thay đổi');
  ctx._croEdCancel();
  // 6) lịch sử: nút theo cờ server; banner khi chờ phản hồi/quyết; escape
  const setEdits = edits => { ctx._croEd.edits['CRM-1'] = { loading: false, data: { ok: true, canEdit: false, edits }, err: '', tried: true }; ctx._croEd.resp = null; ctx._croRenderList(); };
  setEdits([E('e1', 'applied', { canRespond: true, summary: '<img src=x onerror=1> Thêm SP' })]);
  ok(/Đồng ý/.test(list.innerHTML) && /Không đồng ý/.test(list.innerHTML) && !/Giữ thay đổi/.test(list.innerHTML) && /chờ <b>bạn<\/b>/.test(list.innerHTML), 'người liên quan: có Đồng ý/Không đồng ý + banner chờ bạn, KHÔNG có nút quyết');
  ok(!/<img src=x/.test(list.innerHTML) && /&lt;img/.test(list.innerHTML), 'nội dung tóm tắt được escape (không chèn HTML)');
  setEdits([E('e2', 'disputed', { canDecide: true, responses: [{ user: 'hoa', name: 'Hoa', decision: 'disagree', note: 'Lan không thuộc đơn' }] })]);
  ok(/Giữ thay đổi/.test(list.innerHTML) && /Hoàn lại/.test(list.innerHTML) && !/👍 Đồng ý<\/button>/.test(list.innerHTML) && /Hoa không đồng ý: Lan không thuộc đơn/.test(list.innerHTML) && /chờ cấp trên quyết/.test(list.innerHTML), 'cấp trên: có Giữ/Hoàn lại, thấy lý do phản đối, trạng thái chờ quyết');
  setEdits([E('e3', 'applied')]); ok(!/<button class="btn sm " data-e/.test(list.innerHTML) && !/chờ <b>bạn/.test(list.innerHTML), 'không có quyền → không có nút, không banner');
  setEdits([E('e4', 'upheld', { decidedBy: 'boss', decideNote: 'ok' }), E('e5', 'reverted', { decidedBy: 'boss', decideNote: 'sai' })]);
  ok(/Cấp trên giữ thay đổi/.test(list.innerHTML) && /Đã hoàn lại/.test(list.innerHTML) && /boss quyết: sai/.test(list.innerHTML), 'đã quyết: hiện kết quả + người quyết + lý do');
  // 7) Đồng ý: gửi ngay không cần lý do; Không đồng ý: BẮT BUỘC lý do
  setEdits([E('e1', 'applied', { canRespond: true })]); postReply = { ok: true, edit: E('e1', 'applied') }; getReply = { ok: true, canEdit: false, edits: [E('e1', 'applied', { canRespond: true, myResponse: { decision: 'agree' } })] };
  posts.length = 0; await ctx._croEdAct('e1', 'CRM-1', 'crmOrderEditRespond', 'agree', ''); await tick();
  ok(posts[0].action === 'crmOrderEditRespond' && posts[0].editId === 'e1' && posts[0].decision === 'agree' && /đồng ý/.test(ctx._croEd.msg['CRM-1']), 'Đồng ý gửi đúng, không cần lý do');
  setEdits([E('e1', 'applied', { canRespond: true })]); ctx._croEdAsk('e1', 'disagree', 'CRM-1'); ok(/Lý do KHÔNG đồng ý \(bắt buộc\)/.test(list.innerHTML), 'bấm Không đồng ý → hiện ô lý do bắt buộc');
  posts.length = 0; ctx.__reason = '  '; ctx._croEdSubmitReason(); await tick(); ok(posts.length === 0 && /Phải ghi lý do/.test(ctx._croEd.msg['CRM-1']), 'lý do trống → không gửi');
  ctx.__reason = 'Lan không thuộc đơn'; postReply = { ok: true, edit: E('e1', 'disputed') }; ctx._croEdSubmitReason(); await tick(); await tick();
  ok(posts[0].action === 'crmOrderEditRespond' && posts[0].decision === 'disagree' && posts[0].note === 'Lan không thuộc đơn' && /đã báo cấp trên/.test(ctx._croEd.msg['CRM-1']) && ctx._croEd.resp === null, 'Không đồng ý gửi kèm lý do, báo đã chuyển cấp trên');
  // 8) cấp trên: Giữ không cần lý do; Hoàn lại bắt buộc lý do và cập nhật đơn
  setEdits([E('e2', 'disputed', { canDecide: true })]); postReply = { ok: true, status: 'upheld', edit: E('e2', 'upheld') }; posts.length = 0; await ctx._croEdAct('e2', 'CRM-1', 'crmOrderEditDecide', 'keep', ''); await tick();
  ok(posts[0].action === 'crmOrderEditDecide' && posts[0].decision === 'keep' && /Đã giữ thay đổi/.test(ctx._croEd.msg['CRM-1']), 'Giữ thay đổi gửi đúng');
  setEdits([E('e2', 'disputed', { canDecide: true })]); ctx._croEdAsk('e2', 'revert', 'CRM-1'); ok(/Lý do HOÀN LẠI thay đổi/.test(list.innerHTML), 'bấm Hoàn lại → ô lý do bắt buộc');
  ctx.__reason = 'Lan không làm đơn này'; postReply = { ok: true, status: 'reverted', order: Object.assign({}, O, { total: 200000, saleName: 'Hoa' }), edit: E('e2', 'reverted') }; ctx._croEdSubmitReason(); await tick(); await tick();
  ok(posts[posts.length - 1].decision === 'revert' && posts[posts.length - 1].note === 'Lan không làm đơn này' && ctx._cro.data.orders[0].total === 200000 && ctx._cro.data.orders[0].saleName === 'Hoa' && /Đã hoàn lại đơn/.test(ctx._croEd.msg['CRM-1']), 'Hoàn lại gửi kèm lý do + đơn trong danh sách về như trước');
  postReply = { ok: false, error: 'Chi cap cao hon nguoi sua moi quyet duoc.' }; await ctx._croEdAct('e2', 'CRM-1', 'crmOrderEditDecide', 'keep', ''); ok(/Chi cap cao hon/.test(list.innerHTML) && !ctx._croEd.busy, 'server từ chối quyết → hiện lỗi, hết bận');
  // 9) lỗi mạng khi tải lịch sử → báo + nút Thử lại (không kẹt)
  ctx._croEd.edits['CRM-1'] = { loading: false, data: null, err: '', tried: false }; getReply = () => { throw new Error('mat mang'); }; ctx._croRenderList(); await tick(); await tick();
  ok(/Không tải được lịch sử sửa: mat mang/.test(list.innerHTML) && /Thử lại/.test(list.innerHTML), 'lỗi mạng khi tải lịch sử → báo + nút Thử lại');
  // 10) chuông 🔔 nhận 4 loại thông báo mới (câu hoàn chỉnh, biểu tượng riêng) và mở đúng đơn qua refType crmorder
  const nt = fs.readFileSync(path.join(__dirname, '..', 'js/39-fn-notify.js'), 'utf8');
  ok(/k\.indexOf\('crmorder'\) === 0/.test(nt) && ['crmorder_edit', 'crmorder_dispute', 'crmorder_decide', 'crmorder_status'].every(k => nt.indexOf(k + ":'") > 0) && /refType === 'crmorder'/.test(nt) && /croOpen\(\{ orderId: it\.refId/.test(nt), 'chuông: nhận 4 loại crmorder_*, có biểu tượng, bấm mở đúng đơn');
  // 11) script có trong index.html, nạp SAU js/99-d-crm-orders.js
  const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), a = idx.indexOf('js/99-d-crm-orders.js'), b = idx.indexOf('js/99-m-crm-order-edit.js');
  ok(a > 0 && b > a, 'index.html nạp js/99-m-crm-order-edit.js sau js/99-d-crm-orders.js');
  console.log('ALL PASS');
})().catch(e => { console.error('ERR', e); process.exit(1); });

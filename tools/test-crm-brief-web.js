#!/usr/bin/env node
// Test web ĐƠN MẪU (js/99-j-crm-brief.js): payload, kiểm lỗi sớm, cảnh báo mềm, danh sách (nút theo trạng thái/quyền), luồng lưu nháp → chuyển tiếp → hủy.
// Chạy: node tools/test-crm-brief-web.js -> "ALL CRM BRIEF WEB TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const els = {}; let posts = [], reply = null, gets = [], getReply = null, tabs = {}, promptAns = 'khách đổi ý';
const w = { gsUrl: 'https://gs/exec', localStorage: { getItem: () => 'TOK' }, registerExtraTab: (id, t, fn) => { tabs[id] = fn; }, prompt: () => promptAns, scrollTo() {},
  document: { getElementById: id => id === 'xt-wrap-donmau' ? (els[id] = els[id] || { innerHTML: '' }) : (els[id] || null) },
  fetch: async (u, o) => { if (o && o.method === 'POST') { posts.push(JSON.parse(o.body)); return { json: async () => (typeof reply === 'function' ? reply(posts[posts.length - 1]) : reply) }; } gets.push(u); return { json: async () => getReply }; },
  Math, Date, Number, String, Object, JSON, isFinite, setTimeout, console, encodeURIComponent, Array };
w.window = w; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js/99-j-crm-brief.js'), 'utf8'), w);
const run = c => vm.runInContext(c, w);
const F = Object.assign(run('_dmBlank()'), { custName: 'Lê Thu', phone: '0943 028 399', address: '12 Lê Lợi', productInfo: 'Vòng tay 10k size 15', classification: 'Cọc trước', deposit: '5.000.000', totalNoShip: '14.500.000', shipFee: '40.000', att: { persuasion: '', handsize: 'https://x/h.jpg', product: ' https://x/p.jpg ' } });
// 1) payload
let p = w._dmPayload(F);
ok(p.phone === '0943028399' && p.totalNoShip === '14.500.000' && p.attachments.length === 2 && p.attachments[1].url === 'https://x/p.jpg' && p.attachments[0].kind === 'handsize', 'payload: SĐT sạch, tệp rỗng bỏ, link cắt khoảng trắng');
// 2) kiểm lỗi sớm
ok(w._dmValidate(F, true) === '' && w._dmValidate(Object.assign({}, F, { phone: '12' }), false) !== '', 'đủ → không lỗi; SĐT ngắn → lỗi');
ok(/địa chỉ/.test(w._dmValidate(Object.assign({}, F, { address: '' }), true)) && w._dmValidate(Object.assign({}, F, { address: '' }), false) === '', 'nháp không cần địa chỉ, chuyển tiếp thì cần');
ok(/Cọc trước/.test(w._dmValidate(Object.assign({}, F, { deposit: '' }), true)) && /Chọn phân loại/.test(w._dmValidate(Object.assign({}, F, { classification: '' }), true)), 'cọc trước phải có cọc; phải chọn phân loại');
ok(/KHÔNG gồm ship/.test(w._dmValidate(Object.assign({}, F, { totalNoShip: '' }), true)), 'thiếu tổng giá trị đơn bị chặn');
// 3) cảnh báo mềm
ok(w._dmWarn(F).length === 0, 'cọc 5tr / đơn 14,5tr → không cảnh báo');
ok(/lớn hơn/.test(w._dmWarn(Object.assign({}, F, { deposit: '15.000.000' }))[0]), 'CK 15tr > 14,54tr → cảnh báo thừa');
ok(/Thanh toán toàn bộ/.test(w._dmWarn(Object.assign({}, F, { classification: 'Thanh toán toàn bộ' }))[0]), 'toàn bộ mà CK chưa đủ → nhắc');
ok(w._dmNum('14.500.000') === 14500000 && w._dmNum('') === 0 && w._dmNum('abc') === 0, 'đọc số kiểu Việt');
// 4) danh sách: nút theo trạng thái
const B = (id, st, extra) => Object.assign({ briefId: id, status: st, custName: 'A <b>', phone: '0900000001', saleName: 'Hoa', createdAt: 1764500000000, classification: 'Cọc trước', totalNoShip: 14500000, deposit: 5000000, productInfo: 'sp', attachments: [{ kind: 'product', url: 'u' }] }, extra);
let h = w._dmListHtml([B('DM1', 'Nháp'), B('DM2', 'Chờ lên đơn'), B('DM3', 'Đã lên đơn', { orderId: 'DH1' }), B('DM4', 'Hủy', { statusNote: 'sai' })], false);
ok(h.includes("_dmEdit('DM1')") && h.includes("_dmForward('DM1')") && !h.includes("_dmEdit('DM2')") && h.includes("_dmCancel('DM2')") && !h.includes("_dmCancel('DM3')") && !h.includes("_dmCancel('DM4')"), 'nút Sửa/Chuyển tiếp chỉ ở Nháp; Hủy ở Nháp + Chờ lên đơn');
ok(!h.includes('Lên đơn chuẩn') && h.includes('→ DH1') && h.includes('Lý do hủy: sai') && h.includes('A &lt;b&gt;'), 'người thường không có nút Lên đơn chuẩn; hiện mã đơn + lý do hủy; chống chèn HTML');
w._dmOpenOrder = () => {}; h = w._dmListHtml([B('DM2', 'Chờ lên đơn'), B('DM1', 'Nháp')], true);
ok(h.includes("_dmOpenOrder('DM2')") && !h.includes("_dmOpenOrder('DM1')"), 'bộ phận lên đơn: nút Lên đơn chuẩn chỉ ở đơn Chờ lên đơn');
ok(w._dmListHtml([], false).includes('Chưa có đơn mẫu'), 'danh sách rỗng');
(async () => {
  // 5) mở tab → tải danh sách
  getReply = { ok: true, entry: true, briefs: [B('DM9', 'Chờ lên đơn')] }; tabs.donmau(); await new Promise(r => setTimeout(r, 5));
  ok(/action=crmBriefs/.test(gets[0]) && /token=TOK/.test(gets[0]) && els['xt-wrap-donmau'].innerHTML.includes('DM9') && run('_dm.entry') === true, 'mở tab: gọi crmBriefs kèm token, hiện danh sách, nhận cờ bộ phận lên đơn');
  // 6) lưu nháp / chuyển tiếp
  run('_dm.f = ' + JSON.stringify(F)); reply = { ok: true, brief: B('DM10', 'Nháp'), notified: 0 };
  await run('_dmSave(false)'); ok(posts[0].action === 'crmBriefSave' && posts[0].token === 'TOK' && posts[0].forward === false && posts[0].brief.phone === '0943028399' && /^dm/.test(posts[0].refKey) && run('_dm.editId') === 'DM10', 'lưu nháp: đúng action/token/refKey, nhớ mã đơn mẫu để sửa tiếp');
  reply = { ok: true, brief: B('DM10', 'Chờ lên đơn'), notified: 2 }; await run('_dmSave(true)');
  ok(posts[1].briefId === 'DM10' && posts[1].forward === true && !posts[1].refKey === false && /đã báo 2 người/.test(run('_dm.msg')) && run('_dm.editId') === '' && run('_dm.f.custName') === '', 'chuyển tiếp: sửa đúng đơn nháp, báo 2 người, form về trống');
  const n0 = posts.length; run('_dm.f = ' + JSON.stringify(Object.assign({}, F, { address: '' }))); await run('_dmSave(true)'); ok(posts.length === n0 && /địa chỉ/.test(run('_dm.msg')), 'thiếu địa chỉ khi chuyển tiếp → không gọi server');
  run('_dm.f = ' + JSON.stringify(F)); reply = { ok: false, error: 'loi tam' }; run('_dm.editId = ""; _dm.refKey = ""'); await run('_dmSave(false)'); const rk = run('_dm.refKey'); await run('_dmSave(false)');
  ok(posts[posts.length - 1].refKey === rk && /loi tam/.test(run('_dm.msg')), 'lỗi server: giữ refKey để thử lại không tạo trùng');
  // 7) hủy cần lý do
  reply = { ok: true, brief: B('DM9', 'Hủy') }; getReply = { ok: true, entry: false, briefs: [] }; promptAns = ' '; let n1 = posts.length; await run('_dmCancel("DM9")'); ok(posts.length === n1, 'không nhập lý do → không gọi server');
  promptAns = 'khách đổi ý'; await run('_dmCancel("DM9")'); ok(posts[posts.length - 1].action === 'crmBriefStatus' && posts[posts.length - 1].status === 'Hủy' && posts[posts.length - 1].note === 'khách đổi ý', 'hủy gửi đúng lý do');
  // 8) sửa nháp nạp lại form
  run('_dm.list = ' + JSON.stringify([B('DM7', 'Nháp', { custName: 'Lan', address: 'HN', totalNoShip: 9000000, attachments: [{ kind: 'handsize', url: 'h1' }] })])); run('_dmEdit("DM7")');
  ok(run('_dm.editId') === 'DM7' && run('_dm.f.custName') === 'Lan' && run('_dm.f.totalNoShip') === '9000000' && run('_dm.f.att.handsize') === 'h1', 'Sửa nạp lại đủ dữ liệu vào form');
  run('_dm.list = ' + JSON.stringify([B('DM8', 'Chờ lên đơn')])); run('_dm.editId = ""'); run('_dmEdit("DM8")'); ok(run('_dm.editId') === '', 'đơn đã chuyển tiếp không sửa được');
  console.log('ALL CRM BRIEF WEB TESTS PASSED');
})();

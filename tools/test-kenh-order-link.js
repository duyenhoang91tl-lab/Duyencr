#!/usr/bin/env node
// Test B5 (27/11): LÊN ĐƠN CRM CHI TIẾT TỪ ĐƠN KÊNH — crmOrderSave {kenhId}: ai được lập, liên kết hai chiều, chặn lập trùng, chuông, lỗi liên kết không làm hỏng đơn. SERVER THẬT trên sheet giả.
// Chạy: node tools/test-kenh-order-link.js -> "ALL KENH ORDER LINK TESTS PASSED"
const { makeServer } = require('./kenh-test-world');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const users = [{ username: 'hoa', name: 'Hoa', role: 'sale' }, { username: 'sep', name: 'Sếp', role: 'admin' }, { username: 'ld1', name: 'Lan Lên Đơn', role: 'cs' }, { username: 'nam', name: 'Nam', role: 'sale' }];
const sv = makeServer(users), as = u => { sv.S.user = users.find(x => x.username === u); };
const settings = { deptList: JSON.stringify([{ key: 'lenden', label: 'Lên đơn' }]), saleDepts: JSON.stringify({ 'Lan Lên Đơn': 'lenden' }), kenhFlow: JSON.stringify({ stages: { 'Tạo đơn POS': { depts: ['lenden'] } } }) };
sv.ctx.getSetting_ = k => (settings[k] === undefined ? '' : settings[k]);
const base = { phone: '0943028399', custName: 'Lan', kenh: 'Page HT3', saleName: 'Hoa', product: 'Vòng', phanLoai: 'Cọc trước', total: 2250000, deposit: 500000 };
const kenhOrder = id => sv.get('kenhOrder', { id });
const notif = () => (sv.sheets['Notifications'] ? sv.sheets['Notifications'].rows.slice(1).map(r => ({ to: r[1], kind: r[3], text: r[7] })) : []);
const crmBody = (ref, kenhId, extra) => Object.assign({ token: 't', refKey: ref, kenhId, order: { phone: '0943028399', custName: 'Lan', saleName: 'Hoa', source: 'Page HT3', items: [{ code: 'V1', name: 'Vòng bạc', qty: 1, price: 2250000 }], paid: 500000 } }, extra || {});
const save = (ref, kenhId, extra) => JSON.parse(sv.ctx.crmOrderDoPost_('crmOrderSave', crmBody(ref, kenhId, extra)).getContent());
const sysText = id => kenhOrder(id).comments.filter(c => c.kind === 'sys').map(c => c.text).join(' | ');
as('hoa'); const id = sv.post('kenhSave', { refKey: 'k1', order: base }).order.id;
// 1) giai đoạn đầu: sale KHÔNG lập đơn CRM từ đơn kênh; admin thì được (canMakeOrder phản ánh đúng)
ok(kenhOrder(id).canMakeOrder === false, 'giai đoạn đầu: sale không có canMakeOrder');
let r = save('c1', id); ok(r.ok === false && r.code === 'FORBIDDEN' && /Chuyen tiep/.test(r.error), 'sale lập đơn CRM khi đơn kênh còn ở giai đoạn đầu: bị từ chối, hướng dẫn bấm Chuyển tiếp');
as('sep'); ok(kenhOrder(id).canMakeOrder === true, 'admin luôn có canMakeOrder'); as('hoa');
// 2) chuyển tiếp → phòng Lên đơn được lập; sale, người ngoài thì không
sv.post('kenhAdvance', { id });
as('hoa'); ok(kenhOrder(id).canMakeOrder === false && save('c2', id).code === 'FORBIDDEN', 'sau khi chuyển tiếp: sale không lập được (không thuộc phòng Lên đơn)');
as('nam'); ok(save('c3', id).ok === false, 'người ngoài (không xem được đơn kênh): bị từ chối');
as('ld1'); ok(kenhOrder(id).canMakeOrder === true, 'ld1 (phòng Lên đơn) có canMakeOrder');
r = save('c4', 'khongco'); ok(r.ok === false && /Khong tim thay/.test(r.error), 'kenhId không tồn tại: báo lỗi, không tạo đơn CRM');
const n0 = notif().length;
r = save('c5', id);
ok(r.ok === true && r.order.kenhId === id && r.kenhLinked === true && r.order.orderId, 'ld1 lập đơn CRM từ đơn kênh: ok, đơn CRM ghi kenhId, kenhLinked=true');
const ko = kenhOrder(id).order;
ok(ko.crmOrderId === r.order.orderId, 'đơn kênh ghi lại crmOrderId (liên kết hai chiều)');
ok(new RegExp('đã lên đơn CRM ' + r.order.orderId).test(sysText(id)), 'nhật ký đơn kênh có dòng "đã lên đơn CRM …"');
const nn = notif().slice(n0).filter(x => /đã lên đơn CRM/.test(x.text)).map(x => x.to);
ok(nn.indexOf('hoa') >= 0 && nn.indexOf('ld1') < 0, 'chuông báo sale (hoa), không báo chính người lập');
// 3) chống lập trùng
r = save('c6', id); ok(r.ok === false && r.code === 'EXISTS' && /da co don CRM/.test(r.error), 'lập đơn CRM thứ 2 cho cùng đơn kênh: bị chặn');
const dup = save('c5', id); ok(dup.ok === true && dup.duplicate === true && dup.order.orderId === ko.crmOrderId, 'bấm Lưu lại cùng refKey: trả đơn cũ, không lập mới');
// 4) hủy đơn CRM rồi lập lại được
const st = JSON.parse(sv.ctx.crmOrderDoPost_('crmOrderStatus', { token: 't', orderId: ko.crmOrderId, status: 'Hủy', note: 'sai SP' }).getContent());
ok(st.ok === true, 'hủy đơn CRM (chuẩn bị lập lại)');
r = save('c7', id); ok(r.ok === true && kenhOrder(id).order.crmOrderId === r.order.orderId && r.order.orderId !== ko.crmOrderId, 'đơn CRM cũ đã Hủy: lập lại được, đơn kênh trỏ sang đơn mới');
// 5) đơn CRM thường (không kenhId) không đổi
r = save('c8', ''); ok(r.ok === true && !r.order.kenhId && r.kenhLinked === false, 'đơn CRM thường không kenhId: không bị ảnh hưởng');
// 6) lỗi liên kết không làm hỏng đơn đã ghi
as('hoa'); const id2 = sv.post('kenhSave', { refKey: 'k2', order: base }).order.id; as('sep');
const real = sv.ctx._kenhLinkAfter_; sv.ctx._kenhLinkAfter_ = () => { throw new Error('boom'); };
r = save('c9', id2); sv.ctx._kenhLinkAfter_ = real;
ok(r.ok === true && r.kenhLinked === false && /boom/.test(r.kenhLinkError) && r.order.orderId, 'lỗi khi ghi liên kết: đơn CRM VẪN lưu, báo kenhLinkError');
console.log('\nALL KENH ORDER LINK TESTS PASSED');

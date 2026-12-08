#!/usr/bin/env node
// Test B4 (27/11): nút "Chuyển tiếp" — ai được bấm, tự giao việc + chuông cho phòng của giai đoạn kế tiếp, đóng việc cũ; kenhMove dùng chung. SERVER THẬT trên sheet giả.
// Chạy: node tools/test-kenh-advance.js -> "ALL KENH ADVANCE TESTS PASSED"
const { makeServer } = require('./kenh-test-world');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const users = [{ username: 'hoa', name: 'Hoa', role: 'sale' }, { username: 'sep', name: 'Sếp', role: 'admin' }, { username: 'ld1', name: 'Lan Lên Đơn', role: 'cs' }, { username: 'ld2', name: 'Lê Lên Đơn', role: 'cs' },
  { username: 'sx1', name: 'Sản Xuất An', role: 'cs' }, { username: 'kho1', name: 'Kho Bình', role: 'cs' }, { username: 'nam', name: 'Nam', role: 'sale' }, { username: 'ktoan', name: 'Kế Toán', role: 'cs' }];
const sv = makeServer(users), as = u => { sv.S.user = users.find(x => x.username === u); };
const settings = {
  deptList: JSON.stringify([{ key: 'lenden', label: 'Lên đơn' }, { key: 'sanxuat', label: 'Phòng sản xuất' }, { key: 'kho', label: 'Kho' }, { key: 'trong', label: 'Phòng trống' }, { key: 'ketoan', label: 'Kế toán' }]),
  saleDepts: JSON.stringify({ 'Lan Lên Đơn': 'lenden', 'Lê Lên Đơn': 'lenden', 'Sản Xuất An': 'sanxuat', 'Kho Bình': 'kho', 'Kế Toán': 'ketoan' }),
  kenhFlow: JSON.stringify({ stages: { 'Tạo đơn POS': { depts: ['lenden'] }, 'Phân loại đơn': { depts: ['lenden'] }, 'Phòng sản xuất': { depts: ['sanxuat'] }, 'Kho thành phẩm': { depts: [] }, 'Đóng hàng': { depts: ['kho'] } }, moneyDept: 'ketoan' }) };
sv.ctx.getSetting_ = k => (settings[k] === undefined ? '' : settings[k]);
const base = { phone: '0943028399', custName: 'Lan', kenh: 'Page HT3', saleName: 'Hoa', product: 'Vòng', phanLoai: 'Cọc trước', total: 2250000, deposit: 500000 };
const mk = ref => { as('hoa'); return sv.post('kenhSave', { refKey: ref, order: base }).order.id; };
const ord = id => sv.get('kenhOrder', { id });
const notif = () => (sv.sheets['Notifications'] ? sv.sheets['Notifications'].rows.slice(1).map(r => ({ to: r[1], kind: r[3], text: r[7] })) : []);
const stageTasks = (id, st) => ord(id).tasks.filter(t => t.kind === 'stage' && (st === undefined || t.status === st));
const sysText = id => ord(id).comments.filter(c => c.kind === 'sys').map(c => c.text).join(' | ');
const id = mk('a1');
// 1) đơn mới: bước kế = Tạo đơn POS; sale (người tạo) được chuyển tiếp ở giai đoạn đầu; người ngoài không xem được
as('hoa'); let o = ord(id);
ok(o.ok && o.nextStage === 'Tạo đơn POS' && o.canAdvance === true, 'giai đoạn đầu: sale (người tạo) có nextStage + canAdvance');
as('nam'); ok(sv.post('kenhAdvance', { id }).ok === false && ord(id).ok === false, 'sale khác không xem/không chuyển tiếp được');
// 2) sale chuyển tiếp -> việc + chuông cho phòng Lên đơn
as('hoa'); let r = sv.post('kenhAdvance', { id, note: 'đủ thông tin' });
ok(r.ok && r.from === 'Tiếp nhận đơn' && r.to === 'Tạo đơn POS' && r.tasksCreated === 1 && r.order.stage === 'Tạo đơn POS', 'sale bấm chuyển tiếp → sang Tạo đơn POS');
let st = stageTasks(id, 'open');
ok(st.length === 1 && st[0].title === 'Tiếp nhận: Tạo đơn POS' && st[0].assignee === 'ld1,ld2' && st[0].dept === 'Lên đơn', 'tự giao 1 việc "Tiếp nhận: Tạo đơn POS" cho CẢ phòng Lên đơn');
ok(notif().filter(n => n.kind === 'kenh_task' && /cần bạn tiếp nhận/.test(n.text)).map(n => n.to).sort().join() === 'ld1,ld2', 'chuông báo đúng 2 người phòng Lên đơn');
ok(/chuyển tiếp: Tiếp nhận đơn → Tạo đơn POS — đủ thông tin/.test(sysText(id)), 'nhật ký ghi "chuyển tiếp"');
// 3) sale hết quyền ở giai đoạn có cấu hình phòng (không thuộc phòng) nhưng vẫn thấy đơn
as('hoa'); o = ord(id); ok(o.ok && o.canAdvance === false && o.nextStage === 'Phân loại đơn', 'sau chuyển tiếp: sale vẫn thấy đơn, KHÔNG còn nút chuyển tiếp (không thuộc phòng Lên đơn)');
r = sv.post('kenhAdvance', { id }); ok(r.ok === false && r.code === 'FORBIDDEN', 'sale bấm chuyển tiếp ở giai đoạn của phòng khác: bị từ chối');
as('nam'); ok(ord(id).ok === false, 'người ngoài vẫn không xem được');
// 4) người trong phòng Lên đơn chuyển tiếp: đóng việc cũ, giao việc mới, báo đồng nghiệp (không báo chính mình)
as('ld1'); ok(ord(id).canAdvance === true, 'ld1 (người nhận việc) có nút chuyển tiếp');
const n0 = notif().length; r = sv.post('kenhAdvance', { id });
ok(r.ok && r.to === 'Phân loại đơn', 'ld1 chuyển tiếp → Phân loại đơn');
ok(stageTasks(id, 'done').length === 1 && stageTasks(id, 'done')[0].doneBy === 'ld1' && stageTasks(id, 'open').length === 1 && stageTasks(id, 'open')[0].title === 'Tiếp nhận: Phân loại đơn', 'việc giai đoạn cũ tự đóng (doneBy=ld1), chỉ còn 1 việc mở của giai đoạn mới');
const nn = notif().slice(n0).filter(n => /cần bạn tiếp nhận/.test(n.text)).map(n => n.to); ok(nn.join() === 'ld2', 'báo đồng nghiệp ld2, không báo chính người bấm');
// 5) thành viên phòng (chưa là người nhận) cũng chuyển tiếp được; người phòng khác thì không
as('sx1'); ok(ord(id).ok === false, 'người phòng Sản xuất chưa liên quan: không xem được đơn');
as('ld2'); r = sv.post('kenhAdvance', { id }); ok(r.ok && r.to === 'Phòng sản xuất', 'ld2 chuyển tiếp → Phòng sản xuất');
// 6) giai đoạn Phòng sản xuất: người phòng SX nhận việc, chuyển tiếp sang Kho thành phẩm (không cấu hình phòng → không tạo việc mới)
as('sx1'); ok(ord(id).ok && ord(id).canAdvance === true, 'sx1 nhận việc → xem được + có nút chuyển tiếp');
r = sv.post('kenhAdvance', { id }); ok(r.ok && r.to === 'Kho thành phẩm' && r.tasksCreated === 0 && stageTasks(id, 'open').length === 0, 'sx1 chuyển → Kho thành phẩm (chưa cấu hình phòng): không tạo việc, việc cũ đóng');
ok(ord(id).canAdvance === false, 'sx1 hết việc → hết nút ở giai đoạn không cấu hình phòng (chỉ người sửa được đơn mới chuyển)');
as('hoa'); ok(ord(id).canAdvance === true, 'giai đoạn không cấu hình phòng: sale (người sửa được đơn) chuyển tiếp được');
r = sv.post('kenhAdvance', { id }); ok(r.ok && r.to === 'Đóng hàng' && stageTasks(id, 'open')[0].assignee === 'kho1', 'sale chuyển → Đóng hàng, giao việc phòng Kho');
// 7) cuối luồng
as('kho1'); r = sv.post('kenhAdvance', { id }); ok(r.ok && r.to === 'Chờ chuyển hàng' && r.tasksCreated === 0 && stageTasks(id, 'open').length === 0, 'kho1 chuyển → Chờ chuyển hàng (V2): đóng việc, không giao việc mới (chưa cấu hình phòng)');
as('sep'); r = sv.post('kenhAdvance', { id }); ok(r.ok && r.to === 'Đã gửi hàng', 'Chờ chuyển hàng → Đã gửi hàng (V2)');
r = sv.post('kenhAdvance', { id }); ok(r.ok && r.to === 'Thành công', 'Đã gửi hàng → Thành công (V2: tên mới thay Hoàn thành)');
o = ord(id); ok(o.nextStage === '' && o.canAdvance === false, 'đơn Thành công: không còn bước kế, không nút chuyển tiếp');
r = sv.post('kenhAdvance', { id }); ok(r.ok === false, 'chuyển tiếp đơn đã Thành công: báo lỗi');
// 8) admin chuyển tiếp ở bất kỳ giai đoạn
const id2 = mk('a2'); as('sep'); sv.post('kenhAdvance', { id: id2 }); r = sv.post('kenhAdvance', { id: id2 });
ok(r.ok && r.to === 'Phân loại đơn', 'admin (không thuộc phòng nào) chuyển tiếp được ở mọi giai đoạn');
// 9) kéo thả (kenhMove) cũng giao việc + đóng việc
const id3 = mk('a3'); as('hoa'); r = sv.post('kenhMove', { id: id3, stage: 'Phòng sản xuất' });
ok(r.ok && stageTasks(id3, 'open').length === 1 && stageTasks(id3, 'open')[0].assignee === 'sx1', 'kenhMove sang giai đoạn có phòng: cũng tự giao việc');
const flowBak = settings.kenhFlow; settings.kenhFlow = JSON.stringify({ stages: { 'Tiếp nhận đơn': { depts: ['sale', 'lenden'] }, 'Phòng sản xuất': { depts: ['sanxuat'] } } });   // giai đoạn đầu CÓ cấu hình phòng (mặc định cũng là 'sale')
r = sv.post('kenhMove', { id: id3, stage: 'Tiếp nhận đơn' }); ok(r.ok && stageTasks(id3, 'open').length === 0, 'kéo về giai đoạn đầu (dù có cấu hình phòng): đóng việc, KHÔNG giao việc (sale tự làm)');
settings.kenhFlow = flowBak;
r = sv.post('kenhMove', { id: id3, stage: 'Thất bại', note: 'khách huỷ' }); ok(r.ok && stageTasks(id3, 'open').length === 0, 'Thất bại: không giao việc');
// 10) phòng chưa có người: vẫn tạo việc (admin xử lý), có dòng nhắc, không chuông
settings.kenhFlow = JSON.stringify({ stages: { 'Tạo đơn POS': { depts: ['trong'] } } });
const id4 = mk('a4'); const n1 = notif().length; as('hoa'); r = sv.post('kenhAdvance', { id: id4 });
ok(r.ok && stageTasks(id4, 'open').length === 1 && stageTasks(id4, 'open')[0].assignee === '' && /CHƯA có người/.test(sysText(id4)) && notif().length === n1, 'phòng chưa có người: vẫn tạo việc + nhắc gán người, không phát chuông');
// 11) việc Check tiền không bị đóng khi chuyển giai đoạn
settings.kenhFlow = JSON.stringify({ stages: { 'Tạo đơn POS': { depts: ['lenden'] } }, moneyDept: 'ketoan' });
as('hoa'); const id5 = sv.post('kenhSave', { refKey: 'a5', order: Object.assign({ transferImages: [{ name: 'a.jpg', url: 'https://d/a' }] }, base) }).order.id;
sv.post('kenhAdvance', { id: id5 }); const money = ord(id5).tasks.filter(t => t.kind === 'money')[0];
ok(money && money.status === 'open', 'chuyển giai đoạn KHÔNG đóng việc Check tiền (chạy song song)');
// 12) chưa cấu hình luồng (mặc định): không giao việc, người tạo chuyển tiếp ở giai đoạn đầu
settings.kenhFlow = ''; const id6 = mk('a6'); r = sv.post('kenhAdvance', { id: id6 });
ok(r.ok && r.to === 'Tạo đơn POS' && r.tasksCreated === 0, 'chưa cấu hình luồng: vẫn chuyển tiếp được, không tự giao việc (không đoán ai làm gì)');
console.log('\nALL KENH ADVANCE TESTS PASSED');

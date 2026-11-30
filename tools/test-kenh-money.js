#!/usr/bin/env node
// Test B3 (27/11): ẢNH CHUYỂN KHOẢN → TỰ GIAO VIỆC "CHECK TIỀN" cho phòng moneyDept; kế toán xác nhận; không tạo trùng; mở lại khi có ảnh mới. SERVER THẬT trên sheet giả.
// Chạy: node tools/test-kenh-money.js -> "ALL KENH MONEY TESTS PASSED"
const { makeServer } = require('./kenh-test-world');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const users = [{ username: 'hoa', name: 'Hoa', role: 'sale' }, { username: 'sep', name: 'Sếp', role: 'admin' }, { username: 'kt1', name: 'Kế toán Oanh', role: 'cs' }, { username: 'kt2', name: 'Kế toán Hà', role: 'cs' },
  { username: 'ktoff', name: 'Kế toán Nghỉ', role: 'cs', active: false }, { username: 'nam', name: 'Nam', role: 'sale' }];
const sv = makeServer(users), as = u => { sv.S.user = users.find(x => x.username === u); };
const settings = { kenhFlow: JSON.stringify({ stages: {}, moneyDept: 'ketoan' }), deptList: JSON.stringify([{ key: 'ketoan', label: 'Kế toán' }, { key: 'sale', label: 'Sale' }]),
  saleDepts: JSON.stringify({ 'Kế toán Oanh': 'ketoan', 'Kế toán Hà': 'ketoan', 'Kế toán Nghỉ': 'ketoan' }) };
sv.ctx.getSetting_ = k => (settings[k] === undefined ? '' : settings[k]);
const base = { phone: '0943028399', custName: 'Lan', kenh: 'Page HT3', saleName: 'Hoa', product: 'Vòng', phanLoai: 'Cọc trước', total: 2250000, deposit: 500000 };
const img = n => ({ name: n + '.jpg', url: 'https://drive/' + n });
const tasksOf = id => sv.get('kenhOrder', { id }).tasks;
const notif = () => (sv.sheets['Notifications'] ? sv.sheets['Notifications'].rows.slice(1).map(r => ({ to: r[1], kind: r[3], text: r[7] })) : []);
const sysText = id => sv.get('kenhOrder', { id }).comments.filter(c => c.kind === 'sys').map(c => c.text).join(' | ');
as('hoa');
// 1) tạo đơn KHÔNG ảnh CK → không có việc
let r = sv.post('kenhSave', { refKey: 'n1', order: base });
const idNo = r.order.id;
ok(r.ok && tasksOf(idNo).length === 0 && sv.get('kenhBoard', {}).orders.filter(o => o.id === idNo)[0].hasTransfer === false, 'đơn không ảnh CK: KHÔNG tự tạo việc, thẻ hasTransfer=false');
// 2) tạo đơn CÓ ảnh CK → 1 việc giao cả phòng Kế toán + chuông (bỏ tài khoản khoá, không báo người tạo)
r = sv.post('kenhSave', { refKey: 'n2', order: Object.assign({ transferImages: [img('ck1')] }, base) });
const id = r.order.id; let ts = tasksOf(id);
ok(ts.length === 1 && ts[0].kind === 'money' && ts[0].title === 'Check tiền chuyển khoản' && ts[0].dept === 'Kế toán' && ts[0].status === 'open', 'tạo đơn kèm ảnh CK: tự có 1 việc "Check tiền" (kind=money) giao phòng Kế toán');
ok(ts[0].assignee === 'kt1,kt2' && ts[0].assigneeName === 'Kế toán Oanh, Kế toán Hà', 'giao cả phòng (kt1,kt2), bỏ tài khoản đã khoá');
const n1 = notif().filter(x => x.kind === 'kenh_task');
ok(n1.length === 2 && n1.every(x => /check tiền/.test(x.text)) && n1.map(x => x.to).sort().join() === 'kt1,kt2', 'chuông báo đúng 2 kế toán');
ok(sv.get('kenhBoard', {}).orders.filter(o => o.id === id)[0].hasTransfer === true && sv.get('kenhBoard', {}).orders.filter(o => o.id === id)[0].moneyOk === false, 'thẻ: hasTransfer=true, moneyOk=false');
// 3) không tạo trùng khi sale thêm / sửa ảnh
sv.post('kenhAttach', { id, slot: 'transferImages', add: [img('ck2')] });
ok(tasksOf(id).length === 1 && tasksOf(id)[0].status === 'open', 'sale thêm ảnh CK khi việc còn mở: KHÔNG tạo trùng');
sv.post('kenhUpdate', { id, patch: { transferImages: [img('ck1'), img('ck2'), img('ck3')] } });
ok(tasksOf(id).length === 1, 'sửa đơn thêm ảnh qua kenhUpdate: vẫn 1 việc');
// 4) kế toán thấy đơn dù không phải sale; người ngoài thì không; người ngoài không xác nhận được
as('kt1');
ok(sv.get('kenhOrder', { id }).ok === true, 'kế toán (người nhận việc) xem được đơn');
as('nam');
ok(sv.get('kenhOrder', { id }).ok === false || sv.get('kenhOrder', { id }).code === 'FORBIDDEN', 'sale khác (không liên quan) không xem được đơn');
r = sv.post('kenhMoneyOk', { id, ok: true, note: 'x' });
ok(r.ok === false, 'người ngoài không xác nhận được');
as('hoa');
r = sv.post('kenhMoneyOk', { id, ok: true, note: 'x' });
ok(r.ok === false && r.code === 'FORBIDDEN', 'chính sale không tự xác nhận check tiền được');
// 4b) sale (người tạo việc tự động) cũng không tick xong được việc Check tiền
as('hoa'); r = sv.post('kenhTaskDone', { taskId: tasksOf(id)[0].id, done: true }); ok(r.ok === false && r.code === 'FORBIDDEN', 'sale không tự tick xong việc Check tiền (kể cả là người tạo việc)');
// 5) kế toán xác nhận
as('kt1');
r = sv.post('kenhMoneyOk', { id, ok: true, note: 'Đủ 500.000đ' });
ok(r.ok && r.order.moneyOkBy === 'kt1' && r.order.moneyOkAt > 0 && r.order.moneyNote === 'Đủ 500.000đ' && r.task.status === 'done', 'kế toán xác nhận: đơn có moneyOkAt/By/Note, việc đóng');
ok(/đã check tiền chuyển khoản — Đủ 500.000đ/.test(sysText(id)), 'ghi dòng hệ thống');
const nOk = notif().filter(x => /kế toán đã check tiền/.test(x.text)).map(x => x.to);
ok(nOk.indexOf('hoa') >= 0 && nOk.indexOf('kt1') < 0, 'báo lại cho sale (hoa), không báo chính người bấm');
ok(sv.get('kenhBoard', {}).orders.filter(o => o.id === id)[0].moneyOk === true, 'thẻ: moneyOk=true');
r = sv.post('kenhMoneyOk', { id, ok: true });
ok(r.unchanged === true, 'bấm xác nhận lần 2: không đổi, không báo lặp');
const cnt = notif().length; sv.post('kenhMoneyOk', { id, ok: true }); ok(notif().length === cnt, 'không phát chuông lặp');
// 6) sale thêm ảnh CK MỚI sau khi đã check → mở lại; kế toán tự thêm ảnh thì không
as('hoa');
sv.post('kenhAttach', { id, slot: 'transferImages', add: [img('ck4')] });
let o = sv.get('kenhOrder', { id }); ts = o.tasks;
ok(ts.length === 1 && ts[0].status === 'open' && !o.order.moneyOkAt && /mở lại việc/.test(sysText(id)), 'sale thêm ảnh CK mới sau khi đã check: việc MỞ LẠI, bỏ dấu đã check, ghi log');
as('kt2');
sv.post('kenhMoneyOk', { id, ok: true, note: 'ok ảnh mới' });
sv.post('kenhAttach', { id, slot: 'transferImages', add: [img('ck5')] });   // kế toán tự thêm ảnh sau khi xác nhận (edit đã đóng) → có thể bị từ chối, nhưng KHÔNG được mở lại việc
ok(sv.get('kenhOrder', { id }).tasks[0].status === 'done', 'kế toán thêm ảnh sau khi đã xác nhận: không tự mở lại việc của chính họ');
// 7) bỏ xác nhận: chỉ thành viên phòng check tiền hoặc admin (sale/người ngoài không)
as('hoa'); r = sv.post('kenhMoneyOk', { id, ok: false }); ok(r.ok === false, 'sale không bỏ xác nhận được');
as('kt1'); r = sv.post('kenhMoneyOk', { id, ok: false }); ok(r.ok && r.task.status === 'open' && !r.order.moneyOkAt, 'thành viên phòng Kế toán (kt1) bỏ xác nhận của đồng nghiệp được → việc mở lại');
// 8) đánh dấu xong việc bằng checkbox công việc cũng tính là đã check tiền
as('kt1'); const tid = tasksOf(id)[0].id;
r = sv.post('kenhTaskDone', { taskId: tid, done: true, note: 'tick' });
ok(r.ok && r.order.moneyOkBy === 'kt1' && r.order.moneyNote === 'tick', 'tick xong việc Check tiền = đã check tiền (đồng bộ đơn)');
// 9) admin luôn xác nhận được
as('sep'); r = sv.post('kenhMoneyOk', { id, ok: false }); ok(r.ok === true, 'admin bỏ xác nhận được');
r = sv.post('kenhMoneyOk', { id, ok: true, note: 'admin' }); ok(r.ok && r.order.moneyOkBy === 'sep', 'admin xác nhận được');
// 10) đơn chưa có ảnh CK
as('hoa'); r = sv.post('kenhMoneyOk', { id: idNo, ok: true }); ok(r.ok === false, 'đơn chưa có ảnh CK: không xác nhận được (chưa có việc)');
// 11) chưa chọn phòng check tiền / phòng trống người
settings.kenhFlow = JSON.stringify({ stages: {}, moneyDept: '' });
r = sv.post('kenhSave', { refKey: 'n3', order: Object.assign({ transferImages: [img('z')] }, base) });
ok(tasksOf(r.order.id).length === 0 && /chưa chọn phòng check tiền/.test(sysText(r.order.id)), 'chưa chọn phòng check tiền: không tạo việc, ghi log hướng dẫn');
settings.kenhFlow = JSON.stringify({ stages: {}, moneyDept: 'ketoan' }); settings.saleDepts = '{}';
r = sv.post('kenhSave', { refKey: 'n4', order: Object.assign({ transferImages: [img('y')] }, base) });
const t4 = tasksOf(r.order.id);
ok(t4.length === 1 && t4[0].assignee === '' && /CHƯA có người/.test(sysText(r.order.id)), 'phòng chưa có người: vẫn tạo việc (admin xử lý) + log nhắc gán người');
console.log('\nALL KENH MONEY TESTS PASSED');

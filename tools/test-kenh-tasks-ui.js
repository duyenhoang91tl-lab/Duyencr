// Test công việc trong đơn kênh (js/100-d-kenh-tasks.js) chạy cùng SERVER THẬT: giao check tiền, quyền đánh dấu xong, mở lại, lỗi mạng giữ nháp.
// Chạy: node tools/test-kenh-tasks-ui.js -> "ALL KENH TASKS UI TESTS PASSED".
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const { makeKenhWorld } = require('./kenh-test-world');
(async () => {
  const W = makeKenhWorld(), { w, run, flush, modal, posts } = W;
  const id = (await W.post('kenhSave', { refKey: 'r1', order: { phone: '0943028399', kenh: 'Page HT3', saleName: 'Hoa', product: 'Vòng', phanLoai: 'Cọc trước', total: 2250000, deposit: 1000000 } }, 'hoa')).order.id;
  await w._knOpenDetail(id);
  ok(/CÔNG VIỆC<\/div>/.test(modal().innerHTML) && /Chưa có công việc/.test(modal().innerHTML) && /Giao check tiền/.test(modal().innerHTML), 'trang đơn có khối công việc + nút giao check tiền');
  w._kntNew('money');
  ok(run('_knd.task.title') === 'Check tiền' && run('_knd.task.dept') === 'Kế toán' && /id="knt-form"/.test(modal().innerHTML) && /value="mai"/.test(modal().innerHTML), 'nút check tiền điền sẵn tên + bộ phận, chọn người');
  run("_knd.task.title = '  '"); const n = posts.length; await w._kntSave(); ok(posts.length === n && /Nhập tên công việc/.test(modal().innerHTML), 'thiếu tên: không gửi');
  run("Object.assign(_knd.task, { title: 'Check tiền <cọc>', assignee: 'mai', due: '2026-01-02T09:30', note: 'VCB 1tr' })");
  // mất mạng: giữ nháp
  const real = w.fetch; w.fetch = async (u, o) => { if (o && o.method === 'POST') throw new Error('mat mang'); return real(u, o); };
  await w._kntSave(); ok(run('_knd.task.title') === 'Check tiền <cọc>' && /mat mang/.test(modal().innerHTML) && /kiểm tra đã có việc chưa/.test(modal().innerHTML) && !run('_knd.busy'), 'mất mạng: giữ nháp, nhắc kiểm tra trước khi giao lại');
  w.fetch = real;
  const p = w._kntSave(); w._kntSave(); await p; await flush();
  ok(posts.length === n + 1, 'bấm đúp: chỉ gửi 1 lần');
  const t = posts[posts.length - 1];
  ok(t.action === 'kenhTaskSave' && t.id === id && t.task.assignee === 'mai' && t.task.dueAt === new Date('2026-01-02T09:30').getTime() && t.task.dept === 'Kế toán', 'gửi đúng người, bộ phận, hạn');
  let h = modal().innerHTML;
  ok(run('_knd.task') === null && h.includes('còn 1/1 chưa xong') && h.includes('Check tiền &lt;cọc&gt;') && h.includes('Mai') && h.includes('Quá hạn 02/01') && h.includes('VCB 1tr'), 'hiện việc: người nhận, quá hạn, ghi chú, thoát HTML');
  // người được giao
  W.as('mai'); await w._knOpenDetail(id); const tid = run('_knd.data.tasks[0].id');
  ok(/_kntAsk\(/.test(modal().innerHTML) && /Giao check tiền/.test(modal().innerHTML), 'người được giao (việc đang mở) thấy nút Xong và được thêm việc');
  w._kntAsk(tid); run("_knd.tick.note = 'đã nhận đủ 1tr'"); await w._kntDone(); await flush(); h = modal().innerHTML;
  ok(run('_knd.data.tasks[0].status') === 'done' && /Xong bởi Mai/.test(h) && /đã nhận đủ 1tr/.test(h) && /còn 0\/1/.test(h) && run('_knd.tick') === null, 'đánh dấu xong kèm ghi chú');
  ok(!/Giao check tiền/.test(h) && /Mở lại/.test(h) && !/_kndMove\(/.test(h), 'hết việc mở → mất quyền sửa đơn, vẫn mở lại được việc của mình');
  await w._kntReopen(tid); await flush(); ok(run('_knd.data.tasks[0].status') === 'open', 'mở lại công việc');
  // người theo dõi chỉ xem
  await W.post('kenhFollow', { id, followers: ['nam'] }, 'hoa'); W.as('nam'); await w._knOpenDetail(id);
  ok(/Check tiền/.test(modal().innerHTML) && !/_kntAsk\(|_kntReopen\(|_kntNew\(/.test(modal().innerHTML), 'người theo dõi: xem việc, không có nút');
  // ── sửa / xoá công việc ──
  W.as('mai'); await w._knOpenDetail(id);
  ok(!/_kntEdit\(|_kntDel\(/.test(modal().innerHTML), 'người được giao (không phải người tạo): không có nút Sửa / Xoá');
  ok((await W.post('kenhTaskDelete', { id, taskId: tid }, 'mai')).code === 'FORBIDDEN' && (await W.post('kenhTaskEdit', { id, taskId: tid, task: { title: 'x' } }, 'mai')).code === 'FORBIDDEN', 'máy chủ cũng chặn người được giao sửa / xoá');
  W.as('hoa'); await w._knOpenDetail(id);
  ok(/_kntEdit\(/.test(modal().innerHTML) && /_kntDel\(/.test(modal().innerHTML), 'người tạo việc thấy nút Sửa / Xoá');
  w._kntEdit(tid); h = modal().innerHTML;
  ok(run('_knd.task.title') === 'Check tiền <cọc>' && run('_knd.task.due') === '2026-01-02T09:30' && run('_knd.task.assignee') === 'mai' && /Lưu thay đổi/.test(h) && !/Giao check tiền/.test(h) && !/_kntAsk\(/.test(h), 'ô sửa điền sẵn, thay đúng chỗ việc đó');
  const cmts = () => run('_knd.data.comments.length'), c0 = cmts();
  await w._kntSave(); await flush();
  ok(posts[posts.length - 1].action === 'kenhTaskEdit' && posts[posts.length - 1].taskId === tid && run('_knd.task') === null && cmts() === c0, 'lưu không đổi gì: không ghi thêm dòng lịch sử');
  w._kntEdit(tid); run("Object.assign(_knd.task, { title: '  ' })"); const n2 = posts.length; await w._kntSave(); ok(posts.length === n2 && /Nhập tên công việc/.test(modal().innerHTML), 'sửa: thiếu tên không gửi');
  run("Object.assign(_knd.task, { title: 'Check tiền cọc', assignee: 'nam' })"); await w._kntSave(); await flush(); h = modal().innerHTML;
  ok(run('_knd.data.tasks.length') === 1 && run('_knd.data.tasks[0].title') === 'Check tiền cọc' && run('_knd.data.tasks[0].assignee') === 'nam' && run('_knd.data.tasks[0].note') === 'VCB 1tr' && run('_knd.data.tasks[0].dueAt') === new Date('2026-01-02T09:30').getTime(), 'sửa đúng việc, không đẻ thêm việc, giữ ghi chú + hạn');
  ok(/đã sửa công việc &quot;Check tiền cọc&quot;|đã sửa công việc "Check tiền cọc"/.test(h) && /giao cho Nam/.test(h), 'có dòng lịch sử ghi đổi gì');
  const noti = () => (W.server.sheets.Notifications ? W.server.sheets.Notifications.rows.slice(1) : []);
  ok(noti().filter(r => r[1] === 'nam' && r[3] === 'kenh_task').length === 1, 'đổi người: chuông cho người mới');
  // người được giao không còn trong danh sách tài khoản vẫn hiện đúng tên
  run("_knd.data.tasks[0].assignee = 'cu'; _knd.data.tasks[0].assigneeName = 'Người Cũ'"); w._kntEdit(tid); ok(/<option value="cu" selected>Người Cũ<\/option>/.test(modal().innerHTML), 'người đã nghỉ vẫn hiện trong ô Giao cho'); w._kntCancel(); await w._kndLoad(); w._kndRender();
  // việc đã xong: không sửa, xoá được
  await W.post('kenhTaskDone', { taskId: tid, done: true }, 'hoa'); W.as('hoa'); await w._knOpenDetail(id);
  ok(!/_kntEdit\(/.test(modal().innerHTML) && /_kntDel\(/.test(modal().innerHTML) && /Mo lai|Mở lại/.test((await W.post('kenhTaskEdit', { id, taskId: tid, task: { title: 'x' } }, 'hoa')).error), 'việc đã xong: không sửa được (mở lại trước), vẫn xoá được');
  await W.post('kenhTaskDone', { taskId: tid, done: false }, 'hoa');
  // xoá
  const t2 = (await W.post('kenhTaskSave', { id, task: { title: 'Đóng gói' } }, 'hoa')).task.id;
  const id2 = (await W.post('kenhSave', { refKey: 'r2', order: { phone: '0900000002', kenh: 'Page HT3', saleName: 'Hoa', product: 'X', phanLoai: 'Thu COD', total: 1, deposit: 0 } }, 'hoa')).order.id;
  ok(!(await W.post('kenhTaskDelete', { id: id2, taskId: tid }, 'hoa')).ok, 'mã việc không thuộc đơn đang mở: từ chối');
  W.as('hoa'); await w._knOpenDetail(id);
  let asked = ''; w.uiConfirm = async m => { asked = m; return false; }; const n3 = posts.length; await w._kntDel(tid); ok(posts.length === n3 && /Xoá công việc "Check tiền cọc"/.test(asked), 'xoá: hỏi lại, bấm Huỷ thì không gửi');
  w.uiConfirm = async () => true; await w._kntDel(tid); await flush(); h = modal().innerHTML;
  ok(run('_knd.data.tasks.length') === 1 && run('_knd.data.tasks[0].id') === t2 && /đã xoá công việc/.test(h) && /còn 1\/1/.test(h), 'xoá đúng 1 việc, việc khác còn nguyên, có dòng lịch sử');
  // đang sửa thì người khác xoá → không kẹt
  w._kntEdit(t2); await W.post('kenhTaskDelete', { id, taskId: t2 }, 'sep'); W.as('hoa'); await w._kndLoad(); w._kndRender(); h = modal().innerHTML;
  ok(run('_knd.task') === null && /Giao check tiền/.test(h) && !/id="knt-form"/.test(h), 'việc đang sửa bị admin xoá: ô sửa tự đóng, nút giao việc hiện lại');
  const t3 = (await W.post('kenhTaskSave', { id, task: { title: 'Việc mới' } }, 'hoa')).task.id;
  ok(t3 !== tid && t3 !== t2 && !(await W.post('kenhTaskDone', { taskId: t2, done: true }, 'hoa')).ok, 'mã việc đã xoá không cấp lại: màn hình cũ bấm Xong không trúng việc mới');
  ok((await W.post('kenhTaskEdit', { id, taskId: t3, task: { title: 'Admin sửa' } }, 'sep')).ok, 'admin sửa được việc người khác tạo');
  // ── việc "Check tiền" tự động (kind=money): Sale tạo đơn KHÔNG được sửa / xoá / tự xác nhận ──
  Object.assign(W.server.ctx, { kenhFlowRead_: () => ({ moneyDept: 'ketoan' }), _kenhDeptUsers_: () => [{ username: 'mai', name: 'Mai' }], readDeptList_: () => [] });
  const mo = (await W.post('kenhSave', { refKey: 'rm', order: { phone: '0900000003', kenh: 'Page HT3', saleName: 'Hoa', product: 'X', phanLoai: 'Cọc trước', total: 900000, deposit: 100000, transferImages: ['https://x/ck.jpg'] } }, 'hoa')).order.id;
  const mt = W.server.get('kenhOrder', { id: mo }).tasks.filter(t => t.kind === 'money')[0];
  ok(mt && mt.createdBy === 'hoa' && mt.assignee === 'mai', 'đơn có ảnh CK: tự có việc Check tiền, người tạo là Sale');
  const mid = mt.id, mpost = (a, extra, u) => W.post(a, Object.assign({ id: mo, taskId: mid }, extra), u);
  ok((await mpost('kenhTaskEdit', { task: { title: 'x', assignee: 'hoa' } }, 'hoa')).code === 'FORBIDDEN' && (await mpost('kenhTaskDelete', {}, 'hoa')).code === 'FORBIDDEN' && (await mpost('kenhTaskDone', { done: true }, 'hoa')).code === 'FORBIDDEN', 'máy chủ chặn Sale sửa (đổi người nhận) / xoá / tự xác nhận việc Check tiền');
  ok(!(await mpost('kenhTaskEdit', { task: { title: 'x' } }, 'sep')).ok, 'việc Check tiền: admin cũng không sửa tay');
  W.as('hoa'); await w._knOpenDetail(mo); ok(!/_kntEdit\(|_kntDel\(/.test(modal().innerHTML), 'Sale không thấy nút Sửa / Xoá trên việc Check tiền');
  W.as('sep'); await w._knOpenDetail(mo); ok(/_kntDel\(/.test(modal().innerHTML) && !/_kntEdit\(/.test(modal().innerHTML), 'admin chỉ thấy nút Xoá khi còn chờ check');
  await W.post('kenhMoneyOk', { id: mo, ok: true }, 'mai'); W.as('sep'); await w._knOpenDetail(mo);
  ok(!/_kntDel\(/.test(modal().innerHTML) && /Bo xac nhan/.test((await mpost('kenhTaskDelete', {}, 'sep')).error), 'đã check tiền: không xoá được (bỏ xác nhận trước) → đơn không mất dấu');
  ok(!W.server.sheets.Notifications.rows.some(r => r[3] === 'kenh_done' && String(r[5]) === mo), 'check tiền dùng chuông riêng "kế toán đã check tiền", không báo trùng');
  await W.post('kenhMoneyOk', { id: mo, ok: false }, 'mai');
  ok((await mpost('kenhTaskDelete', {}, 'sep')).ok && !W.server.get('kenhOrder', { id: mo }).tasks.length, 'còn chờ check: admin xoá được');
  W.as('hoa'); await w._knOpenDetail(id);
  // thứ tự
  const s = w._kntSort([{ id: 'a', status: 'done', doneAt: 5 }, { id: 'b', status: 'open', createdAt: 1 }, { id: 'c', status: 'open', dueAt: 100, createdAt: 2 }, { id: 'd', status: 'done', doneAt: 9 }]).map(x => x.id).join('');
  ok(s === 'cbda', 'xếp: việc mở có hạn → không hạn → đã xong (mới trước)');
  ok(/js\/100-c-kenh-detail\.js\?v=[\s\S]*js\/100-d-kenh-tasks\.js\?v=/.test(W.R('index.html')), 'index.html nạp 100-d sau 100-c');
  console.log('ALL KENH TASKS UI TESTS PASSED');
})().catch(e => { console.error('FAIL (exception): ' + (e && e.stack || e)); process.exit(1); });

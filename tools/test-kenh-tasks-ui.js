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
  // thứ tự
  const s = w._kntSort([{ id: 'a', status: 'done', doneAt: 5 }, { id: 'b', status: 'open', createdAt: 1 }, { id: 'c', status: 'open', dueAt: 100, createdAt: 2 }, { id: 'd', status: 'done', doneAt: 9 }]).map(x => x.id).join('');
  ok(s === 'cbda', 'xếp: việc mở có hạn → không hạn → đã xong (mới trước)');
  ok(/js\/100-c-kenh-detail\.js\?v=[\s\S]*js\/100-d-kenh-tasks\.js\?v=/.test(W.R('index.html')), 'index.html nạp 100-d sau 100-c');
  console.log('ALL KENH TASKS UI TESTS PASSED');
})().catch(e => { console.error('FAIL (exception): ' + (e && e.stack || e)); process.exit(1); });
